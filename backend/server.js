require("dotenv").config();
const express = require("express");
const cors = require("cors");
const prisma = require("./lib/prisma");

// ── Validate required env vars on startup ──────────────────────────────────
const REQUIRED = ["DATABASE_URL", "SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"];
const missing = REQUIRED.filter(k => !process.env[k]);
if (missing.length) {
  console.error("❌ Missing required env vars:", missing.join(", "));
  console.error("   Copy backend/.env.example to backend/.env and fill in all values");
  if (!process.env.VERCEL) process.exit(1);
}

const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL || "http://localhost:3000",
  credentials: true,
}));
app.use(express.json({ limit: "20mb" }));
app.use(express.urlencoded({ extended: true, limit: "20mb" }));

// Routes
app.use("/api/users",     require("./routes/users"));
app.use("/api/reports",   require("./routes/reports"));
app.use("/api/vitals",    require("./routes/vitals"));
app.use("/api/hospitals", require("./routes/hospitals"));
app.use("/api/emergency", require("./routes/emergency"));
app.use("/api/settings",   require("./routes/settings"));
app.use("/api/dashboard", require("./routes/dashboard"));

app.get("/api/health", (_, res) => res.json({
  ok: true,
  timestamp: new Date(),
  ai: process.env.AI_PROVIDER || "gemini",
}));

// Global error handler
app.use((err, req, res, next) => {
  console.error("Server error:", err.message);
  res.status(err.status || 500).json({ success: false, message: err.message || "Internal server error" });
});

// Local dev: connect Postgres then start a persistent listener.
// On Vercel, the platform invokes the exported `app` per-request instead (see api/index.js) —
// no app.listen() there, and Prisma connects lazily on first query.
if (!process.env.VERCEL) {
  prisma.$connect()
    .then(() => {
      console.log("✅ Postgres connected (Prisma)");
      const PORT = process.env.PORT || 5000;
      app.listen(PORT, () => {
        console.log(`🚀 HealthMate server running on http://localhost:${PORT}`);
        console.log(`🤖 AI Provider: ${process.env.AI_PROVIDER || "gemini"}`);
      });
    })
    .catch(err => {
      console.error("❌ Postgres connection failed:", err.message);
      process.exit(1);
    });
}

module.exports = app;
