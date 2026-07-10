const router = require("express").Router();
const { protect, attachUser } = require("../middleware/auth");
const { upload, cloudinary } = require("../middleware/upload");
const { analyzeReport } = require("../middleware/aiService");
const prisma = require("../lib/prisma");
const { generatePublicId } = require("../utils/publicId");

// Pakistan hospitals by city for suggestions
const HOSPITALS_BY_CITY = {
  karachi: [
    { name: "Aga Khan University Hospital", address: "Stadium Road, Karachi", phone: "021-111-911-911", type: "Private" },
    { name: "South City Hospital", address: "Clifton, Karachi", phone: "021-35864871", type: "Private" },
    { name: "Civil Hospital Karachi", address: "Baba-e-Urdu Road, Karachi", phone: "021-99215740", type: "Government" },
    { name: "Liaquat National Hospital", address: "Stadium Road, Karachi", phone: "021-34412000", type: "Private" },
    { name: "Ziauddin Hospital", address: "North Nazimabad, Karachi", phone: "021-111-942-942", type: "Private" },
  ],
  lahore: [
    { name: "Mayo Hospital", address: "Nila Gumbad, Lahore", phone: "042-99231404", type: "Government" },
    { name: "Shaukat Khanum Cancer Hospital", address: "Johar Town, Lahore", phone: "042-35945100", type: "Private" },
    { name: "Services Hospital", address: "Jail Road, Lahore", phone: "042-99203721", type: "Government" },
  ],
  islamabad: [
    { name: "PIMS Hospital", address: "G-8/3, Islamabad", phone: "051-9261170", type: "Government" },
    { name: "Shifa International Hospital", address: "H-8/4, Islamabad", phone: "051-111-741-741", type: "Private" },
  ],
  default: [
    { name: "Nearest Govt Hospital", address: "Contact local health department", phone: "115", type: "Government" },
    { name: "Edhi Foundation", address: "Nearest branch", phone: "115", type: "NGO" },
  ],
};

function getHospitals(city, urgency) {
  const key = city ? city.toLowerCase() : "default";
  const list = HOSPITALS_BY_CITY[key] || HOSPITALS_BY_CITY.default;
  const count = urgency === "HIGH" ? 3 : urgency === "MEDIUM" ? 2 : 1;
  return list.slice(0, count);
}

router.use(protect, attachUser);

// Accept both publicId (e.g. "RPT-8KX29M4Q") and the raw Prisma uuid.
function resolveWhere(id, userId) {
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  return isUuid ? { OR: [{ publicId: id }, { id }], userId } : { publicId: id, userId };
}

router.get("/", async (req, res) => {
  try {
    const { type, status, search, page = 1, limit = 20 } = req.query;
    const where = { userId: req.userId };
    if (type) where.type = type;
    if (status) where.status = status;
    if (search) where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { labName: { contains: search, mode: "insensitive" } },
      { doctorName: { contains: search, mode: "insensitive" } },
    ];
    const [total, reports] = await Promise.all([
      prisma.report.count({ where }),
      prisma.report.findMany({ where, orderBy: { date: "desc" }, take: +limit, skip: (+page - 1) * +limit }),
    ]);
    res.json({ success: true, total, reports });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.get("/:id", async (req, res) => {
  try {
    const report = await prisma.report.findFirst({ where: resolveWhere(req.params.id, req.userId) });
    if (!report) return res.status(404).json({ success: false, message: "Not found" });
    res.json({ success: true, report });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post("/", upload.single("file"), async (req, res) => {
  try {
    const { title, type, date, labName, doctorName, description, findings, notes, status, tags, city } = req.body;
    let fileUrl = "", filePublicId = "", fileType = "none";
    if (req.file) {
      fileUrl = req.file.path;
      filePublicId = req.file.filename;
      fileType = req.file.mimetype === "application/pdf" ? "pdf" : "image";
    }

    // Run AI analysis
    let aiAnalysis = null;
    let suggestedHospitals = [];
    try {
      aiAnalysis = await analyzeReport({ imageUrl: fileUrl, fileType, title, reportType: type, description });
      if (aiAnalysis) {
        aiAnalysis.analyzedAt = new Date();
        const urgency = aiAnalysis.urgency || "LOW";
        suggestedHospitals = getHospitals(city, urgency);
      }
    } catch (e) { console.error("AI step failed:", e.message); }

    const publicId = await generatePublicId(prisma.report, "RPT");

    const report = await prisma.report.create({
      data: {
        userId: req.userId,
        publicId,
        title, type, date: new Date(date), labName, doctorName, description, findings, notes,
        status: status || "pending",
        tags: tags ? tags.split(",").map(t => t.trim()).filter(Boolean) : [],
        fileUrl, filePublicId, fileType,
        aiAnalysis,
        suggestedHospitals,
      },
    });

    res.status(201).json({ success: true, report });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put("/:id", async (req, res) => {
  try {
    const found = await prisma.report.findFirst({ where: resolveWhere(req.params.id, req.userId) });
    if (!found) return res.status(404).json({ success: false, message: "Not found" });

    const { id, userId, publicId, createdAt, updatedAt, ...data } = req.body;
    if (data.date) data.date = new Date(data.date);

    const report = await prisma.report.update({ where: { id: found.id }, data });
    res.json({ success: true, report });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Invalid report id"
      });
    }

    const found = await prisma.report.findFirst({ where: resolveWhere(id, req.userId) });

    if (!found) {
      return res.status(404).json({
        success: false,
        message: "Report not found or unauthorized"
      });
    }

    await prisma.report.delete({ where: { id: found.id } });

    res.json({ success: true });
  } catch (err) {
    console.error("DELETE REPORT ERROR:", err);
    res.status(500).json({
      success: false,
      message: err.message
    });
  }
});

router.patch("/:id/star", async (req, res) => {
  try {
    const found = await prisma.report.findFirst({ where: resolveWhere(req.params.id, req.userId) });
    if (!found) return res.status(404).json({ success: false, message: "Not found" });
    const report = await prisma.report.update({ where: { id: found.id }, data: { isStarred: !found.isStarred } });
    res.json({ success: true, isStarred: report.isStarred });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Re-run AI analysis
router.post("/:id/analyze", async (req, res) => {
  try {
    const found = await prisma.report.findFirst({ where: resolveWhere(req.params.id, req.userId) });
    if (!found) return res.status(404).json({ success: false, message: "Not found" });
    const aiAnalysis = await analyzeReport({
      imageUrl: found.fileUrl, fileType: found.fileType,
      title: found.title, reportType: found.type, description: found.description,
    });
    let report = found;
    if (aiAnalysis) {
      aiAnalysis.analyzedAt = new Date();
      report = await prisma.report.update({ where: { id: found.id }, data: { aiAnalysis } });
    }
    res.json({ success: true, aiAnalysis: report.aiAnalysis });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
