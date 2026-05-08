import express from "express";
import { listUsers, upsertUser } from "../controllers/usersController.js";

export const usersRouter = express.Router();

usersRouter.get("/", listUsers);
usersRouter.post("/", upsertUser);
