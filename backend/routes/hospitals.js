const router   = require("express").Router();
const { protect, attachUser } = require("../middleware/auth");
const { requireAdmin }        = require("../middleware/admin");
const prisma = require("../lib/prisma");

router.use(protect, attachUser);

// ── Haversine distance (km, 1 decimal) ────────────────────────────────────
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

// ── GET /hospitals/meta — filter dropdown options ─────────────────────────
router.get("/meta", async (req, res) => {
  try {
    const [cityRows, typeRows, specialtyRows] = await Promise.all([
      prisma.hospital.findMany({ distinct: ["city"], select: { city: true } }),
      prisma.hospital.findMany({ distinct: ["type"], select: { type: true } }),
      prisma.hospital.findMany({ select: { specialties: true } }),
    ]);
    const specialties = [...new Set(specialtyRows.flatMap(h => h.specialties))];
    res.json({
      success: true,
      cities:      cityRows.map(c => c.city).sort(),
      types:       typeRows.map(t => t.type).sort(),
      specialties: specialties.sort(),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /hospitals — paginated list with search, filters, nearby ──────────
router.get("/", async (req, res) => {
  const { city, type, search, specialty, page = 1, limit = 12, lat, lng, radius } = req.query;

  try {
    const where = {};
    if (city)      where.city = { equals: city.trim(), mode: "insensitive" };
    if (type)      where.type = type.trim();
    if (specialty) where.specialties = { has: specialty.trim() };
    if (search) {
      const q = search.trim();
      where.OR = [
        { name:    { contains: q, mode: "insensitive" } },
        { city:    { contains: q, mode: "insensitive" } },
        { address: { contains: q, mode: "insensitive" } },
        { specialties: { hasSome: [q] } },
      ];
    }

    const pageN  = Math.max(1, parseInt(page));
    const limitN = Math.min(48, Math.max(1, parseInt(limit)));

    // Nearby mode — load all matching, compute distances, filter + sort in JS
    if (lat && lng) {
      const uLat    = parseFloat(lat);
      const uLng    = parseFloat(lng);
      const maxDist = radius ? parseFloat(radius) : 10;

      const all = await prisma.hospital.findMany({ where });
      const nearby = all
        .map(h => ({ ...h, distance: haversine(uLat, uLng, h.lat, h.lng) }))
        .filter(h => h.distance <= maxDist)
        .sort((a, b) => a.distance - b.distance);

      const total = nearby.length;
      const paged = nearby.slice((pageN - 1) * limitN, pageN * limitN);
      return res.json({ success: true, hospitals: paged, total, page: pageN, pages: Math.ceil(total / limitN) });
    }

    const [total, hospitals] = await Promise.all([
      prisma.hospital.count({ where }),
      prisma.hospital.findMany({
        where,
        orderBy: [{ featured: "desc" }, { city: "asc" }, { name: "asc" }],
        skip: (pageN - 1) * limitN,
        take: limitN,
      }),
    ]);

    res.json({
      success: true,
      hospitals,
      total,
      page: pageN,
      pages: Math.ceil(total / limitN),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /hospitals/:id ────────────────────────────────────────────────────
router.get("/:id", async (req, res) => {
  try {
    const hospital = await prisma.hospital.findUnique({ where: { id: req.params.id } });
    if (!hospital) return res.status(404).json({ success: false, message: "Hospital not found" });
    res.json({ success: true, hospital });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /hospitals — admin only ──────────────────────────────────────────
router.post("/", requireAdmin, async (req, res) => {
  try {
    const { id, createdAt, updatedAt, ...data } = req.body;
    const hospital = await prisma.hospital.create({ data });
    res.status(201).json({ success: true, hospital });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ── PUT /hospitals/:id — admin only ──────────────────────────────────────
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const { id, createdAt, updatedAt, ...data } = req.body;
    const hospital = await prisma.hospital.update({ where: { id: req.params.id }, data });
    res.json({ success: true, hospital });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ success: false, message: "Hospital not found" });
    res.status(400).json({ success: false, message: err.message });
  }
});

// ── DELETE /hospitals/:id — admin only ────────────────────────────────────
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    await prisma.hospital.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: "Hospital deleted" });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ success: false, message: "Hospital not found" });
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
