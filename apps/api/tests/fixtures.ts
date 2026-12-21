import session from "express-session";
import { Types } from "mongoose";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { loadConfig } from "../src/config.js";
import type { Models } from "../src/models.js";
import type {
  GoogleProvider,
  PaperStorage,
  CloudAsset,
  AiService,
  AiMessage,
  PlannerContext,
  PaperAnalysisResult,
  ExtractedSyllabusResult,
  SuggestedPlanResult,
} from "../src/types.js";
export const testConfig = () =>
  loadConfig({
    NODE_ENV: "test",
    PORT: "4000",
    WEB_ORIGIN: "http://localhost:3000",
    MONGODB_URI: "mongodb://127.0.0.1:27017",
    MONGODB_DB: "study_sprint_test",
    SESSION_SECRET: "test-only-session-secret-for-isolated-automated-tests",
    TRUST_PROXY_HOPS: "0",
    GOOGLE_CLIENT_ID: "test.apps.googleusercontent.com",
    GOOGLE_CLIENT_SECRET: "test-only-google-secret",
    GOOGLE_REDIRECT_URI: "http://localhost:3000/api/auth/google/callback",
    ALLOWED_GOOGLE_EMAILS: "owner@example.test,peer@example.test",
    CLOUDINARY_CLOUD_NAME: "test-cloud",
    CLOUDINARY_API_KEY: "test-key",
    CLOUDINARY_API_SECRET: "test-only-cloudinary-secret",
    AI_PROVIDER: "groq",
    GROQ_API_KEY: "gsk_test_mock_key",
    OLLAMA_BASE_URL: "http://localhost:11434/v1",
  });
export const fakeGoogle = (
  origin = "http://localhost:3000",
): GoogleProvider => ({
  authorizationUrl: (flow) =>
    `${origin}/api/auth/google/callback?code=owner&state=${flow.state}`,
  async verify(code) {
    if (code === "broken") throw Error("Test provider rejection");
    return {
      sub: "google-" + code,
      email: code + "@example.test",
      emailVerified: code !== "unverified",
      name: code === "owner" ? "Sagun Test" : code + " Test",
    };
  },
});
export class MemoryStorage implements PaperStorage {
  files = new Map<string, Buffer>();
  removed: string[] = [];
  async save(
    bytes: Buffer,
    extension: string,
    userId: string,
    paperId: string,
  ): Promise<CloudAsset> {
    const publicId = `private-test/${userId}/${paperId}-${randomUUID()}.${extension}`;
    this.files.set(publicId, Buffer.from(bytes));
    return {
      assetId: randomUUID(),
      publicId,
      resourceType: "raw",
      deliveryType: "authenticated",
    };
  }
  async open(asset: CloudAsset) {
    const bytes = this.files.get(asset.publicId);
    if (!bytes) throw Error("No fixture");
    return { stream: Readable.from(bytes), size: bytes.length };
  }
  async remove(asset: CloudAsset) {
    this.removed.push(asset.publicId);
    this.files.delete(asset.publicId);
  }
}
const clone = <T>(value: T): T => structuredClone(value);
function matches(row: any, filter: any): boolean {
  return Object.entries(filter).every(([key, value]) => {
    if (key === "$or") return (value as any[]).some((x) => matches(row, x));
    if (value instanceof RegExp) return value.test(String(row[key] ?? ""));
    if (value && typeof value === "object" && "$ne" in value)
      return row[key] !== value.$ne;
    return String(row[key] ?? "") === String(value ?? "");
  });
}
class Query {
  private sortValue: any;
  private offset = 0;
  private take = Infinity;
  constructor(
    private value: any,
    private many = false,
  ) {}
  sort(value: any) {
    this.sortValue = value;
    return this;
  }
  skip(n: number) {
    this.offset = n;
    return this;
  }
  limit(n: number) {
    this.take = n;
    return this;
  }
  lean() {
    return this;
  }
  then(resolve: any, reject: any) {
    let value = clone(this.value);
    if (this.many) {
      if (this.sortValue)
        value.sort((a: any, b: any) => {
          for (const [key, direction] of Object.entries(this.sortValue)) {
            const left = a[key] instanceof Date ? a[key].getTime() : a[key],
              right = b[key] instanceof Date ? b[key].getTime() : b[key];
            if (left !== right)
              return (left > right ? 1 : -1) * Number(direction);
          }
          return 0;
        });
      value = value.slice(this.offset, this.offset + this.take);
    }
    return Promise.resolve(value).then(resolve, reject);
  }
}
export function memoryModels() {
  // Test-only query doubles. Production always uses the real Mongoose models.
  const users = new Map<string, any>(),
    planners = new Map<string, any>(),
    papers = new Map<string, any>();
  const duplicate = () =>
    Object.assign(Error("Duplicate test record"), { code: 11000 });
  const User = {
    findOneAndUpdate(filter: any, update: any) {
      let user = [...users.values()].find((x) => matches(x, filter));
      if (!user) {
        user = { _id: new Types.ObjectId().toString(), ...filter };
        users.set(user._id, user);
      }
      Object.assign(user, clone(update.$set));
      return Promise.resolve(clone(user));
    },
    findOne(filter: any) {
      return new Query(
        [...users.values()].find((x) => matches(x, filter)) || null,
      );
    },
    findById(id: any) {
      return new Query(users.get(String(id)) || null);
    },
  };
  const Planner = {
    findOne(filter: any) {
      return new Query(
        [...planners.values()].find((x) => matches(x, filter)) || null,
      );
    },
    async create(doc: any) {
      if (planners.has(String(doc.userId))) throw duplicate();
      const row = { _id: new Types.ObjectId().toString(), ...clone(doc) };
      planners.set(String(doc.userId), row);
      return clone(row);
    },
    findOneAndUpdate(filter: any, update: any) {
      const row = planners.get(String(filter.userId));
      if (!row || !matches(row, filter)) return Promise.resolve(null);
      Object.assign(row, clone(update.$set));
      row.revision += update.$inc.revision;
      return Promise.resolve(clone(row));
    },
  };
  const Paper = {
    findOne(filter: any) {
      return new Query(
        [...papers.values()].find((x) => matches(x, filter)) || null,
      );
    },
    find(filter: any) {
      return new Query(
        [...papers.values()].filter((x) => matches(x, filter)),
        true,
      );
    },
    async create(doc: any) {
      if (papers.has(doc._id)) throw duplicate();
      papers.set(doc._id, clone(doc));
      return clone(doc);
    },
    findOneAndUpdate(filter: any, update: any) {
      const row = [...papers.values()].find((x) => matches(x, filter));
      if (!row) return Promise.resolve(null);
      Object.assign(row, clone(update.$set));
      return Promise.resolve(clone(row));
    },
  };
  return {
    models: { User, Planner, Paper } as unknown as Models,
    store: new session.MemoryStore(),
    users,
    planners,
    papers,
  };
}
export const fixturePdf = Buffer.from(
  "%PDF-1.4\nTest fixture, not a real board paper\n%%EOF",
);
export class FakeAi implements AiService {
  messagesReceived: AiMessage[][] = [];
  analyzedPapers: string[] = [];
  lastContext: PlannerContext | null = null;
  configured = true;
  providerName: "groq" | "ollama" | "disabled" = "groq";

