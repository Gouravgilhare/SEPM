import express from "express";
import cors from "cors";
import morgan from "morgan";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import { connectDb } from "./src/config/db.js";
import { usersRouter } from "./src/routes/usersRoutes.js";
import { facesRouter } from "./src/routes/facesRoutes.js";
import { logsRouter } from "./src/routes/logsRoutes.js";
import { errorHandler, notFound } from "./src/middlewares/errorHandler.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, ".env") });

const app = express();
const PORT = process.env.PORT || 5000;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

app.use(morgan("dev"));
app.use(cors({ origin: FRONTEND_ORIGIN }));
app.use(express.json({ limit: "5mb" }));

try {
  await connectDb();
  console.log("MongoDB connected");
} catch (err) {
  console.error(err?.message || err);
  console.error("Server not started. Fix MONGO_URI in backend/.env");
  process.exit(1);
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true, service: "had-backend", time: Date.now() });
});

app.use("/api/users", usersRouter);
app.use("/api/faces", facesRouter);
app.use("/api/logs", logsRouter);

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  const baseUrl = `http://localhost:${PORT}`;
  console.log(`Backend listening on ${baseUrl}`);
  console.log(
    [
      "✅ All services ready:",
      `- MongoDB: connected`,
      `- Health: ${baseUrl}/api/health`,
      `- Users:  ${baseUrl}/api/users`,
      `- Faces:  ${baseUrl}/api/faces`,
      `- Logs:   ${baseUrl}/api/logs`,
      `- CORS:   ${FRONTEND_ORIGIN}`
    ].join("\n")
  );
});
