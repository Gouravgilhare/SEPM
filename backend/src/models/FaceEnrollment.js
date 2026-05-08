import mongoose from "mongoose";

const faceEnrollmentSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true, index: true },
    descriptor: { type: [Number], required: true }
  },
  { timestamps: true }
);

faceEnrollmentSchema.index({ email: 1, createdAt: -1 });

export const FaceEnrollment = mongoose.model("FaceEnrollment", faceEnrollmentSchema);