  isConfigured() {
    return this.configured;
  }

  async streamChat(
    messages: AiMessage[],
    onChunk: (text: string) => void,
  ): Promise<void> {
    this.messagesReceived.push(messages);
    onChunk("Hello! ");
    onChunk("Here is your study advice.");
  }

  async complete(messages: AiMessage[]): Promise<string> {
    this.messagesReceived.push(messages);
    return "Complete mock response";
  }

  buildSystemPrompt(context: PlannerContext): string {
    this.lastContext = context;
    const subjects = (context.subjects || [])
      .map(
        (s) =>
          `${s.name} (${s.code}): ${(s.units || [])
            .map((u) => `${u.title} [${u.topics.map((t) => t.title).join(", ")}]`)
            .join("; ")}`,
      )
      .join(" | ");
    const papers = (context.recentPapers || [])
      .map(
        (p) =>
          `${p.title} [${p.paperType}] summary=${p.aiAnalysis?.summary || ""} text=${p.extractedText || ""}`,
      )
      .join(" | ");
    return `System prompt for semester ${context.activeSemester || "unknown"} | subjects=${subjects} | papers=${papers}`;
  }

  async analyzePaper(
    _paperBuffer: Buffer,
    _contentType: string,
    metadata: {
      title: string;
      subjectName?: string;
      courseCode?: string;
      examYear?: string;
      paperType?: string;
      extractedText?: string;
    },
  ): Promise<PaperAnalysisResult> {
    this.analyzedPapers.push(metadata.title);
    return {
      summary: `Analyzed ${metadata.title}`,
      difficulty: "Moderate",
      highYieldTopics: ["Process Synchronization", "Deadlocks"],
      keyQuestions: [
        {
          question: "Explain Banker's Algorithm with example",
          topic: "Deadlocks",
          marks: 10,
        },
      ],
      studyRecommendations: ["Practice resource allocation graphs"],
    };
  }

  async extractSyllabus(
    _paperBuffer: Buffer,
    _contentType: string,
    metadata: {
      title: string;
      subjectName?: string;
      courseCode?: string;
      extractedText?: string;
    },
  ): Promise<ExtractedSyllabusResult> {
    return {
      subjectName: metadata.subjectName || metadata.title,
      courseCode: metadata.courseCode || "CACS251",
      summary: `Extracted units for ${metadata.title}`,
      units: [
        {
          title: "Unit 1: Process Management",
          topics: [
            { title: "CPU Scheduling", high: true },
            { title: "Threads", high: false },
          ],
        },
      ],
    };
  }

  async suggestPlan(
    _context: PlannerContext,
    availableMinutes: number,
  ): Promise<SuggestedPlanResult> {
    return {
      summary: "Planned study session",
      rationale: "Optimized for upcoming exam",
      blocks: [
        {
          subject: "os",
          title: "Deadlocks Review",
          minutes: Math.min(availableMinutes, 60),
          kind: "Learn",
          reason: "Urgent exam in 3 days",
        },
      ],
    };
  }
}
