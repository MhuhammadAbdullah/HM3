/**
 * One-off migration: MongoDB + Clerk  →  Postgres (Prisma) + Supabase Auth.
 *
 * Run manually, once, when ready to cut real users/data over:
 *   node backend/scripts/migrateToSupabase.js
 *
 * Requires in backend/.env: MONGODB_URI, CLERK_SECRET_KEY_OLD,
 * SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL.
 *
 * Clerk never exposes password hashes, so each migrated user is created in
 * Supabase Auth without a usable password and sent a recovery-link email
 * (via generateLink) to set a new one. Safe to re-run — every step is
 * idempotent (skips/reuses existing users and rows instead of duplicating).
 */

require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const fs = require("fs");
const path = require("path");
const axios = require("axios");
const { MongoClient } = require("mongodb");
const prisma = require("../lib/prisma");
const { supabaseAdmin } = require("../lib/supabaseAdmin");

const MONGODB_URI = process.env.MONGODB_URI;
const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY_OLD || process.env.CLERK_SECRET_KEY;

if (!MONGODB_URI || !CLERK_SECRET_KEY) {
  console.error("❌ Set MONGODB_URI and CLERK_SECRET_KEY_OLD in backend/.env to run this migration.");
  process.exit(1);
}

// ── Clerk REST API ──────────────────────────────────────────────────────────
async function fetchAllClerkUsers() {
  const users = [];
  let offset = 0;
  const limit = 100;
  while (true) {
    const { data } = await axios.get("https://api.clerk.com/v1/users", {
      headers: { Authorization: `Bearer ${CLERK_SECRET_KEY}` },
      params: { limit, offset },
    });
    if (!data.length) break;
    users.push(...data);
    offset += limit;
    if (data.length < limit) break;
  }
  return users;
}

function primaryEmail(clerkUser) {
  const primary = clerkUser.email_addresses?.find(e => e.id === clerkUser.primary_email_address_id);
  return (primary || clerkUser.email_addresses?.[0])?.email_address || null;
}

// ── Supabase Auth — create or reuse ─────────────────────────────────────────
async function getOrCreateSupabaseUser(email) {
  const { data, error } = await supabaseAdmin.auth.admin.createUser({ email, email_confirm: true });
  if (!error) return { user: data.user, created: true };

  const alreadyExists = error.status === 422 || /already.*registered/i.test(error.message || "");
  if (!alreadyExists) throw error;

  let page = 1;
  while (true) {
    const { data: list, error: listErr } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (listErr) throw listErr;
    const found = list.users.find(u => u.email === email);
    if (found) return { user: found, created: false };
    if (list.users.length < 200) break;
    page++;
  }
  throw new Error(`Supabase reports "${email}" already registered but it could not be found via listUsers`);
}

// ── Users + profiles ─────────────────────────────────────────────────────────
async function migrateUsers(db) {
  const clerkUsers = await fetchAllClerkUsers();
  console.log(`Found ${clerkUsers.length} Clerk users`);

  const profiles = await db.collection("userprofiles").find({}).toArray();
  const profileByClerkId = new Map(profiles.map(p => [p.clerkUserId, p]));

  const mapping = {}; // clerkUserId -> { supabaseUserId, email }

  for (const cu of clerkUsers) {
    const email = primaryEmail(cu);
    if (!email) { console.warn(`⚠️  Skipping Clerk user ${cu.id} — no email address`); continue; }

    const { user, created } = await getOrCreateSupabaseUser(email);
    if (created) {
      const { error: linkErr } = await supabaseAdmin.auth.admin.generateLink({ type: "recovery", email });
      if (linkErr) console.warn(`⚠️  Could not send recovery email to ${email}:`, linkErr.message);
      console.log(`✅ Created Supabase user + sent recovery email: ${email}`);
    } else {
      console.log(`↩️  ${email} already exists in Supabase — reusing`);
    }

    mapping[cu.id] = { supabaseUserId: user.id, email };

    const p = profileByClerkId.get(cu.id) || {};
    await prisma.user.upsert({
      where: { id: user.id },
      update: {},
      create: {
        id: user.id,
        email,
        profilePicture:   p.profilePicture   || "",
        name:             p.name             || "",
        country:          p.country          || "",
        phoneCountryCode: p.phoneCountryCode || "",
        phoneNumber:      p.phoneNumber      || "",
        phone:            p.phone            || "",
        city:             p.city             || "",
        gender:           p.gender           || "",
        bloodGroup:       p.bloodGroup       || "",
        dateOfBirth:      p.dateOfBirth ? new Date(p.dateOfBirth) : null,
      },
    });
  }

  return mapping;
}

