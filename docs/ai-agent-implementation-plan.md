# AI Agent Integration: Architecture & Implementation Plan

This document outlines the technical design and phased roadmap for embedding an **open-source AI Copilot** into **Study Sprint**. The agent processes multimodal question papers (PDFs, scanned images), automates daily planning, answers student questions, and executes in-app tasks via function/tool calling.

---

## 1. Core Capabilities & Use Cases

```
                                 ┌─────────────────────────┐
                                 │   Study Sprint User     │
                                 └────────────┬────────────┘
                                              │ Chat / Voice / Prompts
                                              ▼
                                 ┌─────────────────────────┐
                                 │   AI Copilot Frontend   │
                                 │  (Slide-over Chat & UI) │
                                 └────────────┬────────────┘
                                              │ API Stream (/api/ai/chat)
                                              ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│ Express AI Service Layer                                                        │
│                                                                                 │
│   ┌─────────────────────┐    ┌──────────────────────────────────────────────┐   │
│   │   Context Builder   │    │ Open-Source AI Provider Adapter              │   │
│   │ (State, Dates, Subs)│───▶│ • Groq Cloud (Free Llama 3.2 Vision / 3.3)    │   │
│   └─────────────────────┘    │ • Ollama (Local Llama 3.2 Vision / Qwen 2.5) │   │
│                                      ▲             │                            │
│                                      │ File Bytes  │ Tool Calling               │
│                               ┌──────┴──────┐      ▼                            │
│                               │ Cloudinary  │ ┌─────────────────────────────┐   │
│                               │ Past Papers │ │ In-App Action Execution     │   │
│                               └─────────────┘ │ (Auto-Plan, Add Subs/Topics)│   │
│                                               └─────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────────┘
```

### A. Multimodal Past Paper & Document Intelligence
- **Paper Summaries & Pattern Detection:** Summarize any uploaded question paper (PDF, JPG, PNG) into core units, difficulty levels, and recurring themes.
- **Repeated Question Extraction:** Identify questions asked multiple times across exam years (e.g., 2078 BS vs 2080 BS).
- **Auto-Syllabus Extraction:** Upload a syllabus scan or textbook index and let the AI generate structured units and topics directly into the active semester plan.

### B. Daily Plan & Routine Automation
- **Smart Day Scheduling:** Based on remaining days until exams, gap days between papers, and low-readiness topics, generate optimal daily study blocks.
- **Adaptive Adjustments:** When a student misses a day or marks a mock score below 40/60, re-balance study block allocation toward weaker subjects.

### C. Conversational App Guidance & Action Execution (Function Calling)
- **Interactive Guide:** Answers queries like *"How do I track mock exams?"* or *"What should I focus on 3 days before OS?"*.
- **Agentic Actions (Tool Calling):**
  - `create_study_blocks(date, minutes, subjects)`
  - `add_subject_with_topics(semester, name, code, topics)`
  - `mark_topic_readiness(topicId, status)`
  - `summarize_paper(paperId)`

---

## 2. Model Selection: 100% Free & Open-Source

We use a pluggable **AI Provider Adapter** supporting two completely free open-source setups:

### Primary (Recommended): Free Cloud Open-Source via Groq
- **Cost:** **$0 (100% Free)**, no credit card required.
- **Vision Model:** `llama-3.2-11b-vision` (Open-source Meta model for reading exam scans, PDFs, and diagrams).
- **Reasoning & Tool Model:** `llama-3.3-70b-versatile` (Top-tier open-source model for study planning and function calling).
- **Speed:** 250–350 tokens per second (instant responses).
- **SDK:** Standard OpenAI-compatible API client (`groq-sdk` or `openai`).

### Secondary: 100% Local Self-Hosted via Ollama
- **Cost:** **$0 Forever**, runs offline on your own machine.
- **Vision Model:** `llama3.2-vision`
- **Reasoning Model:** `qwen2.5-coder` or `llama3.1`
- **Setup:** Connects to `http://localhost:11434/v1` via standard OpenAI client protocol.
- **Hardware:** Requires 8–16 GB RAM locally.

### Configuration Switch in `apps/api/.env`
```env
# AI Provider: "groq" (free cloud) or "ollama" (local)
AI_PROVIDER=groq
GROQ_API_KEY=gsk_...
OLLAMA_BASE_URL=http://localhost:11434/v1
```

---

## 3. Data Flow & API Specifications

### New Endpoints in Express (`apps/api/src/app.ts`)

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/ai/chat` | `POST` | Server-Sent Events (SSE) streaming chat with active planner context & tool calling |
| `/api/ai/papers/:id/analyze` | `POST` | Multimodal analysis of a specific stored past paper using Llama 3.2 Vision |
| `/api/ai/suggest-plan` | `POST` | Structured day-plan generator based on syllabus readiness & exam dates |

### Context Injection Schema
When a user chats with the AI, the server injects:
1. **Active Session Meta:** Semester number, session name, exam time.
2. **Subjects & Topics:** Subject codes, dates, topics readiness counts (`0 = unread`, `1 = revising`, `2 = ready`).
3. **Countdown & Gaps:** Days until each paper.
4. **Recent Past Papers:** List of uploaded papers for that semester.

---

## 4. UI/UX Design

1. **Floating Copilot Drawer / Sidebar:**
   - A floating pill button (`<Sparkles /> Ask Study Sprint AI`) anchored in the bottom right corner.
   - Slides open a chat interface that persists across tab changes (Today, Syllabus, Routine, Semesters, Papers).
2. **Contextual Action Chips:**
   - Inside Past Papers: *"Summarize this paper"* and *"Find repeated questions"*.
   - Inside Today's Plan: *"Schedule my 4 hours based on upcoming exams"*.
   - Inside Syllabus: *"Extract high-yield topics"*.
3. **Approval Before Mutation:**
   - When the AI generates a plan or new topics, it presents a preview diff card (`Apply to Planner` / `Discard`) rather than silently mutating data without confirmation.

---

## 5. Phased Implementation Roadmap

### Phase 1: Open-Source AI Service Foundation (Backend)
- [x] Add `AI_PROVIDER`, `GROQ_API_KEY`, and `OLLAMA_BASE_URL` to `apps/api/src/config.ts` and `.env`.
- [x] Implement provider adapter in `apps/api/src/ai.ts` using the OpenAI client compatible with both Groq and Ollama.
- [x] Create SSE streaming endpoint `/api/ai/chat` with user authentication.

### Phase 2: Multimodal Past Paper & Document Analysis
- [x] Implement image/PDF base64 encoder streaming Cloudinary asset buffers into `llama-3.2-11b-vision`.
- [x] Add `/api/ai/papers/:id/analyze` endpoint.
- [x] Support paper summarization, topic extraction, and high-yield question identification.

### Phase 3: Copilot UI & Frontend Streaming
- [x] Build `<AiCopilot />` floating component in `apps/web/app/ai-copilot.tsx`.
- [x] Connect chat stream using Fetch + ReadableStream reader.
- [x] Add quick-prompt buttons on the Past Papers and Today's Plan tabs.

### Phase 4: Agentic Tool Calling (Autonomous Actions)
- [x] Define function schemas and generators (`suggestPlan`, `analyzePaper`, `applyDayPlan`).
- [x] Implement frontend confirmation cards allowing users to review and apply changes with one click.
