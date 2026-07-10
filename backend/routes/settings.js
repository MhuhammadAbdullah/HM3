const router      = require("express").Router();
const { protect, attachUser } = require("../middleware/auth");
const { requireAdmin }        = require("../middleware/admin");
const prisma = require("../lib/prisma");

router.use(protect, attachUser);

// ── GET /settings/:page — all authenticated users ─────────────────────────
router.get("/:page", async (req, res) => {
  try {
    const settings = await prisma.siteSettings.findUnique({ where: { page: req.params.page } });
    res.json({ success: true, settings: settings || { page: req.params.page } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── PUT /settings/:page — admin only (upsert) ─────────────────────────────
router.put("/:page", requireAdmin, async (req, res) => {
  try {
    const { heroTitle, heroSubtitle, buttonText } = req.body;
    const data = { heroTitle, heroSubtitle, buttonText };
    const settings = await prisma.siteSettings.upsert({
      where: { page: req.params.page },
      update: data,
      create: { page: req.params.page, ...data },
    });
    res.json({ success: true, settings });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

module.exports = router;
