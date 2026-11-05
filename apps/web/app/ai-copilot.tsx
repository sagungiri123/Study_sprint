"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  X,
  Send,
  RotateCcw,
  Bot,
  User,
  CalendarCheck2,
  FileText,
  AlertCircle,
  Check,
  ChevronRight,
  Zap,
  Loader2,
  BookOpen,
} from "lucide-react";
import type { WorkspaceState, Block, SubjectId } from "@studysprint/shared/planner";
import type { BoardPaper } from "@studysprint/shared/papers";

export type SuggestedBlock = {
  subject: string;
  title: string;
  minutes: number;
  kind: "Learn" | "Practise" | "Recall" | "Past paper";
  reason: string;
};

export type SuggestedPlanResult = {
  summary: string;
  rationale: string;
  blocks: SuggestedBlock[];
};

export type PaperAnalysisResult = {
  summary: string;
  difficulty: "Easy" | "Moderate" | "Challenging";
  highYieldTopics: string[];
  keyQuestions: Array<{ question: string; topic?: string; marks?: number }>;
  studyRecommendations: string[];
};

export type ChatItem = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  plan?: SuggestedPlanResult;
  analysis?: PaperAnalysisResult;
  applied?: boolean;
};

type Props = {
  workspace: WorkspaceState;
  activeView: string;
  todayDate: string;
  selectedPaper?: BoardPaper | null;
  onClearSelectedPaper?: () => void;
  onApplyPlan: (blocks: SuggestedBlock[], targetDate: string) => void;
  onApplyRoutine?: (dates: Record<string, string>, examTime?: string) => void;
};

