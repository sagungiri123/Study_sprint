import { Schema, type Connection } from "mongoose";
import { workspaceSchema } from "@studysprint/shared/validation";
const userSchema = new Schema(
  {
    googleSubject: { type: String, required: true, unique: true, index: true },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    name: { type: String, required: true, maxlength: 100 },
  },
  { timestamps: true, versionKey: false },
);
const plannerSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    state: {
      type: Schema.Types.Mixed,
      required: true,
      validate: {
        validator: (v: unknown) => workspaceSchema.safeParse(v).success,
        message: "Invalid planner workspace",
      },
    },
    revision: { type: Number, required: true, min: 1 },
    updatedAt: { type: Date, required: true },
  },
  { versionKey: false },
);
const paperSchema = new Schema(
  {
    _id: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    semester: { type: Number, required: true, min: 1, max: 8 },
    title: { type: String, required: true, maxlength: 160 },
    subjectName: { type: String, default: "", maxlength: 100 },
    courseCode: { type: String, default: "", maxlength: 30 },
    examYear: { type: String, default: "", maxlength: 30 },
    paperType: {
      type: String,
      enum: ["Regular", "Partial", "Other", "Syllabus"],
      required: true,
    },
    filename: { type: String, required: true, maxlength: 180 },
    contentType: {
      type: String,
      enum: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
      required: true,
    },
    size: { type: Number, required: true, min: 1, max: 20 * 1024 * 1024 },
    cloudinary: {
      assetId: { type: String, required: true },
      publicId: { type: String, required: true },
      resourceType: { type: String, enum: ["raw"], required: true },
      deliveryType: { type: String, enum: ["authenticated"], required: true },
    },
    createdAt: { type: Date, required: true },
    trashedAt: { type: Date, default: null },
    extractedText: { type: String, default: "", maxlength: 40000 },
    aiAnalysis: { type: Schema.Types.Mixed, default: null },
  },
  { versionKey: false },
);
paperSchema.index({
  userId: 1,
  semester: 1,
  trashedAt: 1,
  createdAt: -1,
  _id: -1,
});
export function createModels(connection: Connection) {
  return {
    User: connection.model("User", userSchema),
    Planner: connection.model("Planner", plannerSchema),
    Paper: connection.model("Paper", paperSchema),
  };
}
export type Models = ReturnType<typeof createModels>;
