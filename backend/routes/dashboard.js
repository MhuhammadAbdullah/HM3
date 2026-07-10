const router   = require("express").Router();
const { protect, attachUser } = require("../middleware/auth");
const prisma = require("../lib/prisma");

router.use(protect, attachUser);

router.get("/stats", async (req, res) => {
  try {
    const [
      totalHospitals,
      featuredHospitals,
      totalEmergencyServices,
      cities,
    ] = await Promise.all([
      prisma.hospital.count(),
      prisma.hospital.count({ where: { featured: true } }),
      prisma.emergency.count(),
      prisma.hospital.findMany({ distinct: ["city"], select: { city: true } }),
    ]);

    res.json({
      success: true,
      totalHospitals,
      featuredHospitals,
      totalEmergencyServices,
      totalCities: cities.length,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