export default function AiCopilot({
  workspace,
  activeView,
  todayDate,
  selectedPaper,
  onClearSelectedPaper,
  onApplyPlan,
  onApplyRoutine,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [status, setStatus] = useState<{
    configured: boolean;
    provider: string;
  } | null>(null);
  const [messages, setMessages] = useState<ChatItem[]>([
    {
      id: "welcome",
      role: "assistant",
      content:
        "Hello! I am your Study Sprint AI Copilot. I can optimize your daily study routine, analyze past papers with vision, and guide you on high-yield exam topics. How can I help you prepare today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [planLoading, setPlanLoading] = useState(false);
  const [analyzingPaper, setAnalyzingPaper] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  // Check AI configuration status
  useEffect(() => {
    fetch("/api/ai/status")
      .then((r) => r.json())
      .then((data) => setStatus(data))
      .catch(() => setStatus({ configured: false, provider: "error" }));
  }, []);

  // Keyboard shortcut Ctrl+/ to toggle Copilot
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "/") {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // When selectedPaper is set externally, open the drawer and prompt analysis
  useEffect(() => {
    if (selectedPaper) {
      setIsOpen(true);
      handleAnalyzePaper(selectedPaper);
    }
  }, [selectedPaper]);

  // Auto-scroll messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, streaming, isOpen]);

  // Focus input when opening
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 150);
    }
  }, [isOpen]);

  const handleSendMessage = async (textToSend?: string) => {
    const content = (textToSend || input).trim();
    if (!content || streaming) return;

    const userMessage: ChatItem = {
      id: "u-" + Date.now(),
      role: "user",
      content,
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setStreaming(true);

    const assistantId = "a-" + Date.now();
    const assistantMessage: ChatItem = {
      id: assistantId,
      role: "assistant",
      content: "",
    };

    setMessages([...nextMessages, assistantMessage]);

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: nextMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          context: { activeTab: activeView },
        }),
      });

      if (!response.ok) {
        let errMessage = `Error ${response.status}: Failed to reach AI service.`;
        try {
          const errData = await response.json();
          if (errData.error) errMessage = errData.error;
        } catch {}
        throw new Error(errMessage);
      }

      if (!response.body) {
        throw new Error("No response body received from server.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let accumulatedText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data:")) continue;

          const dataStr = trimmed.slice(5).trim();
          if (dataStr === "[DONE]") break;

          try {
            const parsed = JSON.parse(dataStr);
            if (parsed.text) {
              accumulatedText += parsed.text;
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantId
                    ? { ...msg, content: accumulatedText }
                    : msg,
                ),
              );
            } else if (parsed.error) {
              accumulatedText += `\n\n*(Error: ${parsed.error})*`;
              setMessages((prev) =>
                prev.map((msg) =>
                  msg.id === assistantId
                    ? { ...msg, content: accumulatedText }
                    : msg,
                ),
              );
            }
          } catch {}
        }
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((msg) =>
          msg.id === assistantId
            ? {
                ...msg,
                content:
                  msg.content ||
                  `Sorry, I encountered an error: ${(err as Error).message}`,
              }
            : msg,
        ),
      );
    } finally {
      setStreaming(false);
    }
  };

  const handleGeneratePlan = async (minutes = 240) => {
    if (planLoading) return;
    setPlanLoading(true);

    const promptUserMsg: ChatItem = {
      id: "u-" + Date.now(),
      role: "user",
      content: `Please generate an optimal study routine for today (${minutes} minutes) based on my upcoming exams.`,
    };
    setMessages((prev) => [...prev, promptUserMsg]);

    try {
      const res = await fetch("/api/ai/suggest-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          availableMinutes: minutes,
          targetDate: todayDate,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Failed to generate schedule.");
      }

      const { plan } = (await res.json()) as { plan: SuggestedPlanResult };

      const assistantMsg: ChatItem = {
        id: "a-plan-" + Date.now(),
        role: "assistant",
        content: `Here is your customized **${minutes}-minute study schedule** for today:\n\n**${plan.summary}**\n*${plan.rationale}*`,
        plan,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (error) {
      setMessages((prev) => [
        ...prev,
        {
          id: "a-err-" + Date.now(),
          role: "assistant",
          content: `Unable to generate routine: ${(error as Error).message}`,
        },
      ]);
    } finally {
      setPlanLoading(false);
    }
  };

  const handleAnalyzePaper = async (paper: BoardPaper) => {
    if (analyzingPaper) return;
    setAnalyzingPaper(true);

    const userMsg: ChatItem = {
      id: "u-" + Date.now(),
      role: "user",
      content: `Analyze past paper: "${paper.title}" (${paper.subjectName || paper.courseCode}, ${paper.examYear || ""}).`,
    };
    setMessages((prev) => [...prev, userMsg]);

    try {
      const res = await fetch(`/api/ai/papers/${paper.id}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Failed to analyze paper.");
      }

      const { analysis } = (await res.json()) as {
        analysis: PaperAnalysisResult;
      };

      const assistantMsg: ChatItem = {
        id: "a-paper-" + Date.now(),
        role: "assistant",
        content: `### 📄 Multimodal Analysis: ${paper.title}\n\n**Difficulty:** \`${analysis.difficulty}\`\n\n${analysis.summary}`,
        analysis,
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: "a-err-" + Date.now(),
          role: "assistant",
          content: `Paper analysis failed: ${(err as Error).message}`,
        },
      ]);
    } finally {
      setAnalyzingPaper(false);
      onClearSelectedPaper?.();
    }
  };

  const applyPlanToToday = (msgId: string, plan: SuggestedPlanResult) => {
    onApplyPlan(plan.blocks, todayDate);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m)),
    );
  };

  const quickChips = [
    {
      label: "🪄 Plan my 4 hours",
      action: () => handleGeneratePlan(240),
    },
    {
      label: "🎯 What's most urgent?",
      action: () =>
        handleSendMessage(
          "Looking at my countdown dates and topic progress, which subject and units are the most urgent right now?",
        ),
    },
    {
      label: "⚡ 2-Hour Quick Sprint",
      action: () => handleGeneratePlan(120),
    },
    {
      label: "💡 High-Yield Exam Tips",
      action: () =>
        handleSendMessage(
          "What are the top recurring 10-mark questions and high-yield concepts for TU BCA exams?",
        ),
    },
  ];

  return (
    <>
      {/* Floating Trigger Button */}
      <button
        className="ai-copilot-trigger"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Open Study Sprint AI Copilot"
        title="Study Sprint AI Copilot (Ctrl + /)"
      >
        <span className="ai-trigger-icon">
          <Sparkles size={18} />
        </span>
        <span className="ai-trigger-label">Ask Study Sprint AI</span>
        {status?.configured && <span className="ai-status-pulse" />}
      </button>

      {/* Slide-over Drawer Backdrop */}
      {isOpen && (
        <div
          className="ai-copilot-backdrop"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Slide-over Copilot Drawer */}
      <aside
        className={`ai-copilot-drawer ${isOpen ? "open" : ""}`}
        aria-label="Study Sprint AI Copilot"
      >
        {/* Drawer Header */}
        <header className="ai-copilot-header">
          <div className="ai-header-info">
            <div className="ai-title-row">
              <span className="ai-bot-avatar">
                <Sparkles size={16} />
              </span>
              <h3>Study Sprint Copilot</h3>
              <span
                className={`ai-provider-badge ${
                  status?.configured ? "ready" : "unconfigured"
                }`}
              >
                {status?.provider === "groq"
                  ? "Groq Qwen 27B"
                  : status?.provider === "ollama"
                    ? "Ollama Local"
                    : "Open-Source"}
              </span>
            </div>
            <p className="ai-header-subtitle">
              Intelligent TU BCA study strategist & paper analyst
            </p>
          </div>
          <div className="ai-header-actions">
            <button
              className="icon-button"
              title="Clear conversation"
              onClick={() =>
                setMessages([
                  {
                    id: "welcome",
                    role: "assistant",
                    content: "Conversation refreshed. How can I help you?",
                  },
                ])
              }
            >
              <RotateCcw size={15} />
            </button>
            <button
              className="icon-button"
              title="Close Copilot (Esc)"
              onClick={() => setIsOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Unconfigured Alert Banner */}
        {status && !status.configured && (
          <div className="ai-unconfigured-banner">
            <AlertCircle size={16} />
            <div>
              <strong>AI key needed:</strong> Add your free{" "}
              <code>GROQ_API_KEY</code> to <code>apps/api/.env</code> or set{" "}
              <code>AI_PROVIDER=ollama</code> for local inference.
            </div>
          </div>
        )}

        {/* Quick Context Action Chips */}
        <div className="ai-quick-chips">
          {quickChips.map((chip, idx) => (
            <button
              key={idx}
              className="ai-chip"
              disabled={streaming || planLoading || analyzingPaper}
              onClick={chip.action}
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* Chat Messages Stream */}
        <div className="ai-messages-list">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`ai-message-bubble ${
                msg.role === "user" ? "user" : "assistant"
              }`}
            >
              <div className="ai-message-avatar">
                {msg.role === "user" ? <User size={14} /> : <Bot size={14} />}
              </div>
              <div className="ai-message-body">
                <div className="ai-message-text">
                  {msg.content.split("\n").map((line, lidx) => (
                    <p key={lidx}>{line || "\u00A0"}</p>
                  ))}
                </div>

                {/* Structured Day Plan Action Card */}
                {msg.plan && (
                  <div className="ai-action-card plan-card">
                    <div className="ai-card-header">
                      <CalendarCheck2 size={16} />
                      <h4>Recommended Study Blocks</h4>
                    </div>
                    <ul className="ai-plan-blocks-list">
                      {msg.plan.blocks.map((blk, bidx) => (
                        <li key={bidx} className="ai-plan-block-item">
                          <span className="block-kind-tag">{blk.kind}</span>
                          <div className="block-details">
                            <strong>{blk.title}</strong>
                            <small>
                              {blk.subject.toUpperCase()} • {blk.minutes} mins •{" "}
                              {blk.reason}
                            </small>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div className="ai-card-actions">
                      {msg.applied ? (
                        <span className="applied-pill">
                          <Check size={14} /> Applied to Today's Routine
                        </span>
                      ) : (
                        <button
                          className="button primary small"
                          onClick={() => applyPlanToToday(msg.id, msg.plan!)}
                        >
                          <Zap size={14} />
                          Apply to Today ({todayDate})
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Structured Paper Analysis Action Card */}
                {msg.analysis && (
                  <div className="ai-action-card paper-card">
                    <div className="ai-card-header">
                      <FileText size={16} />
                      <h4>High-Yield Units & Focus</h4>
                    </div>
                    {msg.analysis.highYieldTopics.length > 0 && (
                      <div className="ai-topics-chips">
                        {msg.analysis.highYieldTopics.map((top, tidx) => (
                          <span key={tidx} className="ai-topic-pill">
                            {top}
                          </span>
                        ))}
                      </div>
                    )}
                    {msg.analysis.keyQuestions.length > 0 && (
                      <div className="ai-questions-section">
                        <strong>Key Exam Questions:</strong>
                        <ul>
                          {msg.analysis.keyQuestions.map((q, qidx) => (
                            <li key={qidx}>
                              <span>
                                {q.marks ? `[${q.marks}M] ` : ""}
                                {q.question}
                              </span>
                              {q.topic && <small> ({q.topic})</small>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {msg.analysis.studyRecommendations.length > 0 && (
                      <div className="ai-recommendations">
                        <strong>Preparation Tips:</strong>
                        <ul>
                          {msg.analysis.studyRecommendations.map((r, ridx) => (
                            <li key={ridx}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Loading indicator */}
          {(streaming || planLoading || analyzingPaper) && (
            <div className="ai-streaming-indicator">
              <Loader2 size={16} className="ai-spinner" />
              <span>
                {planLoading
                  ? "Designing optimal study blocks..."
                  : analyzingPaper
                    ? "Evaluating past paper marks & units..."
                    : "Study Sprint Copilot is thinking..."}
              </span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Bar */}
        <form
          className="ai-copilot-input-form"
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
        >
          <input
            ref={inputRef}
            type="text"
            className="ai-chat-input"
            placeholder="Ask about revision, syllabus, or past papers..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={streaming || planLoading}
          />
          <button
            type="submit"
            className="ai-send-button"
            disabled={!input.trim() || streaming || planLoading}
            aria-label="Send message"
          >
            <Send size={16} />
          </button>
        </form>
      </aside>
    </>
  );
}

