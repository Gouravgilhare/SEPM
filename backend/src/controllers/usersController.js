import { User } from "../models/User.js";

export async function listUsers(req, res) {
  const users = await User.find({}, { name: 1, email: 1, createdAt: 1 })
    .sort({ name: 1 })
    .lean();
  res.json(
    users.map((u) => ({
      id: u.email,
      name: u.name,
      email: u.email,
      createdAt: u.createdAt?.getTime?.() ?? Date.now()
    }))
  );
}

export async function upsertUser(req, res) {
  const { name, email } = req.body || {};
  if (!name || !email) {
    res.status(400);
    throw new Error("name and email are required");
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const normalizedName = String(name).trim();

  const user = await User.findOneAndUpdate(
    { email: normalizedEmail },
    { $set: { name: normalizedName, email: normalizedEmail } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  res.status(201).json({
    id: user.email,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt?.getTime?.() ?? Date.now()
  });
}
