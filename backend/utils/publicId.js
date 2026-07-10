const CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // omit I/O/0/1 to avoid visual confusion

function randomId(prefix) {
  return prefix + "-" + Array.from({ length: 8 }, () => CHARS[Math.floor(Math.random() * CHARS.length)]).join("");
}

// model is a Prisma delegate (e.g. prisma.report) with a unique `publicId` field.
async function generatePublicId(model, prefix) {
  let id;
  do {
    id = randomId(prefix);
  } while (await model.findUnique({ where: { publicId: id }, select: { id: true } }));
  return id;
}

module.exports = { generatePublicId };
