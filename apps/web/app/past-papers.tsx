"use client";
import React, { useState, useEffect, useRef } from "react";
import {
  Upload,
  FileText,
  ImageIcon,
  Search,
  Download,
  ArrowUpRight,
  Trash2,
  Undo2,
  Pencil,
  RefreshCw,
  X,
  Check,
  AlertCircle,
  FolderOpen,
  Plus,
  LoaderCircle,
  LockKeyhole,
  Sparkles,
} from "lucide-react";
import Dialog from "./dialog";
import {
  MAX_PAPER_BYTES,
  MAX_PAPER_BATCH,
  PAPER_ACCEPT,
  fileSize,
  uploadId,
  type BoardPaper,
  type PaperMetadata,
} from "../lib/papers";
import { type WorkspaceState } from "../lib/planner";

type Props = {
  workspace: WorkspaceState;
  initialSubject: string;
  onBusy: (busy: boolean) => void;
  onAnalyzePaper?: (paper: BoardPaper) => void;
};
const semesters = Array.from({ length: 8 }, (_, i) => i + 1);
const fileUrl = (id: string, download = false) =>
  `/api/papers/${id}/file${download ? "?download=1" : ""}`;
export default function PastPapers({
  workspace,
  initialSubject,
  onBusy,
  onAnalyzePaper,
}: Props) {
  const initial = workspace.sessions.find(
    (x) => x.id === workspace.activeSessionId,
  )!.semester;
  const [semester, setSemester] = useState(initial),
    [search, setSearch] = useState(initialSubject),
    [query, setQuery] = useState(initialSubject),
    [trash, setTrash] = useState(false),
    [papers, setPapers] = useState<BoardPaper[]>([]),
    [hasMore, setHasMore] = useState(false),
    [page, setPage] = useState(0),
    [loading, setLoading] = useState(true),
    [more, setMore] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [refresh, setRefresh] = useState(0),
    [upload, setUpload] = useState(false),
    [editing, setEditing] = useState<BoardPaper | null>(null),
    [working, setWorking] = useState(""),
    [uploading, setUploading] = useState(false);
  const generation = useRef(0);
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);
  useEffect(() => {
    const controller = new AbortController();
    const gen = ++generation.current;
    setLoading(true);
    setError("");
    setPapers([]);
    setHasMore(false);
    setPage(0);
    fetch(
      `/api/papers?${new URLSearchParams({ semester: String(semester), q: query, trash: trash ? "1" : "0", page: "0" })}`,
      { cache: "no-store", signal: controller.signal },
    )
      .then(async (r) => {
        const data = (await r.json()) as {
          papers: BoardPaper[];
          hasMore: boolean;
          error?: string;
        };
        if (!r.ok)
          throw Error(data.error || "Past papers could not be loaded.");
        if (gen === generation.current) {
          setPapers(data.papers);
          setHasMore(data.hasMore);
        }
      })
      .catch((e) => {
        if (!controller.signal.aborted && gen === generation.current)
          setError(e.message);
      })
      .finally(() => {
        if (gen === generation.current && !controller.signal.aborted)
          setLoading(false);
      });
    return () => controller.abort();
  }, [semester, query, trash, refresh]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  useEffect(() => () => onBusy(false), [onBusy]);
  async function loadMore() {
    const gen = generation.current;
    setMore(true);
    try {
      const r = await fetch(
        `/api/papers?${new URLSearchParams({ semester: String(semester), q: query, trash: trash ? "1" : "0", page: String(page + 1) })}`,
        { cache: "no-store" },
      );
      const d = (await r.json()) as {
        papers: BoardPaper[];
        hasMore: boolean;
        error?: string;
      };
      if (!r.ok) throw Error(d.error || "More papers could not be loaded.");
      if (gen === generation.current) {
        setPapers((p) => {
          const ids = new Set(p.map((x) => x.id));
          return [...p, ...d.papers.filter((x) => !ids.has(x.id))];
        });
        setHasMore(d.hasMore);
        setPage((p) => p + 1);
      }
    } catch (e) {
      if (gen === generation.current) setError((e as Error).message);
    } finally {
      setMore(false);
    }
  }
  async function change(
    paper: BoardPaper,
    action: "trash" | "restore" | "edit",
    metadata?: PaperMetadata,
  ) {
    setWorking(paper.id);
    setError("");
    try {
      const r = await fetch(`/api/papers/${paper.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...(metadata ? { metadata } : {}) }),
      });
      const d = (await r.json()) as { error?: string };
      if (!r.ok) throw Error(d.error || "This paper could not be updated.");
      setRefresh((x) => x + 1);
      setNotice(
        action === "trash"
          ? "Moved to Trash. You can restore it anytime."
          : action === "restore"
            ? "Paper restored."
            : "Paper details updated.",
      );
      setEditing(null);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setWorking("");
    }
  }
  function busy(value: boolean) {
    setUploading(value);
    onBusy(value);
  }
  return (
    <section className="past-papers">
      <div className="page-heading">
        <div>
          <div className="eyebrow">YOUR OWN QUESTION BANK</div>
          <h1>
            Past papers. Future confidence<span>.</span>
          </h1>
          <p>Keep board questions from every semester in one private place.</p>
        </div>
        <button className="button primary" onClick={() => setUpload(true)}>
          <Upload size={17} />
          Upload papers
        </button>
      </div>
      <div className="papers-intro">
        <span className="paper-intro-icon">
          <FolderOpen size={27} />
        </span>
        <div>
          <strong>A question bank that grows with you.</strong>
          <p>
            Upload PDFs or scanned JPG, PNG and WebP images. Choose a semester,
            add subject and year details, then return whenever you practise.
          </p>
        </div>
        <span className="private-pill">
          <LockKeyhole size={13} />
          Only you
        </span>
      </div>
      <section className="panel papers-panel">
        <div className="paper-toolbar">
          <label className="paper-semester">
            Semester
            <select
              aria-label="Past papers semester"
              value={semester}
              disabled={uploading}
              onChange={(e) => {
                setSemester(Number(e.target.value));
                setSearch("");
              }}
            >
              {semesters.map((n) => (
                <option key={n} value={n}>
                  Semester {n}
                </option>
              ))}
            </select>
          </label>
          <label className="search paper-search">
            <Search size={17} />
            <input
              aria-label="Search past papers"
              placeholder="Search subject, year or title…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              maxLength={100}
            />
            {search && (
              <button
                className="icon-button"
                aria-label="Clear paper search"
                onClick={() => setSearch("")}
              >
                <X size={15} />
              </button>
            )}
          </label>
          <button
            className={`button ${trash ? "primary" : "outline"} trash-toggle`}
            aria-pressed={trash}
            onClick={() => setTrash((t) => !t)}
          >
            <Trash2 size={15} />
            {trash ? "Back to papers" : "Trash"}
          </button>
        </div>
        <div className="paper-list-heading">
          <h2>{trash ? "Trash" : `Semester ${semester} papers`}</h2>
          <span>
            {loading
              ? "Loading…"
              : `${papers.length}${hasMore ? "+" : ""} ${papers.length === 1 ? "file" : "files"}`}
          </span>
        </div>
        {trash && (
          <p className="paper-trash-note">
            Files in Trash are hidden from your question bank. Restore them
            whenever you need them.
          </p>
        )}
        {error && (
          <div className="error-banner" role="alert">
            <AlertCircle size={17} />
            <span>{error}</span>
            <button onClick={() => setRefresh((x) => x + 1)}>Retry</button>
          </div>
        )}
        {notice && (
          <div className="paper-notice" role="status">
            <Check size={16} />
            {notice}
          </div>
        )}
        {loading ? (
          <div className="paper-loading" role="status">
            <LoaderCircle size={22} />
            Loading your papers…
          </div>
        ) : papers.length ? (
          <div className="paper-list">
            {papers.map((p) => (
              <article className="paper-row" key={p.id}>
                <div
                  className={`paper-file-icon ${p.contentType === "application/pdf" ? "pdf" : "image"}`}
                >
                  {p.contentType === "application/pdf" ? (
                    <FileText size={25} />
                  ) : (
                    <ImageIcon size={25} />
                  )}
                  <span>
                    {p.contentType === "application/pdf" ? "PDF" : "IMAGE"}
                  </span>
                </div>
                <div className="paper-details">
                  <h3>{p.title}</h3>
                  <div className="paper-labels">
                    <span>{p.subjectName || "Whole semester / general"}</span>
                    {p.courseCode && <span>{p.courseCode}</span>}
                    <span>{p.examYear || "Year not added"}</span>
                    <span>{p.paperType}</span>
                  </div>
                  <p>
                    {p.filename} <span>·</span> {fileSize(p.size)}
                  </p>
                </div>
                <div className="paper-actions">
                  {trash ? (
                    <button
                      disabled={working === p.id}
                      className="button outline"
                      aria-label={`Restore ${p.title}`}
                      onClick={() => change(p, "restore")}
                    >
                      <Undo2 size={15} />
                      Restore
                    </button>
                  ) : (
                    <>
                      <a
                        className="button outline paper-open"
                        href={fileUrl(p.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${p.title}`}
                      >
                        Open
                        <ArrowUpRight size={14} />
                      </a>
                      <button
                        type="button"
                        className="button outline paper-ai-btn"
                        onClick={() => onAnalyzePaper?.(p)}
                        aria-label={`Analyze ${p.title} with AI`}
                        title="AI Vision Analysis"
                      >
                        <Sparkles size={14} />
                        Analyze
                      </button>
                      <a
                        className="icon-button"
                        href={fileUrl(p.id, true)}
                        aria-label={`Download ${p.title}`}
                        title="Download paper"
                      >
                        <Download size={17} />
                      </a>
                      <button
                        disabled={working === p.id}
                        className="icon-button"
                        aria-label={`Edit ${p.title}`}
                        onClick={() => setEditing(p)}
                        title="Edit paper details"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        disabled={working === p.id}
                        className="icon-button paper-trash"
                        aria-label={`Move ${p.title} to trash`}
                        onClick={() => change(p, "trash")}
                        title="Move to Trash"
                      >
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          !error && (
            <div className="empty-plan paper-empty">
              <FolderOpen size={37} />
              <h3>
                {trash
                  ? "Trash is empty."
                  : query
                    ? "No matching papers."
                    : "Your question bank starts here."}
              </h3>
              <p>
                {trash
                  ? "Your active papers are in the main list."
                  : query
                    ? "Try a subject name, course code, year or a shorter search."
                    : `Add Semester ${semester} board questions as PDFs or scans. You can organise them now and practise later.`}
              </p>
              {!trash && !query && (
                <button
                  className="button primary"
                  onClick={() => setUpload(true)}
                >
                  <Plus size={16} />
                  Upload your first paper
                </button>
              )}
            </div>
          )
        )}
        {hasMore && !loading && (
          <button
            className="button outline paper-load-more"
            disabled={more}
            onClick={loadMore}
          >
            {more ? "Loading…" : "Load more papers"}
            <RefreshCw size={14} />
          </button>
        )}
      </section>
      <div className="quiet-tip">
        <span className="tip-icon">
          <BookIcon />
        </span>
        <p>
          <strong>Make each paper count.</strong>
          <br />
          Attempt it without notes, check your mistakes, then revisit the
          weakest topics in your syllabus tracker.
        </p>
      </div>
      {upload && (
        <UploadDialog
          workspace={workspace}
          semester={semester}
          initialSubject={semester === initial ? initialSubject : ""}
          onClose={() => setUpload(false)}
          onBusy={busy}
          onSaved={(count, sem) => {
            setSemester(sem);
            setSearch("");
            setTrash(false);
            setRefresh((x) => x + 1);
            setNotice(
              `${count} ${count === 1 ? "paper" : "papers"} saved to Semester ${sem}.`,
            );
          }}
        />
      )}
      {editing && (
        <EditPaperDialog
          paper={editing}
          workspace={workspace}
          busy={working === editing.id}
          onClose={() => setEditing(null)}
          onSave={(metadata) => change(editing, "edit", metadata)}
        />
      )}
    </section>
  );
}
function BookIcon() {
  return <FileText size={18} />;
}
function suggestions(workspace: WorkspaceState, semester: number) {
  const seen = new Set<string>();
  return workspace.sessions
    .filter((s) => s.semester === semester)
    .flatMap((s) => s.state.subjects)
    .filter((s) => {
      const key = s.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}
function MetadataFields({
  metadata,
  setMetadata,
  workspace,
}: {
  metadata: PaperMetadata;
  setMetadata: (m: PaperMetadata) => void;
  workspace: WorkspaceState;
}) {
  const subs = suggestions(workspace, metadata.semester);
  return (
    <>
      <div className="form-row">
        <label className="form-label">
          Semester
          <select
            aria-label="Paper semester"
            value={metadata.semester}
            onChange={(e) =>
              setMetadata({
                ...metadata,
                semester: Number(e.target.value),
                subjectName: "",
                courseCode: "",
              })
            }
          >
            {semesters.map((n) => (
              <option key={n} value={n}>
                Semester {n}
              </option>
            ))}
          </select>
        </label>
        <label className="form-label">
          Exam year (optional)
          <input
            aria-label="Paper exam year"
            maxLength={30}
            placeholder="e.g. 2082 BS or 2025 AD"
            value={metadata.examYear}
            onChange={(e) =>
              setMetadata({ ...metadata, examYear: e.target.value })
            }
          />
        </label>
      </div>
      <label className="form-label">
        Subject (optional)
        <input
          aria-label="Paper subject"
          list="paper-subjects"
          maxLength={100}
          placeholder="Choose or enter a subject name"
          value={metadata.subjectName}
          onChange={(e) => {
            const value = e.target.value,
              match = subs.find((s) => s.name === value);
            setMetadata({
              ...metadata,
              subjectName: value,
              courseCode: match?.code || metadata.courseCode,
            });
          }}
        />
        <datalist id="paper-subjects">
          {subs.map((s) => (
            <option key={s.id} value={s.name} />
          ))}
        </datalist>
      </label>
      <div className="form-row">
        <label className="form-label">
          Course code (optional)
          <input
            aria-label="Paper course code"
            maxLength={30}
            placeholder="From the question paper"
            value={metadata.courseCode}
            onChange={(e) =>
              setMetadata({ ...metadata, courseCode: e.target.value })
            }
          />
        </label>
        <label className="form-label">
          Paper type
          <select
            aria-label="Paper type"
            value={metadata.paperType}
            onChange={(e) =>
              setMetadata({
                ...metadata,
                paperType: e.target.value as PaperMetadata["paperType"],
              })
            }
          >
            {["Regular", "Partial", "Other"].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}

type QueueItem = {
  id: string;
  file: File;
  status: "ready" | "uploading" | "done" | "error";
  error?: string;
};
function UploadDialog({
  workspace,
  semester,
  initialSubject,
  onClose,
  onBusy,
  onSaved,
}: {
  workspace: WorkspaceState;
  semester: number;
  initialSubject: string;
  onClose: () => void;
  onBusy: (b: boolean) => void;
  onSaved: (count: number, semester: number) => void;
}) {
  const [metadata, setMetadata] = useState<PaperMetadata>({
      semester,
      title: "",
      subjectName: initialSubject,
      courseCode:
        suggestions(workspace, semester).find((s) => s.name === initialSubject)
          ?.code || "",
      examYear: "",
      paperType: "Regular",
    }),
    [items, setItems] = useState<QueueItem[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [dragging, setDragging] = useState(false);
  const controller = useRef<AbortController | null>(null),
    cancelled = useRef(false),
    input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function unload(e: BeforeUnloadEvent) {
      if (controller.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", unload);
    return () => {
      controller.current?.abort();
      window.removeEventListener("beforeunload", unload);
    };
  }, []);
  function choose(files: File[]) {
    if (busy) return;
    setError("");
    if (files.length > MAX_PAPER_BATCH) {
      setError("Choose up to 10 files at a time.");
      return;
    }
    const invalid = files.find(
      (f) =>
        !f.size ||
        f.size > MAX_PAPER_BYTES ||
        !/^.+\.(pdf|jpe?g|png|webp)$/i.test(f.name),
    );
    if (invalid) {
      setError(
        `${invalid.name}: choose a non-empty PDF, JPG, PNG or WebP file up to 20 MB.`,
      );
      return;
    }
    setItems(files.map((file) => ({ id: uploadId(), file, status: "ready" })));
  }
  async function submit() {
    const pending = items.filter((x) => x.status !== "done");
    if (!pending.length) {
      onClose();
      return;
    }
    setBusy(true);
    onBusy(true);
    setError("");
    cancelled.current = false;
    let saved = 0;
    for (const item of pending) {
      if (cancelled.current) break;
      const ctrl = new AbortController();
      controller.current = ctrl;
      setItems((xs) =>
        xs.map((x) =>
          x.id === item.id
            ? { ...x, status: "uploading", error: undefined }
            : x,
        ),
      );
      try {
        const title = metadata.title.trim()
          ? items.length > 1
            ? `${metadata.title.trim()} · ${item.file.name}`.slice(0, 160)
            : metadata.title.trim()
          : item.file.name.replace(/\.[^.]+$/, "").slice(0, 160);
        const form = new FormData();
        Object.entries({ ...metadata, title }).forEach(([key, value]) =>
          form.append(key, String(value)),
        );
        form.append("uploadId", item.id);
        form.append("file", item.file);
        const r = await fetch("/api/papers", {
          method: "POST",
          body: form,
          signal: ctrl.signal,
        });
        const result = (await r.json()) as { error?: string };
        if (!r.ok) throw Error(result.error || "Upload failed. Please retry.");
        saved++;
        setItems((xs) =>
          xs.map((x) => (x.id === item.id ? { ...x, status: "done" } : x)),
        );
      } catch (e) {
        setItems((xs) =>
          xs.map((x) =>
            x.id === item.id
              ? {
                  ...x,
                  status: "error",
                  error: ctrl.signal.aborted
                    ? "Upload interrupted. Retry to check or save this file."
                    : (e as Error).message,
                }
              : x,
          ),
        );
      } finally {
        controller.current = null;
      }
    }
    setBusy(false);
    onBusy(false);
    if (saved) onSaved(saved, metadata.semester);
  }
  const remaining = items.filter((x) => x.status !== "done").length;
  return (
    <Dialog title="Upload past board questions" onClose={onClose} busy={busy}>
      <p className="dialog-description">
        Add up to 10 PDFs or scanned images at a time, up to 20 MB each. The
        details below apply to every selected file.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (items.length) submit();
          else setError("Choose at least one file.");
        }}
      >
        <fieldset disabled={busy}>
          <MetadataFields
            metadata={metadata}
            setMetadata={setMetadata}
            workspace={workspace}
          />
          <label className="form-label">
            Title (optional)
            <input
              aria-label="Paper title"
              maxLength={160}
              placeholder="Uses each filename when left blank"
              value={metadata.title}
              onChange={(e) =>
                setMetadata({ ...metadata, title: e.target.value })
              }
            />
          </label>
          <div
            className={`paper-dropzone ${dragging ? "dragging" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              choose(Array.from(e.dataTransfer.files));
            }}
          >
            <Upload size={24} />
            <strong>Drop your papers here</strong>
            <span>or choose files from your device</span>
            <input
              ref={input}
              aria-label="Question paper files"
              type="file"
              multiple
              accept={PAPER_ACCEPT}
              onChange={(e) => {
                choose(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
          </div>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {items.length > 0 && (
          <div className="upload-queue" aria-live="polite">
            {items.map((item) => (
              <div className={`upload-item ${item.status}`} key={item.id}>
                <span>
                  {item.status === "done" ? (
                    <Check size={17} />
                  ) : item.status === "uploading" ? (
                    <LoaderCircle size={17} />
                  ) : item.status === "error" ? (
                    <AlertCircle size={17} />
                  ) : (
                    <FileText size={17} />
                  )}
                </span>
                <div>
                  <strong>{item.file.name}</strong>
                  <small>
                    {item.status === "done"
                      ? "Saved"
                      : item.status === "uploading"
                        ? "Uploading…"
                        : item.error || fileSize(item.file.size)}
                  </small>
                </div>
                {!busy && item.status !== "done" && (
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${item.file.name} from upload queue`}
                    onClick={() =>
                      setItems((xs) => xs.filter((x) => x.id !== item.id))
                    }
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        <div className="dialog-footer">
          {busy ? (
            <button
              type="button"
              className="text-button"
              onClick={() => {
                cancelled.current = true;
                controller.current?.abort();
              }}
            >
              Stop upload
            </button>
          ) : (
            <button type="button" className="button outline" onClick={onClose}>
              {remaining ? "Close" : "Done"}
            </button>
          )}
          <button
            type="submit"
            className="button primary"
            disabled={busy || !items.length}
          >
            {busy
              ? "Uploading…"
              : !items.length
                ? "Choose files to upload"
                : remaining
                  ? `Upload ${remaining} ${remaining === 1 ? "file" : "files"}`
                  : "All files saved"}
            {busy ? <LoaderCircle size={16} /> : <Check size={16} />}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function EditPaperDialog({
  paper,
  workspace,
  busy,
  onClose,
  onSave,
}: {
  paper: BoardPaper;
  workspace: WorkspaceState;
  busy: boolean;
  onClose: () => void;
  onSave: (metadata: PaperMetadata) => Promise<boolean>;
}) {
  const [metadata, setMetadata] = useState<PaperMetadata>({
      semester: paper.semester,
      title: paper.title,
      subjectName: paper.subjectName,
      courseCode: paper.courseCode,
      examYear: paper.examYear,
      paperType: paper.paperType,
    }),
    [error, setError] = useState("");
  return (
    <Dialog title="Edit paper details" onClose={onClose} busy={busy}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!(await onSave(metadata)))
            setError("Details could not be saved. Please retry.");
        }}
      >
        <fieldset disabled={busy}>
          <label className="form-label">
            Title
            <input
              aria-label="Edit paper title"
              required
              maxLength={160}
              value={metadata.title}
              onChange={(e) =>
                setMetadata({ ...metadata, title: e.target.value })
              }
            />
          </label>
          <MetadataFields
            metadata={metadata}
            setMetadata={setMetadata}
            workspace={workspace}
          />
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <p className="form-hint">
          This changes how the paper is organised. Your uploaded file is kept.
        </p>
        <div className="dialog-footer">
          <button
            type="button"
            className="button outline"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </button>
          <button className="button primary" disabled={busy} type="submit">
            {busy ? "Saving…" : "Save details"}
            <Check size={16} />
          </button>
        </div>
      </form>
    </Dialog>
  );
}
