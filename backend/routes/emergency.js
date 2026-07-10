const router    = require("express").Router();
const { protect, attachUser } = require("../middleware/auth");
const { requireAdmin }        = require("../middleware/admin");
const prisma = require("../lib/prisma");

router.use(protect, attachUser);

// ── GET /emergency/meta — distinct filter values ──────────────────────────
router.get("/meta", async (req, res) => {
  try {
    const [categoryRows, provinceRows, cityRows] = await Promise.all([
      prisma.emergency.findMany({ distinct: ["category"], select: { category: true } }),
      prisma.emergency.findMany({ distinct: ["province"], select: { province: true } }),
      prisma.emergency.findMany({ distinct: ["city"], select: { city: true } }),
    ]);
    const clean = rows => [...new Set(rows.map(r => Object.values(r)[0]))].filter(Boolean).sort();
    res.json({
      success: true,
      categories: clean(categoryRows),
      provinces:  clean(provinceRows),
      cities:     clean(cityRows),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /emergency — server-side filtering + pagination ───────────────────
router.get("/", async (req, res) => {
  const {
    search, category, province, city, featured,
    page = 1, limit = 12, sort,
  } = req.query;

  try {
    const where = {};

    if (category) where.category = category.trim();
    if (province) where.province = province.trim();
    if (city)     where.city     = { contains: city.trim(), mode: "insensitive" };
    if (featured === "true") where.featured = true;

    if (search) {
      const q = search.trim();
      where.OR = [
        { name:   { contains: q, mode: "insensitive" } },
        { number: { contains: q, mode: "insensitive" } },
        { desc:   { contains: q, mode: "insensitive" } },
      ];
    }

    const pageN  = Math.max(1, parseInt(page));
    const limitN = Math.min(100, Math.max(1, parseInt(limit)));

    const sortMap = {
      newest: [{ createdAt: "desc" }],
      oldest: [{ createdAt: "asc" }],
    };
    const orderBy = sortMap[sort] || [{ featured: "desc" }, { order: "asc" }, { createdAt: "asc" }];

    const [total, emergencyNumbers] = await Promise.all([
      prisma.emergency.count({ where }),
      prisma.emergency.findMany({ where, orderBy, skip: (pageN - 1) * limitN, take: limitN }),
    ]);

    res.json({
      success: true,
      emergencyNumbers,
      total,
      page:  pageN,
      pages: Math.ceil(total / limitN),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── GET /emergency/:id ─────────────────────────────────────────────────────
router.get("/:id", async (req, res) => {
  try {
    const service = await prisma.emergency.findUnique({ where: { id: req.params.id } });
    if (!service) return res.status(404).json({ success: false, message: "Not found" });
    res.json({ success: true, service });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── POST /emergency — admin only ───────────────────────────────────────────
router.post("/", requireAdmin, async (req, res) => {
  try {
    const { id, createdAt, updatedAt, ...data } = req.body;
    const service = await prisma.emergency.create({ data });
    res.status(201).json({ success: true, service });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// ── PUT /emergency/:id — admin only ───────────────────────────────────────
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const { id, createdAt, updatedAt, ...data } = req.body;
    const service = await prisma.emergency.update({ where: { id: req.params.id }, data });
    res.json({ success: true, service });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ success: false, message: "Not found" });
    res.status(400).json({ success: false, message: err.message });
  }
});

// ── DELETE /emergency/:id — admin only ────────────────────────────────────
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    await prisma.emergency.delete({ where: { id: req.params.id } });
    res.json({ success: true, message: "Deleted" });
  } catch (err) {
    if (err.code === "P2025") return res.status(404).json({ success: false, message: "Not found" });
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
