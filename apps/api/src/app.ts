import express, {
  type Request,
  type Response,
  type NextFunction,
} from "express";
import session, { type Store } from "express-session";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import multer from "multer";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { pipeline } from "node:stream/promises";
import mongoose from "mongoose";
import { z } from "zod";
import { decodeWorkspace, saveSchema } from "@studysprint/shared/validation";
import {
  MAX_PAPER_BYTES,
  paperMetadataSchema,
  inspectPaper,
  safeFilename,
  contentDisposition,
  type BoardPaper,
} from "@studysprint/shared/papers";
import type { Config } from "./config.js";
import type { Models } from "./models.js";
import type {
  GoogleProvider,
  PaperStorage,
  OAuthFlow,
  CloudAsset,
  AiService,
  PlannerContext,
  PlannerSubjectSummary,
  AiMessage,
} from "./types.js";
import { createAiService, extractPdfText } from "./ai.js";
import { HttpError, duplicate } from "./errors.js";
type Dependencies = {
  config: Config;
  models: Models;
  sessionStore: Store;
  google: GoogleProvider;
  storage: PaperStorage;
  ai?: AiService;
};
const idSchema = z.string().uuid();
const same = (a: string, b: string) => {
  const left = Buffer.from(a),
    right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};
const saveSession = (req: Request) =>
  new Promise<void>((resolve, reject) =>
    req.session.save((e) => (e ? reject(e) : resolve())),
  );
const regenerate = (req: Request) =>
  new Promise<void>((resolve, reject) =>
    req.session.regenerate((e) => (e ? reject(e) : resolve())),
  );
