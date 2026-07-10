const prisma = require("../lib/prisma");

// Checks the isAdmin flag on the user's Postgres row (set manually via DB for now).
async function requireAdmin(req, res, next) {
  if (!req.userId) return res.status(401).json({ success: false, message: "Unauthorized" });

  const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { isAdmin: true } });
  if (!user?.isAdmin) {
    return res.status(403).json({ success: false, message: "Admin access required" });
  }
  next();
}

module.exports = { requireAdmin };
