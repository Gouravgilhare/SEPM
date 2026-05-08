import { FaceEnrollment } from "../models/FaceEnrollment.js";

export async function getFacesMap(req, res) {
  const rows = await FaceEnrollment.find({}, { email: 1, descriptor: 1 }).lean();

  const map = {};
  for (const r of rows) {
    map[r.email] = map[r.email] || [];
    map[r.email].push(r.descriptor);
  }

  res.json(map);
}

export async function enrollFace(req, res) {
  const { email, descriptor } = req.body || {};
  if (!email || !Array.isArray(descriptor) || descriptor.length === 0) {
    res.status(400);
    throw new Error("email and descriptor[] are required");
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  await FaceEnrollment.create({ email: normalizedEmail, descriptor });
  res.status(201).json({ ok: true });
}

export async function clearFaces(req, res) {
  await FaceEnrollment.deleteMany({});
  res.json({ ok: true });
}