const publicPaper = (p: any): BoardPaper => ({
  id: String(p._id),
  semester: p.semester,
  title: p.title,
  subjectName: p.subjectName,
  courseCode: p.courseCode,
  examYear: p.examYear,
  paperType: p.paperType,
  filename: p.filename,
  contentType: p.contentType,
  size: p.size,
  createdAt: new Date(p.createdAt).toISOString(),
  trashedAt: p.trashedAt ? new Date(p.trashedAt).toISOString() : null,
});
export function createApp({
  config,
  models,
  sessionStore,
  google,
  storage,
  ai = createAiService(config),
}: Dependencies) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.TRUST_PROXY_HOPS);
  app.use(helmet());
  app.use("/api", (_req, res, next) => {
    res.set({
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    next();
  });
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.use(express.json({ limit: "2mb" }));
  app.use(
    session({
      name: "studysprint.sid",
      secret: config.SESSION_SECRET,
      store: sessionStore,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: config.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      },
    }),
  );
  app.use("/api", (req, _res, next) => {
    if (
      ["POST", "PUT", "PATCH", "DELETE"].includes(req.method) &&
      req.get("origin") !== config.WEB_ORIGIN
    )
      return next(new HttpError(403, "Invalid request origin."));
    next();
  });
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many sign-in attempts. Please try again later." },
  });
  const isAllowedEmail = (email: string) =>
    config.ALLOWED_GOOGLE_EMAILS.includes("*") ||
    config.ALLOWED_GOOGLE_EMAILS.includes(email.toLowerCase());
  const OAUTH_FLOW_TTL_MS = 10 * 60 * 1000;
  const webHost = new URL(config.WEB_ORIGIN).host;
  app.get("/api/auth/google", loginLimiter, async (req, res) => {
    const forwardedHost = (req.get("x-forwarded-host") || "")
      .split(",")[0]
      .trim();
    if (forwardedHost && forwardedHost !== webHost) {
      return res.redirect(`${config.WEB_ORIGIN}/api/auth/google`);
    }
    const now = Date.now();
    const flow: OAuthFlow = {
      state: randomBytes(32).toString("base64url"),
      nonce: randomBytes(32).toString("base64url"),
      verifier: randomBytes(48).toString("base64url"),
      createdAt: now,
    };
    const existing = [
      ...(req.session.oauthFlows || []),
      ...(req.session.oauth ? [req.session.oauth] : []),
    ].filter((f) => now - f.createdAt <= OAUTH_FLOW_TTL_MS && now >= f.createdAt);
    req.session.oauthFlows = [...existing.slice(-4), flow];
    delete req.session.oauth;
    await saveSession(req);
    res.redirect(google.authorizationUrl(flow));
  });
  app.get("/api/auth/google/callback", loginLimiter, async (req, res) => {
    const state = typeof req.query.state === "string" ? req.query.state : "";
    const code = typeof req.query.code === "string" ? req.query.code : "";
    const now = Date.now();
    const candidates = [
      ...(req.session.oauthFlows || []),
      ...(req.session.oauth ? [req.session.oauth] : []),
    ];
    const flowIndex = candidates.findIndex(
      (f) =>
        same(state, f.state) &&
        now - f.createdAt <= OAUTH_FLOW_TTL_MS &&
        now >= f.createdAt,
    );
    const flow = flowIndex >= 0 ? candidates[flowIndex] : undefined;
    const remainingFlows = candidates.filter(
      (f, idx) =>
        idx !== flowIndex &&
        now - f.createdAt <= OAUTH_FLOW_TTL_MS &&
        now >= f.createdAt,
    );
    if (remainingFlows.length > 0) {
      req.session.oauthFlows = remainingFlows;
    } else {
      delete req.session.oauthFlows;
    }
    delete req.session.oauth;
    await saveSession(req);
    const redirectError = (error: string) =>
      res.redirect(`${config.WEB_ORIGIN}/login?error=${error}`);
    if (!flow) return redirectError("invalid_state");
    if (req.query.error) return redirectError("access_denied");
    if (!code) return redirectError("authentication_failed");
    try {
      const identity = await google.verify(code, flow);
      if (
        !identity.emailVerified ||
        !identity.sub ||
        !isAllowedEmail(identity.email)
      )
        return redirectError("account_not_allowed");
      let user;
      try {
        user = await models.User.findOneAndUpdate(
          { googleSubject: identity.sub },
          {
            $set: {
              email: identity.email.toLowerCase(),
              name: identity.name.slice(0, 100),
            },
          },
          { upsert: true, new: true, runValidators: true },
        );
      } catch (error) {
        if (!duplicate(error)) throw error;
        user = await models.User.findOne({ googleSubject: identity.sub });
      }
      if (!user) throw Error("No user");
      await regenerate(req);
      req.session.userId = String(user._id);
      await saveSession(req);
      return res.redirect(config.WEB_ORIGIN + "/");
    } catch {
      return redirectError("authentication_failed");
    }
  });
  app.post("/api/auth/logout", async (req, res) => {
    await new Promise<void>((resolve, reject) =>
      req.session.destroy((error) => (error ? reject(error) : resolve())),
    );
    res.clearCookie("studysprint.sid", {
      httpOnly: true,
      secure: config.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
    res.status(204).end();
  });
  const requireUser = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    if (!req.session.userId || !mongoose.isValidObjectId(req.session.userId))
      return next(
        new HttpError(401, "Sign in with Google to use your planner."),
      );
    const user = await models.User.findById(req.session.userId).lean();
    if (!user || !isAllowedEmail(user.email))
      return next(
        new HttpError(401, "Sign in with an allowed Google account."),
      );
    res.locals.user = {
      id: String(user._id),
      name: user.name,
      email: user.email,
    };
    next();
  };
  app.use("/api", requireUser);
  app.get("/api/auth/me", (_req, res) => res.json({ user: res.locals.user }));
  app.get("/api/planner", async (_req, res) => {
    const row = await models.Planner.findOne({
      userId: res.locals.user.id,
    }).lean();
    res.json({
      state: row ? decodeWorkspace(row.state) : null,
      revision: row?.revision || 0,
    });
  });
  app.put("/api/planner", async (req, res) => {
    if (req.body?.state?.version === 1)
      throw new HttpError(409, "Reload the latest planner before saving.");
    const parsed = saveSchema.safeParse(req.body);
    if (!parsed.success)
      throw new HttpError(
        400,
        "Check your study-plan dates, subjects and durations.",
      );
    const { state, revision } = parsed.data;
    let row;
    try {
      row =
        revision === 0
          ? await models.Planner.create({
              userId: res.locals.user.id,
              state,
              revision: 1,
              updatedAt: new Date(),
            })
          : await models.Planner.findOneAndUpdate(
              { userId: res.locals.user.id, revision },
              { $set: { state, updatedAt: new Date() }, $inc: { revision: 1 } },
              { new: true, runValidators: true },
            );
    } catch (error) {
      if (duplicate(error))
        throw new HttpError(
          409,
          "This planner changed on another device. Reload the latest version.",
        );
      throw error;
    }
    if (!row)
      throw new HttpError(
        409,
        "This planner changed on another device. Reload the latest version.",
      );
    res.json({ revision: row.revision });
  });
  const listing = z.object({
    semester: z
      .string()
      .regex(/^[1-8]$/)
      .transform(Number),
    page: z.coerce.number().int().min(0).max(10000).default(0),
    q: z.string().trim().max(100).default(""),
    trash: z.enum(["0", "1"]).default("0"),
  });
  app.get("/api/papers", async (req, res) => {
    const parsed = listing.safeParse(req.query);
    if (!parsed.success)
      throw new HttpError(400, "Choose a valid semester or search.");
    const { semester, page, q, trash } = parsed.data;
    const filter: Record<string, unknown> = {
      userId: res.locals.user.id,
      semester,
      trashedAt: trash === "1" ? { $ne: null } : null,
    };
    if (q) {
      const regex = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      filter.$or = ["title", "subjectName", "courseCode", "examYear"].map(
        (key) => ({ [key]: regex }),
      );
    }
    const rows = await models.Paper.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(page * 50)
      .limit(51)
      .lean();
    res.json({
      papers: rows.slice(0, 50).map(publicPaper),
      hasMore: rows.length > 50,
    });
  });
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MAX_PAPER_BYTES,
      files: 1,
      fields: 7,
      fieldSize: 4096,
      parts: 8,
    },
  }).single("file");
  const uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Upload limit reached. Please try again shortly." },
  });
  const slots = new Map<string, number>();
  app.post(
    "/api/papers",
    uploadLimiter,
    (req, res, next) => {
      const owner = res.locals.user.id,
        count = slots.get(owner) || 0;
      if (count >= 2)
        return next(
          new HttpError(429, "Wait for your current uploads to finish."),
        );
      slots.set(owner, count + 1);
      let released = false;
      const release = () => {
        if (released) return;
        released = true;
        const left = (slots.get(owner) || 1) - 1;
        if (left) slots.set(owner, left);
        else slots.delete(owner);
      };
      res.once("finish", release);
      res.once("close", release);
      const length = Number(req.get("content-length") || 0);
      if (length > MAX_PAPER_BYTES + 65536)
        return next(new HttpError(413, "Each file must be 20 MB or smaller."));
      next();
    },
    upload,
    async (req, res) => {
      if (!req.file?.size) throw new HttpError(400, "Choose a non-empty file.");
      const id = idSchema.safeParse(req.body.uploadId);
      if (!id.success)
        throw new HttpError(400, "Choose the file again and retry.");
      const parsed = paperMetadataSchema.safeParse(
        Object.fromEntries(
          [
            "semester",
            "title",
            "subjectName",
            "courseCode",
            "examYear",
            "paperType",
          ].map((k) => [k, req.body[k]]),
        ),
      );
      if (!parsed.success) throw new HttpError(400, "Check the paper details.");
      const owner = res.locals.user.id;
      const existing = await models.Paper.findOne({
        _id: id.data,
        userId: owner,
      }).lean();
      if (existing) {
        res.json({ paper: publicPaper(existing) });
        return;
      }
      const filename = safeFilename(req.file.originalname);
      let detected;
      try {
        detected = inspectPaper(req.file.buffer, filename);
      } catch (e) {
        throw new HttpError(415, (e as Error).message);
      }
      const extractedText =
        detected.contentType === "application/pdf"
          ? await extractPdfText(req.file.buffer)
          : "";
      const asset = await storage.save(
        req.file.buffer,
        detected.extension,
        owner,
        id.data,
      );
      let row;
      try {
        row = await models.Paper.create({
          ...parsed.data,
          _id: id.data,
          userId: owner,
          filename,
          contentType: detected.contentType,
          size: req.file.size,
          cloudinary: asset,
          createdAt: new Date(),
          trashedAt: null,
          extractedText,
          aiAnalysis: null,
        });
      } catch (error) {
        try {
          await storage.remove(asset);
        } catch {
          console.warn("Could not clean up an unused upload.");
        }
        if (duplicate(error)) {
          const saved = await models.Paper.findOne({
            _id: id.data,
            userId: owner,
          }).lean();
          if (saved) {
            res.json({ paper: publicPaper(saved) });
            return;
          }
        }
        throw error;
      }
      res.status(201).json({ paper: publicPaper(row) });
    },
  );
  app.patch("/api/papers/:id", async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError(404, "Paper not found.");
    let values: Record<string, unknown>;
    if (req.body?.action === "trash") values = { trashedAt: new Date() };
    else if (req.body?.action === "restore") values = { trashedAt: null };
    else if (req.body?.action === "edit") {
      const parsed = paperMetadataSchema.safeParse(req.body.metadata);
      if (!parsed.success) throw new HttpError(400, "Check the paper details.");
      values = parsed.data;
    } else throw new HttpError(400, "Choose a valid action.");
    const row = await models.Paper.findOneAndUpdate(
      { _id: id.data, userId: res.locals.user.id },
      { $set: values },
      { new: true, runValidators: true },
    );
    if (!row) throw new HttpError(404, "Paper not found.");
    res.json({ paper: publicPaper(row) });
  });
  app.get("/api/papers/:id/file", async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError(404, "Paper not found.");
    const row = await models.Paper.findOne({
      _id: id.data,
      userId: res.locals.user.id,
      trashedAt: null,
    }).lean();
    if (!row) throw new HttpError(404, "Paper not found.");
    const file = await storage.open(row.cloudinary as CloudAsset);
    res.set({
      "Content-Type": row.contentType,
      "Content-Disposition": contentDisposition(
        row.filename,
        req.query.download === "1",
      ),
      "Content-Security-Policy": "default-src 'none'; frame-ancestors 'self'",
      "X-Frame-Options": "SAMEORIGIN",
    });
    if (file.size) res.set("Content-Length", String(file.size));
    await pipeline(file.stream, res);
  });
  const chatMessageSchema = z.object({
    role: z.enum(["user", "assistant", "system"]),
    content: z.string().min(1).max(8000),
  });
  const chatRequestSchema = z.object({
    messages: z.array(chatMessageSchema).min(1).max(50),
    context: z
      .object({
        activeTab: z.string().max(50).optional(),
      })
      .optional(),
  });
  const aiChatLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "Too many AI requests. Please slow down." },
  });
  const readStorageBuffer = async (asset: CloudAsset): Promise<Buffer> => {
    const file = await storage.open(asset);
    const chunks: Buffer[] = [];
    for await (const chunk of file.stream) {
      chunks.push(Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  };
  const mapPaperContext = (p: any) => ({
    id: String(p._id),
    semester: p.semester,
    title: p.title,
    subjectName: p.subjectName || "",
    courseCode: p.courseCode || "",
    examYear: p.examYear || "",
    paperType: p.paperType || "Regular",
    contentType: p.contentType,
    extractedText: p.extractedText || "",
    aiAnalysis: p.aiAnalysis || null,
  });
  const extractPlannerContext = (
    state: any,
    activeTab?: string,
    papers: any[] = [],
  ): PlannerContext => {
    if (!state) {
      return {
        activeTab,
        recentPapers: papers.map(mapPaperContext),
      };
    }
    const activeSess =
      state.sessions?.find((s: any) => s.id === state.activeSessionId) ||
      state.sessions?.[0];
    const sessionState = activeSess?.state || state;
    const activeSemester = activeSess?.semester ?? state.activeSemester;
    const sessionName = activeSess?.name ?? state.sessions?.[activeSemester]?.name;
    const today = new Date().toISOString().slice(0, 10);
    const subjectSummaries: PlannerSubjectSummary[] = (
      sessionState.subjects || []
    ).map((sub: any) => {
      const examDate = sessionState.dates?.[sub.id] || sub.date;
      let daysRemaining: number | null = null;
      if (examDate) {
        const diffMs =
          new Date(examDate).getTime() - new Date(today).getTime();
        daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
      }
      let readyTopics = 0;
      let revisingTopics = 0;
      let unreadTopics = 0;
      const lowReadinessTopics: string[] = [];
      const units = (sub.units || []).map((u: any) => {
        const unitTopics = (u.topics || []).map((t: any) => {
          const rawStatus = sessionState.topics?.[t.id] ?? 0;
          const status: "Ready" | "Revising" | "Unread" =
            rawStatus === 2
              ? "Ready"
              : rawStatus === 1
                ? "Revising"
                : "Unread";
          if (rawStatus === 2) {
            readyTopics++;
          } else if (rawStatus === 1) {
            revisingTopics++;
            lowReadinessTopics.push(`${t.title} [Revising]`);
          } else {
            unreadTopics++;
            lowReadinessTopics.push(`${t.title} [Unread]`);
          }
          return {
            title: String(t.title || ""),
            status,
            high: Boolean(t.high),
          };
        });
        return {
          title: String(u.title || ""),
          readyCount: unitTopics.filter((t: any) => t.status === "Ready").length,
          totalCount: unitTopics.length,
          topics: unitTopics,
        };
      });
      return {
        name: sub.name,
        code: sub.code,
        short: sub.short,
        examDate,
        daysRemaining,
        totalTopics: readyTopics + revisingTopics + unreadTopics,
        readyTopics,
        revisingTopics,
        unreadTopics,
        lowReadinessTopics,
        units,
      };
    });
    return {
      activeSemester,
      sessionName,
      subjects: subjectSummaries,
      recentPapers: papers.map(mapPaperContext),
      activeTab,
    };
  };
  const shouldHydratePapers = (messageText: string): boolean =>
    /\b(paper|papers|past|question|questions|syllabus|syllabi|summar|analy|extract|repeat|important|high.?yield|pdf|scan|upload|review)\b/i.test(
      messageText,
    );
  const hydratePapersForChat = async (
    userId: string,
    papers: any[],
    latestMessage: string,
    activeSemester: number | undefined,
    signal: AbortSignal,
  ) => {
    if (!papers.length || !shouldHydratePapers(latestMessage)) return papers;
    const queryLower = latestMessage.toLowerCase();
    const sorted = [...papers].sort((a, b) => {
      const aMatch =
        (a.subjectName && queryLower.includes(a.subjectName.toLowerCase())) ||
        (a.courseCode && queryLower.includes(a.courseCode.toLowerCase())) ||
        (a.title && queryLower.includes(a.title.toLowerCase())) ||
        (a.examYear && queryLower.includes(a.examYear.toLowerCase()))
          ? 2
          : a.semester === activeSemester
            ? 1
            : 0;
      const bMatch =
        (b.subjectName && queryLower.includes(b.subjectName.toLowerCase())) ||
        (b.courseCode && queryLower.includes(b.courseCode.toLowerCase())) ||
        (b.title && queryLower.includes(b.title.toLowerCase())) ||
        (b.examYear && queryLower.includes(b.examYear.toLowerCase()))
          ? 2
          : b.semester === activeSemester
            ? 1
            : 0;
      return bMatch - aMatch;
    });

    let hydratedCount = 0;
    for (const paper of sorted) {
      if (signal.aborted || hydratedCount >= 4) break;
      const isImage =
        typeof paper.contentType === "string" &&
        paper.contentType.startsWith("image/");
      const needsPdfText =
        paper.contentType === "application/pdf" && !paper.extractedText;
      const needsImageAnalysis = isImage && !paper.aiAnalysis;
      if (!needsPdfText && !needsImageAnalysis) continue;
      // Avoid burning extra LLM output tokens on images more than once per chat turn
      if (needsImageAnalysis && hydratedCount >= 1) continue;
      hydratedCount++;
      try {
        const buffer = await readStorageBuffer(paper.cloudinary as CloudAsset);
        let extractedText = paper.extractedText || "";
        if (needsPdfText) {
          extractedText = await extractPdfText(buffer);
        }
        let aiAnalysis = paper.aiAnalysis || null;
        if (needsImageAnalysis) {
          aiAnalysis = await ai.analyzePaper(
            buffer,
            paper.contentType,
            {
              title: paper.title,
              subjectName: paper.subjectName,
              courseCode: paper.courseCode,
              examYear: paper.examYear,
              paperType: paper.paperType,
              extractedText,
            },
            signal,
          );
        }
        paper.extractedText = extractedText;
        paper.aiAnalysis = aiAnalysis;
        await models.Paper.findOneAndUpdate(
          { _id: paper._id, userId },
          { $set: { extractedText, aiAnalysis } },
        );
      } catch {
        // Keep chat flowing even if one stored file cannot be fetched/analyzed
      }
    }
    return sorted;
  };
  app.get("/api/ai/status", (_req, res) => {
    res.json({
      configured: ai.isConfigured(),
      provider: ai.providerName,
    });
  });
  app.post("/api/ai/chat", aiChatLimiter, async (req, res, next) => {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "Invalid chat request format.");
    }
    if (!ai.isConfigured()) {
      throw new HttpError(
        503,
        "Study Sprint AI Copilot is not configured. Add your free GROQ_API_KEY in apps/api/.env or switch AI_PROVIDER=ollama.",
      );
    }
    const [plannerRow, papers] = await Promise.all([
      models.Planner.findOne({ userId: res.locals.user.id }).lean(),
      models.Paper.find({ userId: res.locals.user.id, trashedAt: null })
        .sort({ createdAt: -1 })
        .limit(15)
        .lean(),
    ]);
    const state = plannerRow ? decodeWorkspace(plannerRow.state) : null;
    const activeSess =
      state?.sessions?.find((s) => s.id === state.activeSessionId) ||
      state?.sessions?.[0];
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    const abortController = new AbortController();
    req.on("close", () => abortController.abort());
    try {
      const latestUserMessage =
        [...parsed.data.messages]
          .reverse()
          .find((m) => m.role === "user")?.content || "";
      const hydratedPapers = await hydratePapersForChat(
        res.locals.user.id,
        papers,
        latestUserMessage,
        activeSess?.semester,
        abortController.signal,
      );
      const plannerContext = extractPlannerContext(
        state,
        parsed.data.context?.activeTab,
        hydratedPapers,
      );
      const systemPrompt = ai.buildSystemPrompt(plannerContext);
      const messagesToSend: AiMessage[] = [
        { role: "system", content: systemPrompt },
        ...parsed.data.messages,
      ];
      await ai.streamChat(
        messagesToSend,
        (chunk) => {
          res.write(`data: ${JSON.stringify({ text: chunk })}\n\n`);
        },
        abortController.signal,
      );
      res.write("data: [DONE]\n\n");
      res.end();
    } catch (error) {
      if (res.headersSent) {
        res.write(
          `data: ${JSON.stringify({
            error:
              error instanceof Error ? error.message : "AI generation failed.",
          })}\n\n`,
        );
        res.end();
      } else {
        next(error);
      }
    }
  });
  const suggestPlanSchema = z.object({
    availableMinutes: z.coerce.number().int().min(15).max(720).default(240),
    targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    focusSubject: z.string().max(50).optional(),
  });
  app.post("/api/ai/papers/:id/analyze", aiChatLimiter, async (req, res) => {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError(404, "Paper not found.");
    if (!ai.isConfigured()) {
      throw new HttpError(
        503,
        "Study Sprint AI Copilot is not configured. Add your free GROQ_API_KEY in apps/api/.env or switch AI_PROVIDER=ollama.",
      );
    }
    const row = await models.Paper.findOne({
      _id: id.data,
      userId: res.locals.user.id,
      trashedAt: null,
    }).lean();
    if (!row) throw new HttpError(404, "Paper not found.");

    const buffer = await readStorageBuffer(row.cloudinary as CloudAsset);
    const extractedText =
      row.extractedText ||
      (row.contentType === "application/pdf"
        ? await extractPdfText(buffer)
        : "");

    const abortController = new AbortController();
    req.on("close", () => abortController.abort());

    const analysis = await ai.analyzePaper(
      buffer,
      row.contentType,
      {
        title: row.title,
        subjectName: row.subjectName,
        courseCode: row.courseCode,
        examYear: row.examYear,
        paperType: row.paperType,
        extractedText,
      },
      abortController.signal,
    );

    await models.Paper.findOneAndUpdate(
      { _id: id.data, userId: res.locals.user.id },
      { $set: { extractedText, aiAnalysis: analysis } },
    );

    res.json({ analysis });
  });
  app.post(
    "/api/ai/papers/:id/extract-syllabus",
    aiChatLimiter,
    async (req, res) => {
      const id = idSchema.safeParse(req.params.id);
      if (!id.success) throw new HttpError(404, "Paper not found.");
      if (!ai.isConfigured()) {
        throw new HttpError(
          503,
          "Study Sprint AI Copilot is not configured. Add your free GROQ_API_KEY in apps/api/.env or switch AI_PROVIDER=ollama.",
        );
      }
      const row = await models.Paper.findOne({
        _id: id.data,
        userId: res.locals.user.id,
        trashedAt: null,
      }).lean();
      if (!row) throw new HttpError(404, "Paper not found.");

      const buffer = await readStorageBuffer(row.cloudinary as CloudAsset);
      const extractedText =
        row.extractedText ||
        (row.contentType === "application/pdf"
          ? await extractPdfText(buffer)
          : "");

      const abortController = new AbortController();
      req.on("close", () => abortController.abort());

      const syllabus = await ai.extractSyllabus(
        buffer,
        row.contentType,
        {
          title: row.title,
          subjectName: row.subjectName,
          courseCode: row.courseCode,
          extractedText,
        },
        abortController.signal,
      );

      if (extractedText && !row.extractedText) {
        await models.Paper.findOneAndUpdate(
          { _id: id.data, userId: res.locals.user.id },
          { $set: { extractedText } },
        );
      }

      res.json({ syllabus });
    },
  );
  app.post("/api/ai/suggest-plan", aiChatLimiter, async (req, res) => {
    const parsed = suggestPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "Provide valid time parameters.");
    }
    if (!ai.isConfigured()) {
      throw new HttpError(
        503,
        "Study Sprint AI Copilot is not configured. Add your free GROQ_API_KEY in apps/api/.env or switch AI_PROVIDER=ollama.",
      );
    }
    const [plannerRow, papers] = await Promise.all([
      models.Planner.findOne({ userId: res.locals.user.id }).lean(),
      models.Paper.find({ userId: res.locals.user.id, trashedAt: null })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);
    const state = plannerRow ? decodeWorkspace(plannerRow.state) : null;
    const plannerContext = extractPlannerContext(state, "today", papers);

    const abortController = new AbortController();
    req.on("close", () => abortController.abort());

    const plan = await ai.suggestPlan(
      plannerContext,
      parsed.data.availableMinutes,
      parsed.data.targetDate,
      parsed.data.focusSubject,
      abortController.signal,
    );

    res.json({ plan });
  });
  app.use((_req, _res, next) => next(new HttpError(404, "Not found.")));
  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (error instanceof multer.MulterError) {
        res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({
          error:
            error.code === "LIMIT_FILE_SIZE"
              ? "Each file must be 20 MB or smaller."
              : "Choose one valid file per upload request.",
        });
        return;
      }
      if (error instanceof HttpError) {
        res.status(error.status).json({ error: error.message });
        return;
      }
      if (error instanceof SyntaxError) {
        res.status(400).json({ error: "Invalid JSON request." });
        return;
      }
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        error.status === 413
      ) {
        res.status(413).json({ error: "The study plan is too large." });
        return;
      }
      console.error(
        "An API operation failed. Provider credentials and request bodies are not logged.",
      );
      res.status(503).json({
        error: "The service is temporarily unavailable. Please retry.",
      });
    },
  );
  return app;
}
