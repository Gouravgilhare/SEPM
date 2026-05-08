import express from "express";
import { clearFaces, enrollFace, getFacesMap } from "../controllers/facesController.js";

export const facesRouter = express.Router();

facesRouter.get("/", getFacesMap);
facesRouter.post("/enroll", enrollFace);
facesRouter.delete("/", clearFaces);
