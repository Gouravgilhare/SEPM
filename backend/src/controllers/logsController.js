import { ActivityLog } from "../models/ActivityLog.js";

export async function listLogs(req, res) {
  const limit = Math.min(Number(req.query.limit || 50), 200);
  const logs = await ActivityLog.find({}, { activity: 1, confidence: 1, faceName: 1, faceConfidence: 1, createdAt: 1 })
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  res.json(
    logs.map((l) => ({
      id: l._id,
      activity: l.activity,
      confidence: l.confidence,
      faceName: l.faceName,
      faceConfidence: l.faceConfidence,
      time: l.createdAt?.toISOString?.() ?? new Date().toISOString()
    }))
  );
}

export async function createLog(req, res) {
  const { activity, confidence, faceName, faceConfidence } = req.body || {};
  if (!activity || typeof confidence !== "number") {
    res.status(400);
    throw new Error("activity and numeric confidence are required");
  }

  await ActivityLog.create({
    activity: String(activity),
    confidence,
    faceName: faceName ? String(faceName) : "",
    faceConfidence: typeof faceConfidence === "number" ? faceConfidence : 0
  });

  res.status(201).json({ ok: true });
}

export async function clearLogs(req, res) {
  await ActivityLog.deleteMany({});
  res.status(204).end();
}
