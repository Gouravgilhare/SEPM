import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
  {
    activity: { type: String, required: true, trim: true },
    confidence: { type: Number, required: true },
    faceName: { type: String, default: "" },
    faceConfidence: { type: Number, default: 0 }
  },
  { timestamps: true }
);

activityLogSchema.index({ createdAt: -1 });

export const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);
