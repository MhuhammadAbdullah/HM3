const router = require("express").Router();
const { protect, attachUser } = require("../middleware/auth");
const prisma = require("../lib/prisma");

router.use(protect, attachUser);

router.get("/profile", async (req, res) => {
  try {
    const p = await prisma.user.findUnique({ where: { id: req.userId } });
    const profile = { ...p };
    // Backfill: surface legacy phone field under phoneNumber if new field is empty
    if (!profile.phoneNumber && profile.phone) profile.phoneNumber = profile.phone;
    res.json({ success: true, profile });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

router.put("/profile", async (req, res) => {
  try {
    const {
      profilePicture, name, country, phoneCountryCode, phoneNumber,
      city, gender, bloodGroup, dateOfBirth,
    } = req.body;

    if (!name || !name.trim())
      return res.status(400).json({ success: false, message: "Full name is required" });

    const update = {
      name:             name.trim(),
      country:          (country          || "").trim(),
      phoneCountryCode: (phoneCountryCode || "").trim(),
      phoneNumber:      (phoneNumber      || "").trim(),
      city:             (city             || "").trim(),
      gender:           gender      || "",
      bloodGroup:       bloodGroup  || "",
      dateOfBirth:      dateOfBirth ? new Date(dateOfBirth) : null,
    };
    if (profilePicture !== undefined) update.profilePicture = profilePicture;

    const p = await prisma.user.update({ where: { id: req.userId }, data: update });
    res.json({ success: true, profile: p });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
