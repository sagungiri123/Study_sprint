import { z } from "zod";
export const MAX_PAPER_BYTES = 20 * 1024 * 1024;
export const MAX_PAPER_BATCH = 10;
export const PAPER_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp";
export const paperMetadataSchema = z
  .object({
    semester: z.coerce.number().int().min(1).max(8),
    title: z.string().trim().min(1).max(160),
    subjectName: z.string().trim().max(100),
    courseCode: z.string().trim().max(30),
    examYear: z.string().trim().max(30),
    paperType: z.enum(["Regular", "Partial", "Other", "Syllabus"]),
  })
  .strict();
export type PaperMetadata = z.infer<typeof paperMetadataSchema>;
export type BoardPaper = PaperMetadata & {
  id: string;
  filename: string;
  contentType: string;
  size: number;
  createdAt: string;
  trashedAt: string | null;
};
export type PaperFileType = {
  contentType: "application/pdf" | "image/jpeg" | "image/png" | "image/webp";
  extension: "pdf" | "jpg" | "png" | "webp";
};
export function inspectPaper(
  bytes: Uint8Array,
  filename: string,
): PaperFileType {
  const is = (...prefix: number[]) => prefix.every((b, i) => bytes[i] === b);
  let result: PaperFileType | null = null;
  if (
    is(0x25, 0x50, 0x44, 0x46, 0x2d) &&
    new TextDecoder().decode(bytes.slice(-2048)).includes("%%EOF")
  )
    result = { contentType: "application/pdf", extension: "pdf" };
  else if (is(0xff, 0xd8, 0xff))
    result = { contentType: "image/jpeg", extension: "jpg" };
  else if (is(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))
    result = { contentType: "image/png", extension: "png" };
  else if (
    is(0x52, 0x49, 0x46, 0x46) &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  )
    result = { contentType: "image/webp", extension: "webp" };
  if (!result)
    throw Error(
      "Choose a PDF, JPG, PNG or WebP file. This file’s content is not supported.",
    );
  const ext = filename.split(".").pop()?.toLowerCase();
  if (
    ext !== result.extension &&
    !(result.extension === "jpg" && ext === "jpeg")
  )
    throw Error("The filename extension does not match the file’s content.");
  return result;
}
export const safeFilename = (name: string) =>
  name
    .split(/[\\/]/)
    .pop()!
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .trim()
    .slice(0, 180) || "board-paper.pdf";
export const fileSize = (n: number) =>
  n >= 1024 * 1024
    ? `${(n / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(n / 1024))} KB`;
export function contentDisposition(filename: string, download: boolean) {
  const ascii = filename.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 180);
  return `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())}`;
}

export function uploadId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = crypto.getRandomValues(new Uint8Array(1))[0] & 15;
    return (c === "x" ? r : (r & 3) | 8).toString(16);
  });
}
