const { supabase } = require("../lib/supabase");
const prisma = require("../lib/prisma");

async function protect(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
  if (!token) return res.status(401).json({ success: false, message: "Unauthorized" });

  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return res.status(401).json({ success: false, message: "Unauthorized" });

  req.supabaseUser = data.user;
  next();
}

async function attachUser(req, res, next) {
  const { id, email } = req.supabaseUser;
  req.userId = id;
  try {
    await prisma.user.upsert({
      where: { id },
      update: {},
      create: { id, email: email || "" },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Failed to sync user" });
  }
  next();
}

module.exports = { protect, attachUser };
