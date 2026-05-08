import express from "express";
import { clearLogs, createLog, listLogs } from "../controllers/logsController.js";

export const logsRouter = express.Router();

logsRouter.get("/", listLogs);
logsRouter.post("/", createLog);
logsRouter.delete("/", clearLogs);