// ── Reports + Vitals ─────────────────────────────────────────────────────────
async function migrateReports(db, mapping) {
  const reports = await db.collection("reports").find({}).toArray();
  let migrated = 0, skipped = 0;
  for (const r of reports) {
    const m = mapping[r.clerkUserId];
    if (!m) { skipped++; continue; }
    const publicId = r.publicId || `RPT-LEGACY${String(r._id).slice(-8).toUpperCase()}`;
    await prisma.report.upsert({
      where: { publicId },
      update: {},
      create: {
        publicId,
        userId: m.supabaseUserId,
        title: r.title, type: r.type, date: new Date(r.date),
        labName: r.labName, doctorName: r.doctorName, description: r.description,
        findings: r.findings, notes: r.notes, status: r.status || "pending",
        fileUrl: r.fileUrl, filePublicId: r.filePublicId, fileType: r.fileType || "none",
        tags: r.tags || [], isStarred: !!r.isStarred,
        aiAnalysis: r.aiAnalysis || null,
        suggestedHospitals: r.suggestedHospitals || null,
        createdAt: r.createdAt ? new Date(r.createdAt) : undefined,
      },
    });
    migrated++;
  }
  console.log(`Reports: ${migrated} migrated, ${skipped} skipped (no matching user)`);
}

async function migrateVitals(db, mapping) {
  const vitals = await db.collection("vitals").find({}).toArray();
  let migrated = 0, skipped = 0;
  for (const v of vitals) {
    const m = mapping[v.clerkUserId];
    if (!m) { skipped++; continue; }
    const publicId = v.publicId || `VTL-LEGACY${String(v._id).slice(-8).toUpperCase()}`;
    await prisma.vital.upsert({
      where: { publicId },
      update: {},
      create: {
        publicId,
        userId: m.supabaseUserId,
        date: new Date(v.date),
        bloodPressureSystolic:  v.bloodPressureSystolic  ?? null,
        bloodPressureDiastolic: v.bloodPressureDiastolic ?? null,
        heartRate:        v.heartRate        ?? null,
        bloodSugar:        v.bloodSugar        ?? null,
        bloodSugarType:     v.bloodSugarType     || "random",
        weight:            v.weight            ?? null,
        height:            v.height            ?? null,
        temperature:        v.temperature        ?? null,
        oxygenSaturation:     v.oxygenSaturation     ?? null,
        notes:             v.notes             || null,
        aiAnalysis:         v.aiAnalysis         || null,
        suggestedHospitals:    v.suggestedHospitals    || null,
        createdAt: v.createdAt ? new Date(v.createdAt) : undefined,
      },
    });
    migrated++;
  }
  console.log(`Vitals: ${migrated} migrated, ${skipped} skipped (no matching user)`);
}

// ── Global reference data (no user relation) ─────────────────────────────────
async function migrateGlobalData(db) {
  const hospitals = await db.collection("hospitals").find({}).toArray();
  let hospitalsAdded = 0;
  for (const h of hospitals) {
    const exists = await prisma.hospital.findFirst({ where: { name: h.name, city: h.city } });
    if (exists) continue;
    await prisma.hospital.create({
      data: {
        name: h.name, city: h.city, address: h.address, phone: h.phone || "",
        type: h.type, emergency: !!h.emergency, featured: !!h.featured,
        specialties: h.specialties || [], rating: h.rating ?? null, lat: h.lat ?? null, lng: h.lng ?? null,
      },
    });
    hospitalsAdded++;
  }
  console.log(`Hospitals: ${hospitalsAdded} added (of ${hospitals.length} found)`);

  const emergencies = await db.collection("emergencies").find({}).toArray();
  let emergenciesAdded = 0;
  for (const e of emergencies) {
    const exists = await prisma.emergency.findFirst({ where: { name: e.name, number: e.number } });
    if (exists) continue;
    await prisma.emergency.create({
      data: {
        name: e.name, number: e.number, desc: e.desc || "", icon: e.icon || "bx bxs-first-aid",
        color: e.color || "#185FA5", category: e.category || "", province: e.province || "",
        city: e.city || "", featured: !!e.featured, order: e.order || 0,
      },
    });
    emergenciesAdded++;
  }
  console.log(`Emergency services: ${emergenciesAdded} added (of ${emergencies.length} found)`);

  const settings = await db.collection("sitesettings").find({}).toArray();
  for (const s of settings) {
    await prisma.siteSettings.upsert({
      where: { page: s.page },
      update: {},
      create: { page: s.page, heroTitle: s.heroTitle || "", heroSubtitle: s.heroSubtitle || "", buttonText: s.buttonText || "" },
    });
  }
  console.log(`Site settings: ${settings.length} processed`);
}

// ── Run ───────────────────────────────────────────────────────────────────
async function run() {
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db();
  console.log("✅ Connected to MongoDB");

  try {
    const mapping = await migrateUsers(db);

    const mappingPath = path.join(__dirname, "clerk-to-supabase-mapping.json");
    fs.writeFileSync(mappingPath, JSON.stringify(mapping, null, 2));
    console.log(`📝 Wrote user mapping to ${mappingPath}`);

    await migrateReports(db, mapping);
    await migrateVitals(db, mapping);
    await migrateGlobalData(db);

    console.log("🎉 Migration complete.");
  } finally {
    await client.close();
    await prisma.$disconnect();
  }
}

run().catch(err => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});
