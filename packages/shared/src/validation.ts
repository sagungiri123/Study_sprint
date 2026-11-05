import { z } from "zod";
import {
  ALL_TOPICS,
  IDS,
  ensureAllSemesters,
  migrateLegacy,
  type WorkspaceState,
} from "./planner.js";
const id = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9_-]+$/);
const isoDate = z
  .string()
  .regex(/^20\d{2}-\d{2}-\d{2}$/)
  .refine((d) => {
    try {
      return new Date(d + "T00:00:00Z").toISOString().slice(0, 10) === d;
    } catch {
      return false;
    }
  }, "Invalid calendar date");
const optionalDate = z.union([z.literal(""), isoDate]);
const priority = z.number().int().min(1).max(3);
const topicStatus = z.union([z.literal(0), z.literal(1), z.literal(2)]);
const blockSchema = z
  .object({
    id,
    subject: id,
    title: z.string().trim().min(1).max(200),
    minutes: z.number().int().min(15).max(720).multipleOf(15),
    kind: z.enum(["Learn", "Practise", "Recall", "Past paper"]),
    done: z.boolean(),
  })
  .strict();
const days = z
  .record(
    isoDate,
    z
      .array(blockSchema)
      .max(12)
      .refine(
        (bs) =>
          bs.reduce((n, b) => n + b.minutes, 0) <= 720 &&
          new Set(bs.map((b) => b.id)).size === bs.length,
      ),
  )
  .refine((d) => Object.keys(d).length <= 400);
const base = {
  dailyMinutes: z.number().int().min(60).max(720).multipleOf(15),
  examMinutes: z.number().int().min(0).max(240).multipleOf(15),
  days,
};
const subjectSchema = z
  .object({
    id,
    name: z.string().trim().min(1).max(100),
    short: z.string().trim().min(1).max(12),
    code: z.string().trim().max(30),
    date: optionalDate,
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    units: z
      .array(
        z
          .object({
            title: z.string().trim().min(1).max(100),
            topics: z
              .array(
                z
                  .object({
                    id,
                    title: z.string().trim().min(1).max(200),
                    high: z.boolean(),
                  })
                  .strict(),
              )
              .max(100),
          })
          .strict(),
      )
      .max(30),
  })
  .strict();
export const stateSchema = z
  .object({
    version: z.literal(2),
    subjects: z.array(subjectSchema).max(30),
    selected: z.array(id).max(30),
    dates: z.record(id, optionalDate),
    priorities: z.record(id, priority),
    topics: z.record(id, topicStatus),
    mocks: z.record(id, z.number().int().min(0).max(60)),
    targets: z.record(id, z.number().int().min(1).max(60)).default({}),
    ...base,
  })
  .strict()
  .superRefine((s, ctx) => {
    const subjectIds = new Set(s.subjects.map((x) => x.id));
    const topicIds = s.subjects.flatMap((x) =>
      x.units.flatMap((u) => u.topics.map((t) => t.id)),
    );
    const allowedTopics = new Set(topicIds);
    const invalid = (message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    if (
      subjectIds.size !== s.subjects.length ||
      allowedTopics.size !== topicIds.length ||
      topicIds.length > 1500
    )
      invalid("Subject and topic IDs must be unique.");
    if (
      (s.subjects.length && !s.selected.length) ||
      new Set(s.selected).size !== s.selected.length ||
      s.selected.some((x) => !subjectIds.has(x))
    )
      invalid("Choose valid subjects.");
    for (const field of [s.dates, s.priorities])
      if (
        Object.keys(field).length !== subjectIds.size ||
        Object.keys(field).some((x) => !subjectIds.has(x))
      )
        invalid("Each subject needs its own settings.");
    if (
      Object.keys(s.mocks).some((x) => !subjectIds.has(x)) ||
      Object.keys(s.targets || {}).some((x) => !subjectIds.has(x)) ||
      Object.keys(s.topics).some((x) => !allowedTopics.has(x)) ||
      Object.values(s.days).some((bs) =>
        bs.some((b) => !subjectIds.has(b.subject)),
      )
    )
      invalid("Records must belong to this exam session.");
  });
export const workspaceSchema = z
  .object({
    version: z.literal(2),
    activeSessionId: id,
    sessions: z
      .array(
        z
          .object({
            id,
            semester: z.number().int().min(1).max(8),
            name: z.string().trim().min(1).max(100),
            examTime: z.string().trim().min(1).max(60),
            state: stateSchema,
          })
          .strict(),
      )
      .min(1)
      .max(20),
  })
  .strict()
  .superRefine((s, ctx) => {
    if (
      new Set(s.sessions.map((x) => x.id)).size !== s.sessions.length ||
      !s.sessions.some((x) => x.id === s.activeSessionId)
    )
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Choose an existing unique exam session.",
      });
  });
const legacySubject = z.enum(["os", "nm", "se", "sl", "db"]);
const bySubject = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ os: value, nm: value, se: value, sl: value, db: value }).strict();
const legacyTopicIds = new Set(ALL_TOPICS.map((t) => t.id));
export const legacySchema = z
  .object({
    version: z.literal(1),
    selected: z
      .array(legacySubject)
      .min(1)
      .max(5)
      .refine((v) => new Set(v).size === v.length),
    dates: bySubject(isoDate),
    priorities: bySubject(priority),
    topics: z.record(
      z.string().refine((x) => legacyTopicIds.has(x)),
      topicStatus,
    ),
    mocks: z
      .object(
        Object.fromEntries(
          IDS.map((x) => [x, z.number().int().min(0).max(60).optional()]),
        ),
      )
      .strict(),
    targets: z.record(legacySubject, z.number().int().min(1).max(60)).optional(),
    ...base,
  })
  .strict();
export function decodeWorkspace(value: unknown): WorkspaceState {
  const result = workspaceSchema.safeParse(value);
  if (result.success) return ensureAllSemesters(result.data);
  return ensureAllSemesters(
    workspaceSchema.parse(migrateLegacy(legacySchema.parse(value))),
  );
}
export const saveSchema = z
  .object({ state: workspaceSchema, revision: z.number().int().min(0) })
  .strict();
