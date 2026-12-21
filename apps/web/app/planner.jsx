"use client";
import React, { useState, useEffect, useRef } from "react";
import {
  BookOpen,
  LayoutDashboard,
  ListChecks,
  CalendarDays,
  Settings2,
  LockKeyhole,
  ArrowUpRight,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Check,
  Plus,
  Clock3,
  MoreHorizontal,
  Trash2,
  RefreshCw,
  RotateCcw,
  Target,
  CheckCheck,
  Download,
  Sparkles,
  Search,
  AlertCircle,
  CalendarCheck2,
  GraduationCap,
  Pencil,
  Files,
  LogOut,
  Upload,
  BarChart3,
} from "lucide-react";
import {
  freshWorkspace,
  emptyState,
  activeSession,
  addSubject,
  newId,
  nepalToday,
  addDays,
  daysBetween,
  dateLabel,
  bsLabel,
  bsLongLabel,
  allTopics,
  subjectReadiness,
  unitReadinessSummary,
  coverage,
  dayBudget,
  examOn,
  rankedSubjects,
  availableMinutes,
  suggestBlocks,
  BCA_CURRICULUM,
  BCA_CURRICULUM_2025,
  BCA_CURRICULUM_2018,
  loadStandardSubjects,
  SEMESTERS,
  DEFAULT_TARGET,
} from "../lib/planner";
import Dialog from "./dialog";
import PastPapers from "./past-papers";
import AiCopilot from "./ai-copilot";
import Analytics from "./analytics";
import DashboardCharts from "./dashboard-charts";
import { decodeWorkspace } from "../lib/validation";
const mins = (n) =>
  n % 60 === 0
    ? `${n / 60}h`
    : `${Math.floor(n / 60) ? `${Math.floor(n / 60)}h ` : ""}${n % 60}m`;
function Meter({ value, color }) {
  return (
    <div
      className="meter"
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ width: `${Math.min(100, value)}%`, background: color }} />
    </div>
  );
}
export default function Planner({ userKey, userName }) {
  const firstName = userName.trim().split(/\s+/)[0] || "Student";
  const [workspace, setWorkspace] = useState(freshWorkspace),
    [sync, setSync] = useState("loading"),
    [error, setError] = useState(""),
    [tick, setTick] = useState(0);
  const session = activeSession(workspace),
    state = session.state,
    SUBJECTS = state.subjects;
  const subjectOf = (id) => SUBJECTS.find((s) => s.id === id);
  const current = useRef(workspace),
    revision = useRef(0),
    dirty = useRef(false),
    saving = useRef(false),
    loaded = useRef(false),
    blocked = useRef(false),
    generation = useRef(0);
  const [today, setToday] = useState(nepalToday),
    [day, setDay] = useState(nepalToday),
    [view, setView] = useState("today"),
    [active, setActive] = useState("os");
  const [settings, setSettings] = useState(false),
    [editor, setEditor] = useState(null),
    [filter, setFilter] = useState(""),
    [onlyOpen, setOnlyOpen] = useState(false),
    [statusFilter, setStatusFilter] = useState("all"),
    [notice, setNotice] = useState(""),
    [replace, setReplace] = useState(false);
  const [subjectEditor, setSubjectEditor] = useState(null),
    [sessionEditor, setSessionEditor] = useState(null),
    [routineEditor, setRoutineEditor] = useState(false),
    [topicEditor, setTopicEditor] = useState(false),
    [targetEditor, setTargetEditor] = useState(false);
  const [imported, setImported] = useState(null);
  const [paperSubject, setPaperSubject] = useState(""),
    [paperBusy, setPaperBusy] = useState(false);
  const [selectedPaperForAi, setSelectedPaperForAi] = useState(null);
  const [selectedSyllabusForAi, setSelectedSyllabusForAi] = useState(null);
  const handleApplyAiSyllabus = (syllabus) => {
    if (!syllabus?.units?.length) return;
    let addedUnits = 0;
    let addedTopics = 0;
    mutate((p) => {
      const codeTarget = (syllabus.courseCode || "").trim().toUpperCase();
      const nameTarget = (syllabus.subjectName || "").trim().toLowerCase();
      const existingSub = p.subjects.find(
        (s) =>
          (codeTarget && s.code.trim().toUpperCase() === codeTarget) ||
          (nameTarget && s.name.trim().toLowerCase() === nameTarget),
      );
      const mergeUnits = (currentUnits) => {
        const nextUnits = currentUnits.map((u) => ({
          ...u,
          topics: [...u.topics],
        }));
        for (const u of syllabus.units) {
          const uTitle = String(u.title || "").trim().slice(0, 100);
          if (!uTitle) continue;
          let targetUnit = nextUnits.find(
            (eu) => eu.title.toLowerCase() === uTitle.toLowerCase(),
          );
          if (!targetUnit) {
            if (nextUnits.length >= 30) continue;
            targetUnit = { title: uTitle, topics: [] };
            nextUnits.push(targetUnit);
            addedUnits++;
          }
          const seenTopics = new Set(
            targetUnit.topics.map((t) => t.title.toLowerCase()),
          );
          for (const t of u.topics || []) {
            const tTitle = String(t.title || "").trim().slice(0, 200);
            if (
              !tTitle ||
              seenTopics.has(tTitle.toLowerCase()) ||
              targetUnit.topics.length >= 100
            )
              continue;
            seenTopics.add(tTitle.toLowerCase());
            targetUnit.topics.push({
              id: newId(),
              title: tTitle,
              high: Boolean(t.high),
            });
            addedTopics++;
          }
        }
        return nextUnits;
      };
      if (existingSub) {
        return {
          ...p,
          subjects: p.subjects.map((s) =>
            s.id === existingSub.id ? { ...s, units: mergeUnits(s.units) } : s,
          ),
        };
      }
      if (p.subjects.length >= 30) return p;
      const newSub = {
        id: newId(),
        name: (syllabus.subjectName || "Extracted Subject").slice(0, 100),
        code: (syllabus.courseCode || "").slice(0, 30),
        short: (
          syllabus.courseCode ||
          syllabus.subjectName ||
          "SUB"
        )
          .replace(/[^A-Za-z0-9]/g, "")
          .slice(0, 6)
          .toUpperCase(),
        date: "",
        color: "#49734f",
        units: mergeUnits([]),
      };
      return addSubject(p, newSub);
    });
    setNotice(
      `Syllabus updated (${addedUnits} new unit(s), ${addedTopics} topic(s) added).`,
    );
  };
  const handleApplyAiPlan = (blocks, targetDate) => {
    mutate((p) => {
      const existing = p.days[targetDate] || [];
      const newBlocks = blocks.map((b) => {
        const matched = p.subjects.find(
          (s) =>
            s.id.toLowerCase() === b.subject.toLowerCase() ||
            s.short.toLowerCase() === b.subject.toLowerCase() ||
            s.name.toLowerCase().includes(b.subject.toLowerCase()),
        );
        return {
          id: newId(),
          subject: matched ? matched.id : p.subjects[0]?.id || "os",
          title: b.title,
          minutes: b.minutes,
          kind: b.kind,
          done: false,
        };
      });
      return {
        ...p,
        days: {
          ...p.days,
          [targetDate]: [...existing, ...newBlocks],
        },
      };
    });
    setNotice(`Applied ${blocks.length} AI study block(s) to ${targetDate}!`);
  };
  const handleSaveRoutine = (dates, examTime, extraSubjects) => {
    mutateWorkspace((w) => ({
      ...w,
      sessions: w.sessions.map((ses) => {
        if (ses.id !== w.activeSessionId) return ses;
        let sState = ses.state;
        if (extraSubjects && extraSubjects.length > 0) {
          const existingCodes = new Set(
            sState.subjects.map((s) => s.code.trim().toUpperCase()),
          );
          const toAdd = extraSubjects.filter(
            (s) => !existingCodes.has(s.code.trim().toUpperCase()),
          );
          sState = {
            ...sState,
            subjects: [...sState.subjects, ...toAdd],
            selected: Array.from(
              new Set([...sState.selected, ...toAdd.map((s) => s.id)]),
            ),
          };
        }
        return {
          ...ses,
          examTime: examTime.trim() || ses.examTime,
          state: {
            ...sState,
            dates: {
              ...sState.dates,
              ...dates,
            },
          },
        };
      }),
    }));
    setNotice("Exam routine saved successfully.");
    setRoutineEditor(false);
  };
  const handleLoadStandardSubjects = (
    semesterNumber,
    version = "2025",
    replaceExisting = false,
  ) => {
    mutate((p) =>
      loadStandardSubjects(p, semesterNumber, version, replaceExisting),
    );
    setNotice(
      `Loaded standard BCA Semester ${semesterNumber} (${version === "2025" ? "New 2025" : "Legacy 2018"}) subjects.`,
    );
  };
  const key = `bca-planner-pending-${userKey}`;
  async function signOut() {
    try {
      const response = await fetch("/api/auth/logout", { method: "POST" });
      if (!response.ok) throw Error("Sign-out failed");
      window.location.assign("/login");
    } catch {
      setNotice("Sign-out could not be completed. Please retry.");
    }
  }
  async function load() {
    setSync("loading");
    setError("");
    try {
      const r = await fetch("/api/planner", { cache: "no-store" });
      if (!r.ok) throw Error("Your planner could not be loaded. Please retry.");
      const data = await r.json();
      const serverState = data.state
        ? decodeWorkspace(data.state)
        : freshWorkspace();
      let next = serverState;
      let recovered = false;
      try {
        const backup = JSON.parse(localStorage.getItem(key) || "null");
        if (backup && backup.revision === data.revision) {
          next = decodeWorkspace(backup.state);
          recovered = true;
        }
      } catch {}
      revision.current = data.revision;
      current.current = next;
      setWorkspace(next);
      loaded.current = true;
      blocked.current = false;
      dirty.current = recovered;
      setSync(recovered ? "pending" : "saved");
      if (recovered) setNotice("Restored unsynced changes from this device.");
    } catch (e) {
      setError(e.message);
      setSync("error");
    }
  }
  useEffect(() => {
    load();
    const timer = setInterval(() => setToday(nepalToday()), 60000);
    return () => clearInterval(timer);
  }, []);
  function mutateWorkspace(fn) {
    if (!loaded.current || blocked.current) return;
    const next = fn(current.current);
    current.current = next;
    dirty.current = true;
    setWorkspace(next);
    setSync(saving.current ? "saving" : "pending");
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ revision: revision.current, state: next }),
      );
    } catch {}
  }
  function mutate(fn) {
    mutateWorkspace((w) => ({
      ...w,
      sessions: w.sessions.map((x) =>
        x.id === w.activeSessionId ? { ...x, state: fn(x.state) } : x,
      ),
    }));
  }
  function switchSession(id) {
    if (paperBusy) return;
    mutateWorkspace((w) => ({ ...w, activeSessionId: id }));
    setDay(today);
    setView("today");
  }
  useEffect(() => {
    setActive(state.subjects[0]?.id || "");
    setFilter("");
    setEditor(null);
    setSettings(false);
    setSubjectEditor(null);
    setSessionEditor(null);
    setTopicEditor(false);
    setTargetEditor(false);
  }, [workspace.activeSessionId]);
  useEffect(() => {
    if (!loaded.current || !dirty.current || blocked.current || saving.current)
      return;
    const timer = setTimeout(async () => {
      saving.current = true;
      setSync("saving");
      const snapshot = current.current;
      const rev = revision.current;
      const gen = generation.current;
      try {
        const r = await fetch("/api/planner", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ state: snapshot, revision: rev }),
        });
        const result = await r.json();
        if (!r.ok) {
          if (r.status === 409) blocked.current = true;
          throw Error(result.error || "Unable to sync changes.");
        }
        if (generation.current !== gen) return;
        revision.current = result.revision;
        if (current.current === snapshot) {
          dirty.current = false;
          try {
            localStorage.removeItem(key);
          } catch {}
          setSync("saved");
        } else {
          try {
            localStorage.setItem(
              key,
              JSON.stringify({
                revision: revision.current,
                state: current.current,
              }),
            );
          } catch {}
          setSync("pending");
        }
        setError("");
      } catch (e) {
        setError(e.message);
        setSync(blocked.current ? "conflict" : "error");
      } finally {
        saving.current = false;
        if (dirty.current && !blocked.current && current.current !== snapshot)
          setTick((n) => n + 1);
      }
    }, 650);
    return () => clearTimeout(timer);
  }, [workspace, tick]);
  useEffect(() => {
    async function refresh() {
      if (!loaded.current || dirty.current || saving.current || blocked.current)
        return;
      try {
        const r = await fetch("/api/planner", { cache: "no-store" });
        if (!r.ok) return;
        const data = await r.json();
        if (data.revision !== revision.current && data.state) {
          const next = decodeWorkspace(data.state);
          if (dirty.current || saving.current) return;
          revision.current = data.revision;
          current.current = next;
          setWorkspace(next);
          setSync("saved");
        }
      } catch {}
    }
    const unload = (e) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("focus", refresh);
    window.addEventListener("beforeunload", unload);
    const t = setInterval(refresh, 30000);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("beforeunload", unload);
      clearInterval(t);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(t);
  }, [notice]);
  const enabled = loaded.current && !blocked.current;
  const selected = SUBJECTS.filter((s) => state.selected.includes(s.id));
  const upcoming = [...selected]
    .filter((s) => state.dates[s.id] && state.dates[s.id] >= today)
    .sort((a, b) =>
      (state.dates[a.id] || "9999").localeCompare(state.dates[b.id] || "9999"),
    );
  const firstScheduled = [...SUBJECTS]
    .filter((s) => state.dates[s.id])
    .sort((a, b) =>
      (state.dates[a.id] || "9999").localeCompare(state.dates[b.id] || "9999"),
    )[0];
  const next = upcoming[0];
  const nextDays = next
    ? Math.max(0, daysBetween(today, state.dates[next.id]))
    : 0;
  const ts = selected.flatMap(allTopics);
  const doneTopics = ts.filter((t) => state.topics[t.id] === 2).length;
  const unitSummary = unitReadinessSummary(selected, state);
  const targets = state.targets || {};
  const subjectTargetList = SUBJECTS.map(
    (s) => targets[s.id] ?? DEFAULT_TARGET,
  );
  const minTarget = subjectTargetList.length
    ? Math.min(...subjectTargetList)
    : DEFAULT_TARGET;
  const maxTarget = subjectTargetList.length
    ? Math.max(...subjectTargetList)
    : DEFAULT_TARGET;
  const hasCustomTargets = Object.keys(targets).length > 0;
  const targetDisplay =
    minTarget === maxTarget ? `${minTarget}` : `${minTarget}–${maxTarget}`;
  const budget = dayBudget(day, state),
    blocks = state.days[day] || [],
    allocated = blocks.reduce((n, b) => n + b.minutes, 0),
    completed = blocks.filter((b) => b.done).reduce((n, b) => n + b.minutes, 0),
    exams = examOn(day, state);
  const ranks = rankedSubjects(day, state);
  const activeSubject = subjectOf(active) || selected[0] || SUBJECTS[0];
  const isPast = day < today;
  const weekStart = addDays(
    day,
    -((new Date(day + "T00:00:00Z").getUTCDay() + 6) % 7),
  );
  function setBlocks(bs) {
    mutate((s) => ({ ...s, days: { ...s.days, [day]: bs } }));
  }
  function makePlan() {
    setBlocks(suggestBlocks(day, activeSession(current.current).state));
    setNotice("Your day is planned. Adjust any block to make it yours.");
    setReplace(false);
  }
  function addBlock() {
    if (blocks.length >= 12) {
      setNotice("You can add up to 12 blocks per day.");
      return;
    }
    if (budget - allocated < 15) {
      setNotice("Your study budget is full. Shorten a block to make room.");
      return;
    }
    const first = ranks[0] || selected[0];
    if (!first) {
      setNotice("Add a subject to start planning.");
      setView("semesters");
      return;
    }
    setEditor({
      id:
        typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `block-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      subject: first.id,
      title: "",
      minutes: Math.min(60, budget - allocated),
      kind: "Learn",
      done: false,
    });
  }
  function exportPlan() {
    const blob = new Blob([JSON.stringify(current.current, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Study-Sprint-backup.json";
    a.click();
    URL.revokeObjectURL(url);
    setNotice("Backup downloaded.");
  }
  function focusSubject(id) {
    setActive(id);
    setView("syllabus");
    setFilter("");
    setStatusFilter("all");
  }
  function openSyllabusByStatus(statusKey) {
    const targetNum = Number(statusKey);
    const hasMatch = (s) =>
      s && allTopics(s).some((t) => (state.topics[t.id] || 0) === targetNum);
    if (!hasMatch(activeSubject)) {
      const nextMatch = selected.find(hasMatch);
      if (nextMatch) setActive(nextMatch.id);
    }
    setStatusFilter(String(statusKey));
    setOnlyOpen(false);
    setFilter("");
    setView("syllabus");
  }
  function toggleSelection(id) {
    if (state.selected.includes(id) && state.selected.length === 1) {
      setNotice("Keep at least one subject selected.");
      return;
    }
    mutate((s) => ({
      ...s,
      selected: s.selected.includes(id)
        ? s.selected.filter((x) => x !== id)
        : [...s.selected, id],
    }));
  }
  function topicStatus(id, value) {
    mutate((s) => ({ ...s, topics: { ...s.topics, [id]: value } }));
  }
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/" aria-label="Study Sprint home">
          <span className="brand-icon">
            <BookOpen size={22} />
          </span>
          <span>
            study<span className="brand-light">sprint</span>
          </span>
        </a>
        <div className="workspace-label">
          MY WORKSPACE <span>SEM {session.semester}</span>
        </div>
        <nav aria-label="Main navigation">
          {[
            { id: "today", label: "My study day", icon: LayoutDashboard },
            { id: "syllabus", label: "Syllabus tracker", icon: ListChecks },
            { id: "routine", label: "Exam routine", icon: CalendarDays },
            { id: "analytics", label: "Progress & Analytics", icon: BarChart3 },
            { id: "semesters", label: "Semesters", icon: GraduationCap },
            { id: "papers", label: "Past papers", icon: Files },
          ].map((item) => (
            <button
              key={item.id}
              className={view === item.id ? "nav-item active" : "nav-item"}
              disabled={paperBusy}
              onClick={() => {
                if (item.id === "papers") setPaperSubject("");
                setView(item.id);
              }}
            >
              <item.icon size={19} />
              {item.label}
              {view === item.id && <span className="nav-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-subjects">
          <div className="workspace-label">
            YOUR SUBJECTS{" "}
            <button
              aria-label="Choose subjects"
              disabled={paperBusy}
              className="tiny-icon"
              onClick={() => setSettings(true)}
            >
              <Plus size={16} />
            </button>
          </div>
          {selected.map((s) => (
            <button
              key={s.id}
              disabled={paperBusy}
              onClick={() => focusSubject(s.id)}
              className="side-subject"
            >
              <span className="dot" style={{ background: s.color }} />
              <span>{s.id === "db" ? "Database Management" : s.name}</span>
              <small>{Math.round(coverage(s, state) * 100)}%</small>
            </button>
          ))}
        </div>
        <div className="side-bottom">
          <button
            className="nav-item"
            disabled={paperBusy}
            onClick={() => setSettings(true)}
          >
            <Settings2 size={18} />
            Planner settings
          </button>
          <div className="profile">
            <span className="avatar">
              {firstName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <strong>{firstName}’s workspace</strong>
              <small>TU BCA · Semester {session.semester}</small>
            </div>
            <button
              className="icon-button"
              aria-label="Sign out"
              title="Sign out"
              onClick={signOut}
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            My workspace <span>/</span>{" "}
            <strong>
              {view === "today"
                ? "My study day"
                : view === "syllabus"
                  ? "Syllabus tracker"
                  : view === "routine"
                    ? "Exam routine"
                    : view === "analytics"
                      ? "Progress & Analytics"
                      : view === "papers"
                        ? "Past papers"
                        : "Semesters"}
            </strong>
          </div>
          <div className="top-actions">
            <span className={`sync-state ${sync}`} aria-live="polite">
              {paperBusy ? (
                <RefreshCw size={14} />
              ) : sync === "saved" ? (
                <CheckCheck size={14} />
              ) : sync === "error" || sync === "conflict" ? (
                <AlertCircle size={14} />
              ) : (
                <RefreshCw size={14} />
              )}
              <span>
                {paperBusy
                  ? "Uploading papers…"
                  : sync === "saved"
                    ? "All changes saved"
                    : sync === "loading"
                      ? "Loading planner"
                      : sync === "saving"
                        ? "Saving…"
                        : sync === "pending"
                          ? "Unsaved changes"
                          : "Sync needs attention"}
              </span>
            </span>
            <span className="private-pill">
              <LockKeyhole size={13} />
              Only you
            </span>
            <button
              className="mobile-settings icon-button"
              aria-label="Planner settings"
              disabled={paperBusy}
              onClick={() => setSettings(true)}
            >
              <Settings2 size={18} />
            </button>
          </div>
        </header>
        <main>
          {(sync === "error" || sync === "conflict") && (
            <div className="error-banner" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
              {sync === "conflict" ? (
                <>
                  <button onClick={exportPlan}>Download my changes</button>
                  <button
                    onClick={() => {
                      try {
                        localStorage.removeItem(key);
                      } catch {}
                      generation.current++;
                      load();
                    }}
                  >
                    Reload latest
                  </button>
                </>
              ) : (
                <button
                  onClick={() =>
                    loaded.current ? setTick((n) => n + 1) : load()
                  }
                >
                  Retry
                </button>
              )}
            </div>
          )}
          <fieldset className="content-fieldset" disabled={!enabled}>
            <section className="session-bar">
              <label>
                <GraduationCap size={18} />
                <select
                  aria-label="Active exam session"
                  disabled={paperBusy}
                  value={workspace.activeSessionId}
                  onChange={(e) => switchSession(e.target.value)}
                >
                  {workspace.sessions.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="text-button"
                disabled={paperBusy}
                onClick={() => setView("semesters")}
              >
                Manage semesters
                <ArrowRight size={14} />
              </button>
            </section>
            {view !== "semesters" &&
              view !== "papers" &&
              SUBJECTS.length === 0 && (
                <section className="panel session-empty">
                  <GraduationCap size={40} />
                  <div className="eyebrow">SEMESTER {session.semester}</div>
                  <h1>A new semester, a fresh plan.</h1>
                  <p>
                    Add your subjects now. Exam dates can wait until your
                    routine is announced. Progress and daily plans stay separate
                    from your other semesters.
                  </p>
                  <div
                    style={{
                      display: "flex",
                      gap: "0.75rem",
                      flexWrap: "wrap",
                      justifyContent: "center",
                    }}
                  >
                    <button
                      className="button primary"
                      onClick={() => setSubjectEditor("new")}
                    >
                      <Plus size={17} />
                      Add your first subject
                    </button>
                    {session.semester >= 1 && session.semester <= 8 && (
                      <>
                        <button
                          className="button outline"
                          type="button"
                          onClick={() => {
                            mutate((p) =>
                              loadStandardSubjects(p, session.semester, "2025"),
                            );
                            setNotice(
                              `Loaded Semester ${session.semester} New 2025 TU BCA subjects.`,
                            );
                          }}
                        >
                          <Sparkles size={16} />
                          Load New 2025 BCA Semester {session.semester} subjects
                        </button>
                        <button
                          className="button soft"
                          type="button"
                          onClick={() => {
                            mutate((p) =>
                              loadStandardSubjects(p, session.semester, "2018"),
                            );
                            setNotice(
                              `Loaded Semester ${session.semester} Legacy 2018 TU BCA subjects.`,
                            );
                          }}
                        >
                          <Download size={15} />
                          Load Legacy 2018 subjects
                        </button>
                      </>
                    )}
                  </div>
                </section>
              )}

            {view === "today" && SUBJECTS.length > 0 && (
              <>
                <div className="page-heading">
                  <div>
                    <h1>Today’s Plan</h1>
                    <p>
                      {dateLabel(today)} · {bsLongLabel(today)} ·{" "}
                      {mins(state.dailyMinutes)} daily target
                    </p>
                  </div>
                  <button
                    className="button outline"
                    onClick={() => {
                      setDay(today);
                      setView("routine");
                    }}
                  >
                    <CalendarDays size={15} />
                    Exam routine
                    <ArrowUpRight size={14} />
                  </button>
                </div>
                <section className="stats" aria-label="Preparation overview">
                  <div className="stat first">
                    <span className="stat-label">
                      {next ? "Next Exam" : "Routine"}
                      <CalendarDays size={16} />
                    </span>
                    <div className="stat-value">
                      {next ? nextDays : "—"}{" "}
                      <small>{next ? "days to go" : "no dates set"}</small>
                    </div>
                    <p>
                      {next
                        ? `${next.name} · ${bsLabel(state.dates[next.id])}`
                        : "Add upcoming dates in exam routine"}
                    </p>
                  </div>
                  <div className="stat">
                    <span className="stat-label">
                      Study Time Remaining
                      <Clock3 size={16} />
                    </span>
                    <div className="stat-value">
                      {next
                        ? Math.round(
                            (availableMinutes(
                              today,
                              state.dates[next.id],
                              state,
                            ) /
                              60) *
                              10,
                          ) / 10
                        : 0}
                      <small>hours left</small>
                    </div>
                    <p>
                      {next
                        ? `Available before ${next.name}`
                        : "Based on daily allocation"}
                    </p>
                  </div>
                  <div className="stat">
                    <span className="stat-label">
                      Syllabus Progress
                      <ListChecks size={16} />
                    </span>
                    <div className="stat-value">
                      {doneTopics}
                      <small>/ {ts.length} topics</small>
                    </div>
                    <Meter
                      value={ts.length ? (doneTopics / ts.length) * 100 : 0}
                    />
                  </div>
                  <div
                    className="stat clickable-stat"
                    role="button"
                    tabIndex={0}
                    onClick={() => setTargetEditor(true)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setTargetEditor(true);
                      }
                    }}
                    title="Click to modify or reset your subject targets"
                  >
                    <span className="stat-label">
                      Target Score
                      <span
                        className="stat-edit-icon"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                        }}
                      >
                        <Pencil size={12} />
                        <Target size={16} />
                      </span>
                    </span>
                    <div className="stat-value">
                      {targetDisplay}
                      <small>/ 60</small>
                    </div>
                    <p>
                      {hasCustomTargets
                        ? "Customized per subject · Click to edit"
                        : "Target mark per subject · Click to edit"}
                    </p>
                  </div>
                </section>
                <section
                  className="unit-status-section"
                  aria-label="Unit readiness overview"
                >
                  <div className="unit-status-grid">
                    {[
                      {
                        key: "0",
                        variant: "unread",
                        label: "Unread",
                        units: unitSummary.unread,
                        topics: unitSummary.topics.unread,
                        color: "#C78C76",
                        note: "Not started yet",
                      },
                      {
                        key: "1",
                        variant: "revising",
                        label: "Revising",
                        units: unitSummary.revising,
                        topics: unitSummary.topics.revising,
                        color: "#D9822B",
                        note: "In progress",
                      },
                      {
                        key: "2",
                        variant: "ready",
                        label: "Ready",
                        units: unitSummary.ready,
                        topics: unitSummary.topics.ready,
                        color: "#5C7A67",
                        note: "Closed-book ready",
                      },
                    ].map((card) => {
                      const pct = unitSummary.topics.total
                        ? Math.round(
                            (card.topics / unitSummary.topics.total) * 100,
                          )
                        : 0;
                      return (
                        <button
                          key={card.variant}
                          type="button"
                          className={`panel unit-status-card ${card.variant}`}
                          aria-label={`${card.label}: ${card.units} ${card.units === 1 ? "unit" : "units"}, ${card.topics} ${card.topics === 1 ? "topic" : "topics"}`}
                          onClick={() => openSyllabusByStatus(card.key)}
                        >
                          <div className="unit-status-head">
                            <span className="unit-status-label">
                              <i
                                className="unit-status-dot"
                                style={{ background: card.color }}
                              />
                              {card.label}
                            </span>
                            <span className="unit-status-pct">{pct}%</span>
                          </div>
                          <div className="unit-status-value">
                            <strong>{card.units}</strong>
                            <span>
                              {card.units === 1 ? "unit" : "units"} ·{" "}
                              {card.topics}{" "}
                              {card.topics === 1 ? "topic" : "topics"}
                            </span>
                          </div>
                          <Meter value={pct} color={card.color} />
                          <div className="unit-status-foot">
                            <small>{card.note}</small>
                            <ArrowUpRight size={13} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
                <DashboardCharts
                  state={state}
                  subjects={selected}
                  today={today}
                  onSelectDay={(targetDate) => setDay(targetDate)}
                  onSelectSubject={(subjectId) => focusSubject(subjectId)}
                  onOpenAnalytics={() => setView("analytics")}
                />
                <div className="dashboard-grid">
                  <div className="daily-area">
                    <section className="panel day-planner">
                      <div className="section-head">
                        <div>
                          <h2>Daily Schedule</h2>
                        </div>
                        <div className="day-controls">
                          <button
                            className="icon-button"
                            aria-label="Previous week"
                            onClick={() => setDay(addDays(day, -7))}
                          >
                            <ChevronLeft size={16} />
                          </button>
                          <label className="date-control">
                            <CalendarDays size={14} />
                            <input
                              aria-label="Plan date"
                              type="date"
                              value={day}
                              min="2020-01-01"
                              max="2099-12-31"
                              onInput={(e) => {
                                const value = e.currentTarget.value;
                                if (value && e.currentTarget.validity.valid)
                                  setDay(value);
                              }}
                            />
                          </label>
                          <button
                            className="icon-button"
                            aria-label="Next week"
                            onClick={() => setDay(addDays(day, 7))}
                          >
                            <ChevronRight size={16} />
                          </button>
                        </div>
                      </div>
                      <div className="week-strip">
                        {Array.from({ length: 7 }, (_, i) =>
                          addDays(weekStart, i),
                        ).map((d) => (
                          <button
                            key={d}
                            aria-pressed={d === day}
                            className={`week-day ${d === day ? "selected" : ""} ${d === today ? "is-today" : ""}`}
                            onClick={() => setDay(d)}
                          >
                            <span>
                              {new Intl.DateTimeFormat("en-GB", {
                                weekday: "short",
                                timeZone: "UTC",
                              }).format(new Date(d + "T00:00:00Z"))}
                            </span>
                            <strong>{Number(d.slice(8))}</strong>
                            <span
                              className={`calendar-dot ${examOn(d, state).length ? "exam" : state.days[d]?.length ? "planned" : ""}`}
                            />
                          </button>
                        ))}
                      </div>
                      <div className="day-summary">
                        <div>
                          <strong>
                            {day === today ? "Today" : dateLabel(day, true)}
                          </strong>
                          <span>
                            {exams.length
                              ? `${exams.map((s) => s.short).join(" + ")} exam · ${session.examTime}`
                              : isPast
                                ? "Historical study log"
                                : `${mins(allocated)} of ${mins(budget)} allocated`}
                          </span>
                        </div>
                        <span className="budget-pill">
                          <Clock3 size={13} />
                          {mins(budget)} budget
                        </span>
                      </div>
                      <div className="allocation">
                        <div>
                          <span>
                            <strong>{mins(allocated)}</strong> allocated{" "}
                            <span className="muted">of {mins(budget)}</span>
                          </span>
                          <span
                            className={allocated > budget ? "over-budget" : ""}
                          >
                            {allocated > budget
                              ? `${mins(allocated - budget)} over budget`
                              : allocated === budget && budget > 0
                                ? "Target reached"
                                : `${mins(Math.max(0, budget - allocated))} remaining`}
                          </span>
                        </div>
                        <Meter
                          value={budget ? (allocated / budget) * 100 : 0}
                          color={allocated > budget ? "#bc6b4b" : undefined}
                        />
                      </div>
                      {blocks.length ? (
                        <div className="blocks">
                          {blocks.map((b, i) => {
                            const s = subjectOf(b.subject);
                            return (
                              <article
                                key={b.id}
                                className={`study-block ${b.done ? "completed" : ""}`}
                                style={{
                                  "--subject-color": s.color,
                                }}
                              >
                                <button
                                  className="block-check"
                                  aria-label={`${b.done ? "Uncomplete" : "Complete"} block: ${b.title}`}
                                  aria-pressed={b.done}
                                  onClick={() =>
                                    setBlocks(
                                      blocks.map((x) =>
                                        x.id === b.id
                                          ? { ...x, done: !x.done }
                                          : x,
                                      ),
                                    )
                                  }
                                >
                                  {b.done ? (
                                    <Check size={17} />
                                  ) : (
                                    <span>
                                      {String(i + 1).padStart(2, "0")}
                                    </span>
                                  )}
                                </button>
                                <button
                                  className="block-content"
                                  onClick={() => setEditor({ ...b })}
                                >
                                  <div className="block-meta">
                                    <span>{s.short}</span>
                                    <span className="block-kind">{b.kind}</span>
                                  </div>
                                  <strong>{b.title}</strong>
                                  <small>{s.name}</small>
                                </button>
                                <span className="block-duration">
                                  {b.minutes}
                                  <small>min</small>
                                </span>
                                <button
                                  className="icon-button edit-block"
                                  aria-label={`Edit block: ${b.title}`}
                                  onClick={() => setEditor({ ...b })}
                                >
                                  <MoreHorizontal size={19} />
                                </button>
                              </article>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="empty-plan">
                          <div className="empty-icon">
                            <CalendarCheck2 size={24} />
                          </div>
                          <h3>
                            {!ranks.length
                              ? "No upcoming papers"
                              : "No study blocks scheduled"}
                          </h3>
                          <p>
                            {!ranks.length
                              ? "Select another date or adjust your exam routine."
                              : exams.length
                                ? "Exam day. Keep revision light and rest after your paper."
                                : "Generate a targeted schedule for your upcoming papers or add custom blocks."}
                          </p>
                          <div className="empty-plan-actions">
                            {ranks.length > 0 && budget > 0 && (
                              <button
                                className="button primary"
                                onClick={makePlan}
                              >
                                <Sparkles size={15} />
                                Auto-plan study day
                              </button>
                            )}
                            {budget > 0 && (
                              <button
                                className="button outline"
                                onClick={addBlock}
                              >
                                <Plus size={15} />
                                Add custom block
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                      {blocks.length > 0 && (
                        <div className="block-footer">
                          <button className="text-button" onClick={addBlock}>
                            <Plus size={16} />
                            Add a block
                          </button>
                          <button
                            className="text-button subdued"
                            onClick={() => setReplace(true)}
                          >
                            <RefreshCw size={13} />
                            Replan day
                          </button>
                        </div>
                      )}
                      <div className="daily-completion">
                        <CheckCheck size={16} />
                        <span>
                          <strong>{mins(completed)}</strong> completed
                          {completed > 0 && budget > 0
                            ? ` (${Math.round((completed / budget) * 100)}% of daily target)`
                            : ""}
                        </span>
                      </div>
                    </section>
                  </div>
                  <aside className="right-rail">
                    <section className="next-exam">
                      <div className="section-head">
                        <span className="eyebrow">Next upcoming exam</span>
                        <ArrowUpRight size={18} />
                      </div>
                      {next ? (
                        <>
                          <div className="subject-symbol">
                            <BookOpen size={22} />
                          </div>
                          <h2>{next.name}</h2>
                          <span className="course-code">{next.code}</span>
                          <div className="exam-date">
                            <strong>{bsLongLabel(state.dates[next.id])}</strong>
                            <span>
                              {dateLabel(state.dates[next.id], true)} ·{" "}
                              {session.examTime}
                            </span>
                          </div>
                          <div className="next-progress">
                            <span>Syllabus covered</span>
                            <strong>
                              {Math.round(coverage(next, state) * 100)}%
                            </strong>
                          </div>
                          <Meter
                            value={coverage(next, state) * 100}
                            color="var(--accent, #C86446)"
                          />
                          <button
                            className="next-button"
                            onClick={() => focusSubject(next.id)}
                          >
                            Review syllabus & papers
                            <ArrowRight size={15} />
                          </button>
                        </>
                      ) : (
                        <>
                          <h2>Exam routine</h2>
                          <p>
                            Add exam dates in your routine. You can study and
                            track topics before dates are announced.
                          </p>
                        </>
                      )}
                    </section>
                    <section className="panel priority-panel">
                      <div className="section-head">
                        <h3>Where to focus</h3>
                        <span className="mini-badge">AUTO</span>
                      </div>
                      <p>Ranked by upcoming exam dates and priority weight.</p>
                      {ranks.slice(0, 3).map((s, i) => (
                        <button
                          className="focus-row"
                          key={s.id}
                          onClick={() => focusSubject(s.id)}
                        >
                          <span className="rank">0{i + 1}</span>
                          <div>
                            <strong>{s.name}</strong>
                            <small>
                              {state.dates[s.id]
                                ? `${daysBetween(day, state.dates[s.id])} days`
                                : "Date TBA"}{" "}
                              ·{" "}
                              {state.priorities[s.id] === 3
                                ? "Focus"
                                : state.priorities[s.id] === 2
                                  ? "Extra attention"
                                  : "Normal priority"}
                            </small>
                          </div>
                          <span
                            className="dot"
                            style={{ background: s.color }}
                          />
                        </button>
                      ))}
                      {ranks.length === 0 && <p>No papers after this date.</p>}
                    </section>
                  </aside>
                </div>
                <section className="subjects-section">
                  <div className="section-head">
                    <div>
                      <h2>Your subjects, at a glance</h2>
                      <p>Build confidence one topic at a time.</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setSettings(true)}
                    >
                      Manage subjects
                      <Settings2 size={14} />
                    </button>
                  </div>
                  <div className="subject-grid">
                    {selected.map((s) => (
                      <SubjectCard
                        key={s.id}
                        s={s}
                        state={state}
                        today={today}
                        open={() => focusSubject(s.id)}
                        edit={() => setSubjectEditor(s)}
                        setPriority={(v) =>
                          mutate((p) => ({
                            ...p,
                            priorities: { ...p.priorities, [s.id]: v },
                          }))
                        }
                      />
                    ))}
                  </div>
                </section>
              </>
            )}
            {view === "syllabus" && activeSubject && (
              <>
                <div className="page-heading">
                  <div>
                    <div className="eyebrow">FROM FAMILIAR TO EXAM-READY</div>
                    <h1>
                      Your syllabus, in focus<span>.</span>
                    </h1>
                    <p>
                      Semester {session.semester} checklist. Green means you can
                      answer closed-book.
                    </p>
                  </div>
                  <button
                    className="button outline"
                    onClick={() => setTopicEditor(true)}
                  >
                    <Plus size={16} />
                    Add topic
                  </button>
                </div>
                <div className="syllabus-layout">
                  <aside className="syllabus-subject-list">
                    {selected.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setActive(s.id);
                          setFilter("");
                        }}
                        className={active === s.id ? "active" : ""}
                      >
                        <span
                          className="subject-initial"
                          style={{ color: s.color, background: s.color + "15" }}
                        >
                          {s.short}
                        </span>
                        <span>
                          <strong>{s.name}</strong>
                          <small>
                            {
                              allTopics(s).filter(
                                (t) => state.topics[t.id] === 2,
                              ).length
                            }{" "}
                            / {allTopics(s).length} topics ready
                          </small>
                        </span>
                        <ChevronRight size={15} />
                      </button>
                    ))}
                  </aside>
                  <section className="panel syllabus-panel">
                    <div className="section-head">
                      <div>
                        <span
                          className="eyebrow"
                          style={{ color: activeSubject.color }}
                        >
                          {activeSubject.code} ·{" "}
                          {bsLabel(state.dates[activeSubject?.id || active])}
                        </span>
                        <h2>{activeSubject.name}</h2>
                      </div>
                      <span className="syllabus-percent">
                        {Math.round(coverage(activeSubject, state) * 100)}
                        <small>%</small>
                      </span>
                    </div>
                    <Meter
                      value={coverage(activeSubject, state) * 100}
                      color={activeSubject.color}
                    />
                    <div className="syllabus-paper-link">
                      <button
                        className="text-button"
                        onClick={() => {
                          setPaperSubject(activeSubject.name);
                          setView("papers");
                        }}
                      >
                        <Files size={15} />
                        Past papers for this subject
                        <ArrowUpRight size={14} />
                      </button>
                    </div>
                    <div className="syllabus-tools">
                      <label className="search">
                        <Search size={16} />
                        <input
                          aria-label="Search topics"
                          placeholder="Find a topic…"
                          value={filter}
                          onChange={(e) => setFilter(e.target.value)}
                        />
                      </label>
                      <select
                        aria-label="Filter by readiness"
                        className="status-filter-select"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                      >
                        <option value="all">All statuses</option>
                        <option value="0">Unread</option>
                        <option value="1">Revising</option>
                        <option value="2">Ready</option>
                      </select>
                      <label className="checkbox-label">
                        <input
                          type="checkbox"
                          checked={onlyOpen}
                          onChange={(e) => setOnlyOpen(e.target.checked)}
                        />
                        Needs revision
                      </label>
                    </div>
                    <div className="status-legend">
                      <span>
                        <i className="status-dot red" />
                        Unread
                      </span>
                      <span>
                        <i className="status-dot yellow" />
                        Revising
                      </span>
                      <span>
                        <i className="status-dot green" />
                        Ready
                      </span>
                      <span className="high-legend">★ Core priority</span>
                    </div>
                    {!state.selected.includes(active) && (
                      <p className="info-note">
                        This subject is paused in your daily plan. Select it in
                        settings to include it.
                      </p>
                    )}
                    {activeSubject.units.map((u, i) => {
                      const topics = u.topics.filter((t) => {
                        const topicVal = state.topics[t.id] || 0;
                        return (
                          t.title
                            .toLowerCase()
                            .includes(filter.toLowerCase()) &&
                          (!onlyOpen || topicVal !== 2) &&
                          (statusFilter === "all" ||
                            String(topicVal) === statusFilter)
                        );
                      });
                      if (!topics.length) return null;
                      return (
                        <section className="unit" key={u.title}>
                          <div className="unit-heading">
                            <span>{String(i + 1).padStart(2, "0")}</span>
                            <h3>{u.title}</h3>
                            <small>
                              {
                                u.topics.filter((t) => state.topics[t.id] === 2)
                                  .length
                              }
                              /{u.topics.length}
                            </small>
                          </div>
                          {topics.map((t) => {
                            const status = state.topics[t.id] || 0;
                            return (
                              <div
                                className={`topic ${status === 2 ? "ready" : ""}`}
                                key={t.id}
                              >
                                <label className="topic-check">
                                  <input
                                    type="checkbox"
                                    checked={status === 2}
                                    onChange={(e) =>
                                      topicStatus(
                                        t.id,
                                        e.target.checked ? 2 : 0,
                                      )
                                    }
                                    aria-label={`Mark ${t.title} ready`}
                                  />
                                  <span>
                                    {t.title}
                                    {t.high && (
                                      <small
                                        title="Core preparation priority"
                                        className="priority-star"
                                      >
                                        ★
                                      </small>
                                    )}
                                  </span>
                                </label>
                                <select
                                  aria-label={`Readiness for ${t.title}`}
                                  value={status}
                                  className={`readiness status-${status}`}
                                  onChange={(e) =>
                                    topicStatus(t.id, Number(e.target.value))
                                  }
                                >
                                  <option value={0}>Unread</option>
                                  <option value={1}>Revising</option>
                                  <option value={2}>Ready</option>
                                </select>
                              </div>
                            );
                          })}
                        </section>
                      );
                    })}
                    {allTopics(activeSubject).filter((t) => {
                      const topicVal = state.topics[t.id] || 0;
                      return (
                        t.title.toLowerCase().includes(filter.toLowerCase()) &&
                        (!onlyOpen || topicVal !== 2) &&
                        (statusFilter === "all" ||
                          String(topicVal) === statusFilter)
                      );
                    }).length === 0 && (
                      <div className="empty-plan">
                        <CheckCheck size={28} />
                        <h3>
                          {onlyOpen && !filter
                            ? "All topics are ready. Keep practising!"
                            : "No matching topics"}
                        </h3>
                        <p>Change the search or revision filter to see more.</p>
                      </div>
                    )}
                    <div className="source-note">
                      <BookOpen size={15} />
                      <p>
                        {session.id === "semester-4"
                          ? "Your original CACS251–CACS255 checklist is preserved from the TU BCA 4th Sem Clear Study Guide."
                          : "Topics in this session are entered by you from your syllabus."}{" "}
                        Use your lecturer’s syllabus for exact wording. Core
                        priorities guide revision, not guaranteed marks.
                      </p>
                    </div>
                  </section>
                </div>
              </>
            )}
            {view === "routine" && (
              <>
                {SUBJECTS.length > 0 ? (
                  <>
                    <div className="page-heading">
                      <div>
                        <div className="eyebrow">
                          THE ROAD TO YOUR FINISH LINE
                        </div>
                        <h1>
                          Your exams. A clear path<span>.</span>
                        </h1>
                        <p>
                          Semester {session.semester} · {session.examTime} ·
                          Nepal time. Dates below use the English (AD) calendar.
                        </p>
                      </div>
                      <div className="routine-head-actions">
                        <button
                          type="button"
                          className="button primary"
                          onClick={() => setRoutineEditor(true)}
                          title="Manage exam dates, timing, and subjects"
                        >
                          <CalendarDays size={16} />
                          Set / Edit Routine
                        </button>
                        <button
                          type="button"
                          className="button outline"
                          onClick={() => setSubjectEditor("new")}
                          title="Add a subject to this routine"
                        >
                          <Plus size={16} />
                          Add Subject
                        </button>
                        <button
                          type="button"
                          className="routine-goal routine-goal-button"
                          onClick={() => setTargetEditor(true)}
                          title="Click to modify or reset target scores per paper"
                        >
                          <Target size={16} />
                          {targetDisplay} / 60
                          <Pencil size={12} style={{ marginLeft: 4 }} />
                        </button>
                      </div>
                    </div>
                    <div className="routine-intro">
                      <CalendarDays size={24} />
                      <div>
                        <strong>
                          {firstScheduled
                            ? `Your first paper starts ${bsLongLabel(state.dates[firstScheduled.id])}.`
                            : "Add dates when your exam routine is announced."}
                        </strong>
                        <p>
                          Normal study days: {mins(state.dailyMinutes)}. Exam
                          days: up to {mins(state.examMinutes)} of optional
                          light review. Breaks are extra.
                        </p>
                      </div>
                      <button
                        className="text-button"
                        onClick={() => setSettings(true)}
                      >
                        Adjust hours
                        <ArrowRight size={15} />
                      </button>
                    </div>
                    <section className="routine-list">
                      {[...SUBJECTS]
                        .sort((a, b) =>
                          (state.dates[a.id] || "9999").localeCompare(
                            state.dates[b.id] || "9999",
                          ),
                        )
                        .map((s, i) => {
                          const d = state.dates[s.id],
                            remaining = d ? daysBetween(today, d) : Infinity,
                            isSelected = state.selected.includes(s.id),
                            mock = state.mocks[s.id];
                          return (
                            <article
                              className={`panel routine-card ${remaining < 0 ? "past-exam" : ""}`}
                              key={s.id}
                            >
                              <div className="timeline-number">
                                {String(i + 1).padStart(2, "0")}
                              </div>
                              <div className="routine-subject">
                                <span
                                  className="eyebrow"
                                  style={{ color: s.color }}
                                >
                                  {s.code}
                                  {!isSelected ? " · PAUSED" : ""}
                                </span>
                                <h2>{s.name}</h2>
                                <p>
                                  {bsLabel(d).startsWith("Mangsir") ? (
                                    <>
                                      {bsLongLabel(d)} <span>·</span>{" "}
                                      {dateLabel(d, true)}
                                    </>
                                  ) : (
                                    dateLabel(d, true)
                                  )}
                                </p>
                                <span className="exam-time">
                                  <Clock3 size={13} />
                                  {session.examTime} · 60 marks
                                </span>
                              </div>
                              <div className="routine-metrics">
                                <strong>
                                  {!d
                                    ? "Date TBA"
                                    : remaining < 0
                                      ? "Finished"
                                      : remaining === 0
                                        ? "Today"
                                        : `${remaining} days`}
                                </strong>
                                <span>
                                  {!d
                                    ? "Plan topics before dates are announced."
                                    : remaining > 0
                                      ? `${mins(availableMinutes(today, d, state))} shared prep capacity`
                                      : "Take a breath. Then look ahead."}
                                </span>
                                <Meter
                                  value={coverage(s, state) * 100}
                                  color={s.color}
                                />
                                <small>
                                  {Math.round(coverage(s, state) * 100)}% topics
                                  ready
                                </small>
                              </div>
                              <div className="routine-actions">
                                <label>
                                  Exam date (AD)
                                  <input
                                    aria-label={`${s.name} exam date`}
                                    type="date"
                                    min="2020-01-01"
                                    max="2099-12-31"
                                    value={d}
                                    onInput={(e) => {
                                      const value = e.currentTarget.value;
                                      if (
                                        !value ||
                                        e.currentTarget.validity.valid
                                      )
                                        mutate((p) => ({
                                          ...p,
                                          dates: { ...p.dates, [s.id]: value },
                                        }));
                                    }}
                                  />
                                </label>
                                <label>
                                  Target / 60
                                  <div
                                    style={{
                                      display: "flex",
                                      gap: "6px",
                                      alignItems: "center",
                                    }}
                                  >
                                    <input
                                      aria-label={`${s.name} target score`}
                                      type="number"
                                      min={1}
                                      max={60}
                                      step={1}
                                      placeholder={String(DEFAULT_TARGET)}
                                      value={
                                        state.targets?.[s.id] ?? DEFAULT_TARGET
                                      }
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        if (val === "") {
                                          mutate((p) => {
                                            const nextTargets = {
                                              ...p.targets,
                                            };
                                            delete nextTargets[s.id];
                                            return {
                                              ...p,
                                              targets: nextTargets,
                                            };
                                          });
                                          return;
                                        }
                                        const n = Number(val);
                                        if (
                                          Number.isInteger(n) &&
                                          n >= 1 &&
                                          n <= 60
                                        ) {
                                          mutate((p) => ({
                                            ...p,
                                            targets: {
                                              ...p.targets,
                                              [s.id]: n,
                                            },
                                          }));
                                        }
                                      }}
                                    />
                                    {state.targets?.[s.id] !== undefined &&
                                      state.targets[s.id] !==
                                        DEFAULT_TARGET && (
                                        <button
                                          type="button"
                                          className="icon-button"
                                          title="Reset target to default 45"
                                          aria-label={`Reset ${s.name} target to default`}
                                          onClick={() => {
                                            mutate((p) => {
                                              const nextTargets = {
                                                ...p.targets,
                                              };
                                              delete nextTargets[s.id];
                                              return {
                                                ...p,
                                                targets: nextTargets,
                                              };
                                            });
                                          }}
                                        >
                                          <RotateCcw size={13} />
                                        </button>
                                      )}
                                  </div>
                                </label>
                                <label>
                                  Latest mock / 60
                                  <input
                                    aria-label={`${s.name} mock score`}
                                    type="number"
                                    min={0}
                                    max={60}
                                    step={1}
                                    placeholder="Not yet"
                                    value={mock ?? ""}
                                    onChange={(e) => {
                                      const n =
                                        e.target.value === ""
                                          ? undefined
                                          : Number(e.target.value);
                                      if (
                                        n === undefined ||
                                        (Number.isInteger(n) &&
                                          n >= 0 &&
                                          n <= 60)
                                      )
                                        mutate((p) => ({
                                          ...p,
                                          mocks: { ...p.mocks, [s.id]: n },
                                        }));
                                    }}
                                  />
                                </label>
                                <button
                                  className="text-button edit-subject-link"
                                  onClick={() => setSubjectEditor(s)}
                                >
                                  <Pencil size={12} />
                                  Edit subject
                                </button>
                                {mock !== undefined && (
                                  <small
                                    className={
                                      mock >=
                                      (state.targets?.[s.id] ?? DEFAULT_TARGET)
                                        ? "mock-good"
                                        : "mock-review"
                                    }
                                  >
                                    {mock >=
                                    (state.targets?.[s.id] ?? DEFAULT_TARGET)
                                      ? "Practice goal reached"
                                      : `${(state.targets?.[s.id] ?? DEFAULT_TARGET) - mock} marks to your ${state.targets?.[s.id] ?? DEFAULT_TARGET}+ practice goal`}
                                  </small>
                                )}
                              </div>
                            </article>
                          );
                        })}
                    </section>
                    <section className="panel gap-guide">
                      <h2>Use the gaps well.</h2>
                      <div className="gap-grid">
                        {[...SUBJECTS]
                          .filter((s) => state.dates[s.id])
                          .sort((a, b) =>
                            state.dates[a.id].localeCompare(state.dates[b.id]),
                          )
                          .map((s, i, sorted) => {
                            const prev = sorted[i - 1];
                            return (
                              <div key={s.id}>
                                <span
                                  className="dot"
                                  style={{ background: s.color }}
                                />
                                <strong>{s.short}</strong>
                                <span>
                                  {prev
                                    ? `${Math.max(0, daysBetween(state.dates[prev.id], state.dates[s.id]) - 1)} full gap days`
                                    : "First scheduled paper"}
                                </span>
                                <p>
                                  Practise past questions, use closed-book
                                  recall and revisit your error log.
                                </p>
                              </div>
                            );
                          })}
                      </div>
                      <p className="source-caption">
                        {session.id === "semester-4"
                          ? "The original fourth-semester routine is preserved from your uploaded TU notice."
                          : "Enter dates from your own semester’s official routine when it is announced."}{" "}
                        Shared prep capacity is one time pool within this exam
                        session, excluding each paper’s date.
                      </p>
                    </section>
                  </>
                ) : (
                  <div className="panel routine-empty-box">
                    <CalendarDays size={38} className="routine-empty-icon" />
                    <h2>No Exam Routine for Semester {session.semester}</h2>
                    <p>
                      Set up your exam routine by loading standard BCA Semester{" "}
                      {session.semester} subjects or creating custom papers.
                    </p>
                    <div className="routine-empty-buttons">
                      <button
                        type="button"
                        className="button primary"
                        onClick={() =>
                          handleLoadStandardSubjects(session.semester, "2025")
                        }
                      >
                        <Sparkles size={16} />
                        Load New 2025 BCA Semester {session.semester} Subjects
                      </button>
                      <button
                        type="button"
                        className="button soft"
                        onClick={() =>
                          handleLoadStandardSubjects(session.semester, "2018")
                        }
                      >
                        <Download size={15} />
                        Load Legacy 2018 Subjects
                      </button>
                      <button
                        type="button"
                        className="button outline"
                        onClick={() => setRoutineEditor(true)}
                      >
                        <CalendarDays size={16} />
                        Set Routine & Dates
                      </button>
                      <button
                        type="button"
                        className="button outline"
                        onClick={() => setSubjectEditor("new")}
                      >
                        <Plus size={16} />
                        Add Single Subject
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
            {view === "semesters" && (
              <>
                <div className="page-heading">
                  <div>
                    <div className="eyebrow">
                      ONE SPACE FOR ALL YOUR BCA SEMESTERS
                    </div>
                    <h1>
                      Every semester, organised<span>.</span>
                    </h1>
                    <p>
                      Keep your subjects, topics and exam plans together, with
                      separate progress for each session.
                    </p>
                  </div>
                  <button
                    className="button primary"
                    onClick={() => setSessionEditor("new")}
                  >
                    <Plus size={16} />
                    Add exam session
                  </button>
                </div>
                <div className="semester-grid">
                  {workspace.sessions.map((x) => {
                    const all = x.state.subjects.flatMap(allTopics),
                      ready = all.filter(
                        (t) => x.state.topics[t.id] === 2,
                      ).length,
                      dated = x.state.subjects.filter(
                        (s) => x.state.dates[s.id],
                      ).length;
                    return (
                      <article
                        key={x.id}
                        className={`panel semester-card ${x.id === workspace.activeSessionId ? "current-session" : ""}`}
                      >
                        <div className="section-head">
                          <span className="semester-icon">
                            <GraduationCap size={25} />
                          </span>
                          <span className="mini-badge">
                            {x.id === workspace.activeSessionId
                              ? "CURRENT"
                              : x.state.subjects.length
                                ? "READY TO PLAN"
                                : "DRAFT"}
                          </span>
                        </div>
                        <div className="eyebrow">SEMESTER {x.semester}</div>
                        <h2>{x.name}</h2>
                        <p>
                          {x.state.subjects.length} subjects · {dated} dates
                          added
                        </p>
                        <Meter
                          value={all.length ? (ready / all.length) * 100 : 0}
                        />
                        <span className="semester-progress">
                          {ready} / {all.length} topics ready
                        </span>
                        <div className="semester-actions">
                          <button
                            className="button primary"
                            aria-label={`Open ${x.name}`}
                            onClick={() => switchSession(x.id)}
                          >
                            Open planner
                            <ArrowRight size={14} />
                          </button>
                          <button
                            className="icon-button"
                            aria-label={`Edit ${x.name}`}
                            onClick={() => setSessionEditor(x)}
                          >
                            <Pencil size={16} />
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
                <section className="panel session-subjects">
                  <div className="section-head">
                    <div>
                      <span className="eyebrow">
                        CURRENT SESSION · SEMESTER {session.semester}
                      </span>
                      <h2>{session.name}</h2>
                      <p>
                        Add subjects from your syllabus. Dates and topics can be
                        added later.
                      </p>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: "0.5rem",
                        flexWrap: "wrap",
                      }}
                    >
                      {session.state.subjects.length === 0 &&
                        session.semester >= 1 &&
                        session.semester <= 8 && (
                          <>
                            <button
                              className="button outline"
                              type="button"
                              onClick={() => {
                                mutate((p) =>
                                  loadStandardSubjects(
                                    p,
                                    session.semester,
                                    "2025",
                                  ),
                                );
                                setNotice(
                                  `Loaded Semester ${session.semester} New 2025 TU BCA subjects.`,
                                );
                              }}
                            >
                              <Sparkles size={16} />
                              Load New 2025
                            </button>
                            <button
                              className="button soft"
                              type="button"
                              onClick={() => {
                                mutate((p) =>
                                  loadStandardSubjects(
                                    p,
                                    session.semester,
                                    "2018",
                                  ),
                                );
                                setNotice(
                                  `Loaded Semester ${session.semester} Legacy 2018 TU BCA subjects.`,
                                );
                              }}
                            >
                              <Download size={15} />
                              Load 2018 Legacy
                            </button>
                          </>
                        )}
                      <button
                        className="button outline"
                        onClick={() => setSubjectEditor("new")}
                      >
                        <Plus size={16} />
                        Add subject
                      </button>
                    </div>
                  </div>
                  {SUBJECTS.length ? (
                    <div className="managed-subjects">
                      {SUBJECTS.map((s) => (
                        <article key={s.id}>
                          <span
                            className="subject-initial"
                            style={{
                              color: s.color,
                              background: s.color + "15",
                            }}
                          >
                            {s.short}
                          </span>
                          <div>
                            <strong>{s.name}</strong>
                            <small>
                              {s.code || "No course code"} ·{" "}
                              {dateLabel(state.dates[s.id])} ·{" "}
                              {allTopics(s).length} topics
                            </small>
                          </div>
                          <button
                            className="text-button"
                            aria-label={`Edit ${s.name}`}
                            onClick={() => setSubjectEditor(s)}
                          >
                            <Pencil size={14} />
                            Edit
                          </button>
                          <button
                            className="icon-button"
                            aria-label={`Open ${s.name} topics`}
                            onClick={() => focusSubject(s.id)}
                          >
                            <ArrowUpRight size={18} />
                          </button>
                        </article>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-plan">
                      <BookOpen size={27} />
                      <h3>No subjects yet.</h3>
                      <p>
                        Your semester subjects and progress stay in their own
                        session. Add this semester’s subjects when you are
                        ready.
                      </p>
                    </div>
                  )}
                </section>
              </>
            )}
            {view === "papers" && (
              <PastPapers
                workspace={workspace}
                initialSubject={paperSubject}
                onBusy={setPaperBusy}
                onAnalyzePaper={(p) => setSelectedPaperForAi(p)}
                onExtractSyllabus={(p) => setSelectedSyllabusForAi(p)}
              />
            )}
            {view === "analytics" && (
              <Analytics
                workspace={workspace}
                today={today}
                onNavigateToToday={() => {
                  setDay(today);
                  setView("today");
                }}
                onNavigateToDay={(targetDay) => {
                  setDay(targetDay);
                  setView("today");
                }}
              />
            )}
          </fieldset>
          <footer className="page-footer">
            <span>
              <BookOpen size={14} />
              STUDY SPRINT
            </span>
            <span>Made for your next chapter.</span>
            <span>
              <LockKeyhole size={12} />
              Your private study space
            </span>
          </footer>
        </main>
      </div>
      <nav className="mobile-nav" aria-label="Mobile navigation">
        {[
          { id: "today", label: "My day", icon: LayoutDashboard },
          { id: "syllabus", label: "Syllabus", icon: ListChecks },
          { id: "routine", label: "Exams", icon: CalendarDays },
          { id: "analytics", label: "Progress", icon: BarChart3 },
          { id: "semesters", label: "Semesters", icon: GraduationCap },
          { id: "papers", label: "Papers", icon: Files },
        ].map((x) => (
          <button
            key={x.id}
            className={view === x.id ? "active" : ""}
            disabled={paperBusy}
            onClick={() => {
              if (x.id === "papers") setPaperSubject("");
              setView(x.id);
            }}
          >
            <x.icon size={20} />
            <span>{x.label}</span>
          </button>
        ))}
      </nav>
      {notice && (
        <div className="toast" role="status">
          <Check size={16} />
          {notice}
        </div>
      )}
      {settings && (
        <Dialog
          title="Make the planner yours"
          onClose={() => setSettings(false)}
        >
          <p className="dialog-description">
            Your progress stays saved when a subject is paused. Existing daily
            blocks are kept.
          </p>
          <fieldset disabled={!enabled}>
            <label className="form-label">
              Daily study budget
              <select
                aria-label="Daily study budget"
                value={state.dailyMinutes}
                onChange={(e) =>
                  mutate((p) => ({
                    ...p,
                    dailyMinutes: Number(e.target.value),
                  }))
                }
              >
                {[
                  60, 120, 180, 240, 300, 360, 420, 480, 540, 600, 660, 720,
                ].map((m) => (
                  <option value={m} key={m}>
                    {mins(m)} per day{m === 240 ? " · your original plan" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-label">
              Optional study on exam days
              <select
                aria-label="Exam-day study budget"
                value={state.examMinutes}
                onChange={(e) =>
                  mutate((p) => ({ ...p, examMinutes: Number(e.target.value) }))
                }
              >
                {[0, 30, 60, 90, 120, 180, 240].map((m) => (
                  <option value={m} key={m}>
                    {m === 0 ? "Rest day" : `${mins(m)} of light review`}
                  </option>
                ))}
              </select>
            </label>
            <div className="form-label">Subjects in this semester</div>
            <div className="settings-subjects">
              {SUBJECTS.map((s) => (
                <label key={s.id}>
                  <input
                    type="checkbox"
                    checked={state.selected.includes(s.id)}
                    onChange={() => toggleSelection(s.id)}
                  />
                  <span className="dot" style={{ background: s.color }} />
                  {s.name}
                </label>
              ))}
            </div>
          </fieldset>
          <button
            className="text-button"
            onClick={() => {
              setSettings(false);
              setSubjectEditor("new");
            }}
          >
            <Plus size={15} />
            Add subject to semester {session.semester}
          </button>
          <div
            className="bca-syllabus-selector-panel"
            style={{ marginTop: 14 }}
          >
            <div className="bca-syllabus-header">
              <span className="bca-syllabus-label">
                TU BCA Semester {session.semester} Curriculum Load
              </span>
            </div>
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
              <button
                type="button"
                className="button soft small"
                onClick={() => {
                  handleLoadStandardSubjects(session.semester, "2025");
                  setSettings(false);
                }}
              >
                <Sparkles size={14} />
                Load New 2025 Subjects
              </button>
              <button
                type="button"
                className="button soft small"
                onClick={() => {
                  handleLoadStandardSubjects(session.semester, "2018");
                  setSettings(false);
                }}
              >
                <Download size={14} />
                Load 2018 Legacy
              </button>
              <button
                type="button"
                className="button outline small"
                style={{ fontSize: "11px" }}
                onClick={() => {
                  if (
                    confirm(
                      `Replace all current subjects in Semester ${session.semester} with the New 2025 TU BCA syllabus?`,
                    )
                  ) {
                    handleLoadStandardSubjects(session.semester, "2025", true);
                    setSettings(false);
                  }
                }}
              >
                🔄 Reset to New 2025
              </button>
            </div>
          </div>
          <label className="backup-import text-button">
            <Upload size={15} />
            Import study-plan backup
            <input
              type="file"
              accept=".json,application/json"
              aria-label="Import study-plan backup"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                if (file.size > 2 * 1024 * 1024) {
                  setNotice("Choose a study-plan JSON backup up to 2 MB.");
                  return;
                }
                try {
                  const parsed = decodeWorkspace(JSON.parse(await file.text()));
                  setSettings(false);
                  setImported(parsed);
                } catch {
                  setNotice("That file is not a valid Study Sprint backup.");
                }
              }}
            />
          </label>
          <button className="text-button settings-signout" onClick={signOut}>
            <LogOut size={15} />
            Sign out of Google session
          </button>
          <div className="dialog-footer">
            <button className="text-button" onClick={exportPlan}>
              <Download size={15} />
              Study-plan backup
            </button>
            <button
              className="button primary"
              onClick={() => setSettings(false)}
            >
              Done
              <Check size={16} />
            </button>
          </div>
        </Dialog>
      )}
      {editor && (
        <Dialog
          title={
            blocks.some((b) => b.id === editor.id)
              ? "Edit study block"
              : "Add study block"
          }
          onClose={() => setEditor(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const others = blocks.filter((b) => b.id !== editor.id);
              const total =
                others.reduce((n, b) => n + b.minutes, 0) + editor.minutes;
              if (total > budget) {
                setNotice(
                  `This day has a ${mins(budget)} budget. Shorten a block first.`,
                );
                return;
              }
              if (!editor.title.trim()) {
                setNotice("Give this block a topic first.");
                return;
              }
              const saved = { ...editor, title: editor.title.trim() };
              setBlocks(
                blocks.some((b) => b.id === editor.id)
                  ? blocks.map((b) => (b.id === editor.id ? saved : b))
                  : [...blocks, saved],
              );
              setEditor(null);
            }}
          >
            <label className="form-label">
              Subject
              <select
                aria-label="Block subject"
                value={editor.subject}
                onChange={(e) =>
                  setEditor({ ...editor, subject: e.target.value })
                }
              >
                {SUBJECTS.filter(
                  (s) =>
                    state.selected.includes(s.id) || s.id === editor.subject,
                ).map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-label">
              What will you work on?
              <input
                autoFocus
                aria-label="Block topic"
                required
                maxLength={200}
                placeholder="e.g. Solve Round Robin scheduling questions"
                value={editor.title}
                onChange={(e) =>
                  setEditor({ ...editor, title: e.target.value })
                }
              />
            </label>
            <div className="form-row">
              <label className="form-label">
                Duration
                <select
                  aria-label="Block duration"
                  value={editor.minutes}
                  onChange={(e) =>
                    setEditor({ ...editor, minutes: Number(e.target.value) })
                  }
                >
                  {Array.from(
                    {
                      length: Math.min(
                        48,
                        Math.max(12, Math.ceil(editor.minutes / 15)),
                      ),
                    },
                    (_, i) => (i + 1) * 15,
                  ).map((m) => (
                    <option key={m} value={m}>
                      {m} minutes
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-label">
                Study mode
                <select
                  aria-label="Block study mode"
                  value={editor.kind}
                  onChange={(e) =>
                    setEditor({
                      ...editor,
                      kind: e.target.value,
                    })
                  }
                >
                  {["Learn", "Practise", "Recall", "Past paper"].map((k) => (
                    <option key={k}>{k}</option>
                  ))}
                </select>
              </label>
            </div>
            <p className="form-hint">
              {mins(
                Math.max(
                  0,
                  budget -
                    blocks
                      .filter((b) => b.id !== editor.id)
                      .reduce((n, b) => n + b.minutes, 0),
                ),
              )}{" "}
              available for this block.
            </p>
            <div className="dialog-footer">
              {blocks.some((b) => b.id === editor.id) ? (
                <button
                  type="button"
                  className="text-button danger"
                  onClick={() => {
                    setBlocks(blocks.filter((b) => b.id !== editor.id));
                    setEditor(null);
                  }}
                >
                  <Trash2 size={15} />
                  Delete block
                </button>
              ) : (
                <span />
              )}
              <button className="button primary" type="submit">
                Save block
                <Check size={16} />
              </button>
            </div>
          </form>
        </Dialog>
      )}
      {imported && (
        <Dialog
          title="Import your study-plan backup?"
          onClose={() => setImported(null)}
        >
          <p className="dialog-description">
            This backup contains {imported.sessions.length} exam sessions.
            Importing replaces the study plans in this Google account, including
            its current topic progress and daily blocks. Your uploaded question
            papers are kept.
          </p>
          <p className="form-hint">
            Download the current study-plan backup first if you want to keep a
            copy.
          </p>
          <div className="dialog-footer">
            <button
              className="button outline"
              onClick={() => setImported(null)}
            >
              Cancel
            </button>
            <button
              className="button primary"
              onClick={() => {
                mutateWorkspace(() => imported);
                setImported(null);
                setSettings(false);
                setView("today");
                setNotice(
                  "Study-plan backup imported. Wait for changes to finish saving.",
                );
              }}
            >
              Replace study plans
              <Check size={16} />
            </button>
          </div>
        </Dialog>
      )}
      {subjectEditor && (
        <SubjectDialog
          semester={session.semester}
          subject={subjectEditor === "new" ? undefined : subjectEditor}
          date={subjectEditor === "new" ? "" : state.dates[subjectEditor.id]}
          target={
            subjectEditor === "new"
              ? undefined
              : state.targets?.[subjectEditor.id]
          }
          onClose={() => setSubjectEditor(null)}
          onSave={(subject, targetScore) => {
            if (subjectEditor === "new" && state.subjects.length >= 30) {
              setNotice("Keep up to 30 subjects in one exam session.");
              return;
            }
            mutate((p) => {
              const nextTargets = { ...p.targets };
              if (targetScore !== undefined) {
                nextTargets[subject.id] = targetScore;
              } else if (subjectEditor !== "new") {
                delete nextTargets[subject.id];
              }
              return subjectEditor === "new"
                ? addSubject(p, subject, targetScore)
                : {
                    ...p,
                    subjects: p.subjects.map((x) =>
                      x.id === subject.id ? subject : x,
                    ),
                    dates: { ...p.dates, [subject.id]: subject.date },
                    targets: nextTargets,
                  };
            });
            setActive(subject.id);
            setSubjectEditor(null);
            setNotice("Subject saved to this exam session.");
          }}
        />
      )}
      {targetEditor && (
        <TargetDialog
          subjects={SUBJECTS}
          targets={state.targets || {}}
          mocks={state.mocks}
          onClose={() => setTargetEditor(false)}
          onSave={(newTargets) => {
            mutate((p) => ({
              ...p,
              targets: newTargets,
            }));
            setTargetEditor(false);
            setNotice("Subject target scores updated.");
          }}
        />
      )}
      {sessionEditor && (
        <SessionDialog
          session={sessionEditor === "new" ? undefined : sessionEditor}
          onClose={() => setSessionEditor(null)}
          onSave={(data) => {
            if (sessionEditor === "new" && workspace.sessions.length >= 20) {
              setNotice("You can keep up to 20 exam sessions.");
              return;
            }
            const id = sessionEditor === "new" ? newId() : sessionEditor.id;
            mutateWorkspace((w) => ({
              ...w,
              activeSessionId: id,
              sessions:
                sessionEditor === "new"
                  ? [
                      ...w.sessions,
                      {
                        ...data,
                        id,
                        state: loadStandardSubjects(
                          emptyState(),
                          data.semester,
                          data.curriculumVersion || "2025",
                        ),
                      },
                    ]
                  : w.sessions.map((x) =>
                      x.id === id ? { ...x, ...data } : x,
                    ),
            }));
            setSessionEditor(null);
            setView("semesters");
            setNotice("Exam session saved.");
          }}
        />
      )}
      {routineEditor && (
        <RoutineDialog
          session={session}
          state={state}
          onClose={() => setRoutineEditor(false)}
          onSave={handleSaveRoutine}
          onLoadStandard={handleLoadStandardSubjects}
        />
      )}
      {topicEditor && activeSubject && (
        <TopicDialog
          subject={activeSubject}
          onClose={() => setTopicEditor(false)}
          onSave={(unit, title, high) => {
            const existing = activeSubject.units.find((u) => u.title === unit);
            if (
              (existing && existing.topics.length >= 100) ||
              (!existing && activeSubject.units.length >= 30) ||
              state.subjects.flatMap(allTopics).length >= 1500
            ) {
              setNotice("This syllabus has reached its topic or unit limit.");
              return;
            }
            const topic = { id: newId(), title, high };
            mutate((p) => ({
              ...p,
              subjects: p.subjects.map((x) => {
                if (x.id !== activeSubject.id) return x;
                const exists = x.units.some((u) => u.title === unit);
                return {
                  ...x,
                  units: exists
                    ? x.units.map((u) =>
                        u.title === unit
                          ? { ...u, topics: [...u.topics, topic] }
                          : u,
                      )
                    : [...x.units, { title: unit, topics: [topic] }],
                };
              }),
            }));
            setTopicEditor(false);
            setFilter("");
            setOnlyOpen(false);
            setNotice("Topic added to this subject.");
          }}
        />
      )}
      {replace && (
        <Dialog title="Build a fresh plan?" onClose={() => setReplace(false)}>
          <p className="dialog-description">
            This replaces all blocks for {dateLabel(day)}, including completed
            blocks. The new plan uses your current priorities and next exam.
          </p>
          <div className="dialog-footer">
            <button
              className="button outline"
              onClick={() => setReplace(false)}
            >
              Keep my plan
            </button>
            <button className="button primary" onClick={makePlan}>
              Replace day’s plan
            </button>
          </div>
        </Dialog>
      )}
      <AiCopilot
        workspace={workspace}
        activeView={view}
        todayDate={today}
        selectedPaper={selectedPaperForAi}
        onClearSelectedPaper={() => setSelectedPaperForAi(null)}
        selectedSyllabusPaper={selectedSyllabusForAi}
        onClearSelectedSyllabusPaper={() => setSelectedSyllabusForAi(null)}
        onApplyPlan={handleApplyAiPlan}
        onApplySyllabus={handleApplyAiSyllabus}
        onApplyRoutine={(dates, examTime) =>
          handleSaveRoutine(dates, examTime || "")
        }
      />
    </div>
  );
}
function SubjectCard({ s, state, today, open, edit, setPriority }) {
  const counts = subjectReadiness(s, state);
  const remaining = state.dates[s.id]
    ? daysBetween(today, state.dates[s.id])
    : Infinity;
  return (
    <article className="panel subject-card">
      <div className="section-head">
        <span
          className="subject-initial"
          style={{ color: s.color, background: s.color + "15" }}
        >
          {s.short}
        </span>
        <span className="subject-code">{s.code}</span>
      </div>
      <button className="subject-open" onClick={open}>
        <h3>{s.name}</h3>
        <ArrowUpRight size={16} />
      </button>
      <p>
        {bsLabel(state.dates[s.id])} <span>·</span>{" "}
        {!state.dates[s.id]
          ? "Unscheduled"
          : remaining < 0
            ? "Finished"
            : remaining === 0
              ? "Today"
              : `${remaining} days left`}
      </p>
      <Meter value={coverage(s, state) * 100} color={s.color} />
      <div className="subject-progress">
        <span>
          {counts.ready} / {counts.total} ready
        </span>
        <strong>{Math.round(coverage(s, state) * 100)}%</strong>
      </div>
      <div className="subject-readiness-row" aria-label={`${s.name} topic readiness`}>
        <span>
          <i className="status-dot red" />
          {counts.unread} unread
        </span>
        <span>
          <i className="status-dot yellow" />
          {counts.revising} revising
        </span>
        <span>
          <i className="status-dot green" />
          {counts.ready} ready
        </span>
      </div>
      <label className="priority-select">
        Priority
        <select
          aria-label={`${s.name} priority`}
          value={state.priorities[s.id]}
          onChange={(e) => setPriority(Number(e.target.value))}
        >
          <option value={1}>Normal</option>
          <option value={2}>Extra attention</option>
          <option value={3}>Focus</option>
        </select>
      </label>
      <button className="text-button edit-subject-link" onClick={edit}>
        <Pencil size={12} />
        Edit subject
      </button>
    </article>
  );
}
function SubjectDialog({ semester, subject, date, target, onClose, onSave }) {
  const [name, setName] = useState(subject?.name || ""),
    [code, setCode] = useState(subject?.code || ""),
    [short, setShort] = useState(subject?.short || ""),
    [examDate, setExamDate] = useState(date),
    [targetVal, setTargetVal] = useState(
      target !== undefined ? String(target) : "",
    ),
    [color, setColor] = useState(subject?.color || "#49734f"),
    [topics, setTopics] = useState(""),
    [formError, setFormError] = useState("");
  const [curriculumVersion, setCurriculumVersion] = useState("2025");
  const activeOptions = semester
    ? (curriculumVersion === "2025"
        ? BCA_CURRICULUM_2025
        : BCA_CURRICULUM_2018
      ).filter((b) => b.semester === semester)
    : [];
  const allCurriculumOptions = semester
    ? BCA_CURRICULUM.filter((b) => b.semester === semester)
    : [];
  return (
    <Dialog
      title={subject ? "Edit subject" : "Add a subject"}
      onClose={onClose}
    >
      <p className="dialog-description">
        Use the subject name from your semester’s syllabus. You can leave the
        date blank until the exam routine is announced.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const topicNames = topics
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean);
          if (!name.trim()) {
            setFormError("Enter a subject name.");
            return;
          }
          if (
            topicNames.length > 100 ||
            topicNames.some((x) => x.length > 200)
          ) {
            setFormError(
              "Add up to 100 topics, with a maximum of 200 characters each.",
            );
            return;
          }
          const parsedTarget =
            targetVal.trim() === "" ? undefined : Number(targetVal.trim());
          if (
            parsedTarget !== undefined &&
            (!Number.isInteger(parsedTarget) ||
              parsedTarget < 1 ||
              parsedTarget > 60)
          ) {
            setFormError(
              "Target score must be a whole number between 1 and 60.",
            );
            return;
          }
          onSave(
            {
              id: subject?.id || newId(),
              name: name.trim(),
              code: code.trim(),
              short:
                short.trim() ||
                name
                  .trim()
                  .split(/\s+/)
                  .map((x) => x[0])
                  .join("")
                  .slice(0, 8)
                  .toUpperCase(),
              date: examDate,
              color,
              units:
                subject?.units ||
                (topicNames.length
                  ? [
                      {
                        title: "My syllabus",
                        topics: topicNames.map((title) => ({
                          id: newId(),
                          title,
                          high: false,
                        })),
                      },
                    ]
                  : []),
            },
            parsedTarget,
          );
        }}
      >
        {semester && (
          <div className="bca-syllabus-selector-panel">
            <div className="bca-syllabus-header">
              <span className="bca-syllabus-label">
                TU BCA Suggestions (Sem {semester}):
              </span>
              <div className="bca-version-pills">
                <button
                  type="button"
                  className={`bca-pill-btn ${curriculumVersion === "2025" ? "active" : ""}`}
                  onClick={() => setCurriculumVersion("2025")}
                >
                  ✨ New 2025 (2082+)
                </button>
                <button
                  type="button"
                  className={`bca-pill-btn ${curriculumVersion === "2018" ? "active" : ""}`}
                  onClick={() => setCurriculumVersion("2018")}
                >
                  Legacy 2018
                </button>
              </div>
            </div>
            {activeOptions.length > 0 && (
              <div className="bca-subject-quick-chips">
                {activeOptions.map((item) => (
                  <button
                    key={`${item.version}-${item.code}`}
                    type="button"
                    className={`bca-quick-chip ${code === item.code ? "selected" : ""}`}
                    onClick={() => {
                      setName(item.name);
                      setCode(item.code);
                      setShort(item.short);
                    }}
                    title={`Click to fill ${item.name} (${item.code})`}
                  >
                    + {item.code}: {item.name}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <label className="form-label">
          Subject name
          <input
            aria-label="Subject name"
            list={
              allCurriculumOptions.length ? "suggested-bca-subjects" : undefined
            }
            required
            maxLength={100}
            placeholder="Enter your subject name"
            value={name}
            onChange={(e) => {
              const val = e.target.value;
              setName(val);
              const match = allCurriculumOptions.find(
                (b) =>
                  b.name.toLowerCase() === val.trim().toLowerCase() ||
                  b.code.toLowerCase() === val.trim().toLowerCase(),
              );
              if (match) {
                if (!code) setCode(match.code);
                if (!short) setShort(match.short);
              }
            }}
          />
          {allCurriculumOptions.length > 0 && (
            <datalist id="suggested-bca-subjects">
              {allCurriculumOptions.map((b) => (
                <option key={`${b.version}-${b.code}`} value={b.name}>
                  {b.code} · {b.name} (
                  {b.version === "2025" ? "New 2025" : "Legacy 2018"})
                </option>
              ))}
            </datalist>
          )}
        </label>
        <div className="form-row">
          <label className="form-label">
            Course code (optional)
            <input
              aria-label="Course code"
              maxLength={30}
              placeholder="From your syllabus"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </label>
          <label className="form-label">
            Short label (optional)
            <input
              aria-label="Short subject label"
              maxLength={12}
              placeholder="e.g. CN"
              value={short}
              onChange={(e) => setShort(e.target.value)}
            />
          </label>
        </div>
        <div className="form-row">
          <label className="form-label">
            Exam date (AD, optional)
            <input
              aria-label="Subject exam date"
              type="date"
              min="2020-01-01"
              max="2099-12-31"
              value={examDate}
              onInput={(e) => {
                if (!e.currentTarget.value || e.currentTarget.validity.valid)
                  setExamDate(e.currentTarget.value);
              }}
            />
          </label>
          <label className="form-label">
            Target score / 60 (optional, default 45)
            <input
              aria-label="Target score"
              type="number"
              min={1}
              max={60}
              placeholder="45"
              value={targetVal}
              onChange={(e) => setTargetVal(e.target.value)}
            />
          </label>
          <label className="form-label color-label">
            Subject colour
            <input
              aria-label="Subject colour"
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
            />
          </label>
        </div>
        {!subject && (
          <label className="form-label">
            Topics (optional, one per line)
            <textarea
              aria-label="Subject topics"
              rows={5}
              maxLength={20000}
              placeholder={
                "Paste topics from your syllabus.\nYou can add more topics later."
              }
              value={topics}
              onChange={(e) => setTopics(e.target.value)}
            />
          </label>
        )}
        {subject && (
          <p className="form-hint">
            Your existing topics, readiness and study blocks are preserved. Add
            more topics in Syllabus tracker.
          </p>
        )}
        {formError && (
          <p className="form-error" role="alert">
            {formError}
          </p>
        )}
        <div className="dialog-footer">
          <button className="button outline" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" type="submit">
            Save subject
            <Check size={16} />
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function TargetDialog({ subjects, targets, mocks, onClose, onSave }) {
  const [draft, setDraft] = useState({
    ...targets,
  });
  const [error, setError] = useState("");
  const hasAnyCustom = Object.keys(draft).length > 0;
  function handleResetAll() {
    setDraft({});
    setError("");
  }
  function handleResetSubject(id) {
    setDraft((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }
  function handleSetSubjectTarget(id, valStr) {
    if (valStr.trim() === "") {
      handleResetSubject(id);
      return;
    }
    const val = Number(valStr);
    if (!Number.isInteger(val) || val < 1 || val > 60) {
      setError("Target scores must be whole numbers between 1 and 60.");
      return;
    }
    setError("");
    setDraft((prev) => ({
      ...prev,
      [id]: val,
    }));
  }
  function handleSubmit(e) {
    e.preventDefault();
    for (const score of Object.values(draft)) {
      if (
        score !== undefined &&
        (!Number.isInteger(score) || score < 1 || score > 60)
      ) {
        setError("All target scores must be between 1 and 60.");
        return;
      }
    }
    onSave(draft);
  }
  return (
    <Dialog title="Subject Target Scores" onClose={onClose}>
      <p className="dialog-description">
        Set your target board exam marks (out of 60) for each subject in this
        semester. The default goal is {DEFAULT_TARGET}/60.
      </p>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginTop: 12,
        }}
      >
        <span style={{ fontSize: 12, color: "var(--muted, #6B625B)" }}>
          {hasAnyCustom
            ? "Custom targets are set"
            : `All subjects use default target (${DEFAULT_TARGET}/60)`}
        </span>
        {hasAnyCustom && (
          <button
            type="button"
            className="text-button"
            onClick={handleResetAll}
            title={`Reset all subject targets to default ${DEFAULT_TARGET}`}
            style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
          >
            <RotateCcw size={12} />
            Reset all to {DEFAULT_TARGET}
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="targets-list">
          {subjects.map((s) => {
            const isCustom =
              draft[s.id] !== undefined && draft[s.id] !== DEFAULT_TARGET;
            const mock = mocks[s.id];
            return (
              <div key={s.id} className="target-row">
                <div className="target-info">
                  <div
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      backgroundColor: s.color || "#49734f",
                      flexShrink: 0,
                    }}
                  />
                  <div>
                    <strong>{s.name}</strong>
                    <small>
                      {s.code ? `${s.code} · ` : ""}
                      {mock !== undefined
                        ? `Latest mock: ${mock}/60`
                        : "No mock score yet"}
                    </small>
                  </div>
                </div>
                <div className="target-inputs">
                  <label className="target-input-label">
                    Target:
                    <input
                      aria-label={`Target score for ${s.name}`}
                      type="number"
                      min={1}
                      max={60}
                      step={1}
                      value={draft[s.id] ?? ""}
                      placeholder={String(DEFAULT_TARGET)}
                      onChange={(e) =>
                        handleSetSubjectTarget(s.id, e.target.value)
                      }
                    />
                    / 60
                  </label>
                  {isCustom && (
                    <button
                      type="button"
                      className="icon-button"
                      title={`Reset ${s.name} target to default (${DEFAULT_TARGET})`}
                      aria-label={`Reset ${s.name} target to default`}
                      onClick={() => handleResetSubject(s.id)}
                    >
                      <RotateCcw size={14} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="dialog-footer">
          <button className="button outline" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" type="submit">
            Save targets
            <Check size={16} />
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function SessionDialog({ session, onClose, onSave }) {
  const [semester, setSemester] = useState(session?.semester || 1),
    [name, setName] = useState(session?.name || "Semester 1 · Board exams"),
    [curriculumVersion, setCurriculumVersion] = useState(
      session?.curriculumVersion || "2025",
    ),
    [examTime, setExamTime] = useState(
      session?.examTime === "Time not announced" ? "" : session?.examTime || "",
    );
  return (
    <Dialog
      title={session ? "Edit exam session" : "Add an exam session"}
      onClose={onClose}
    >
      <p className="dialog-description">
        Use a new session for a later board exam or a resit. Subjects, topic
        progress and daily plans stay separate.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim())
            onSave({
              semester,
              name: name.trim(),
              curriculumVersion,
              examTime: examTime.trim() || "Time not announced",
            });
        }}
      >
        <label className="form-label">
          Semester
          <select
            aria-label="Session semester"
            value={semester}
            onChange={(e) => {
              const n = Number(e.target.value);
              setSemester(n);
              setName(`Semester ${n} · Board exams`);
            }}
          >
            {SEMESTERS.map((n) => (
              <option key={n} value={n}>
                Semester {n}
              </option>
            ))}
          </select>
        </label>
        <label className="form-label">
          Syllabus / Curriculum version
          <select
            aria-label="Syllabus version"
            value={curriculumVersion}
            onChange={(e) => setCurriculumVersion(e.target.value)}
          >
            <option value="2025">
              ✨ New 2025 Syllabus (TU FoHSS 2082 BS+ / 2024–2025 batch)
            </option>
            <option value="2018">
              📚 Legacy 2018 Syllabus (TU FoHSS 2074–2081 BS)
            </option>
          </select>
        </label>
        <label className="form-label">
          Session name
          <input
            aria-label="Session name"
            required
            maxLength={100}
            placeholder="e.g. Semester 5 · Board exams 2084"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="form-label">
          Exam time (optional)
          <input
            aria-label="Session exam time"
            maxLength={60}
            placeholder="e.g. 12:00–3:00 PM, Nepal time"
            value={examTime}
            onChange={(e) => setExamTime(e.target.value)}
          />
        </label>
        <div className="dialog-footer">
          <button className="button outline" type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" type="submit">
            Save session
            <Check size={16} />
          </button>
        </div>
      </form>
    </Dialog>
  );
}
function RoutineDialog({ session, state, onClose, onSave, onLoadStandard }) {
  const [curriculumVersion, setCurriculumVersion] = useState(
    session.curriculumVersion || "2025",
  );
  const [examTime, setExamTime] = useState(
    session.examTime === "Time not announced" ? "" : session.examTime,
  );
  const [dates, setDates] = useState({
    ...state.dates,
  });
  const firstFoundDate = state.subjects.find((s) => state.dates[s.id])
    ? state.dates[state.subjects.find((s) => state.dates[s.id]).id]
    : "";
  const [startDate, setStartDate] = useState(firstFoundDate);
  const [gapDays, setGapDays] = useState(2);
  const [extraSubjects, setExtraSubjects] = useState([]);
  const [showAddCustom, setShowAddCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customCode, setCustomCode] = useState("");
  const [customShort, setCustomShort] = useState("");
  const [customDate, setCustomDate] = useState("");
  const allSubjects = [...state.subjects, ...extraSubjects];
  const standardList = (
    curriculumVersion === "2025" ? BCA_CURRICULUM_2025 : BCA_CURRICULUM_2018
  ).filter((b) => b.semester === session.semester);
  const existingCodes = new Set(
    allSubjects.map((s) => s.code.trim().toUpperCase().replace(/\s+/g, "")),
  );
  const missingCount = standardList.filter(
    (b) => !existingCodes.has(b.code.trim().toUpperCase().replace(/\s+/g, "")),
  ).length;
  const handleAutoSchedule = () => {
    if (!startDate) return;
    const nextDates = { ...dates };
    let current = startDate;
    for (let i = 0; i < allSubjects.length; i++) {
      const s = allSubjects[i];
      nextDates[s.id] = current;
      current = addDays(current, gapDays + 1);
    }
    setDates(nextDates);
  };
  const handleAddCustom = (e) => {
    e.preventDefault();
    if (!customName.trim() || !customCode.trim()) return;
    const id = `custom-${newId()}`;
    const newSub = {
      id,
      name: customName.trim(),
      code: customCode.trim().toUpperCase(),
      short:
        customShort.trim().toUpperCase() ||
        customCode.trim().slice(0, 4).toUpperCase(),
      date: customDate,
      color: "#4c7d9f",
      units: [],
    };
    setExtraSubjects((prev) => [...prev, newSub]);
    if (customDate) {
      setDates((prev) => ({ ...prev, [id]: customDate }));
    }
    setCustomName("");
    setCustomCode("");
    setCustomShort("");
    setCustomDate("");
    setShowAddCustom(false);
  };
  return (
    <Dialog
      title={`Exam Routine · Semester ${session.semester}`}
      onClose={onClose}
    >
      <p className="dialog-description">
        Manage exam dates and timing for Semester {session.semester}. You can
        enter dates individually or use the auto-schedule helper.
      </p>
      <div className="routine-dialog-content">
        <label className="form-label">
          Daily Exam Timing
          <input
            type="text"
            placeholder="e.g. 12:00 PM – 3:00 PM or 7:00 AM – 10:00 AM"
            value={examTime}
            onChange={(e) => setExamTime(e.target.value)}
          />
        </label>

        <div
          className="bca-syllabus-selector-panel"
          style={{ marginTop: 8, marginBottom: 14 }}
        >
          <div className="bca-syllabus-header">
            <span className="bca-syllabus-label">
              Semester {session.semester} Syllabus Structure:
            </span>
            <div className="bca-version-pills">
              <button
                type="button"
                className={`bca-pill-btn ${curriculumVersion === "2025" ? "active" : ""}`}
                onClick={() => setCurriculumVersion("2025")}
              >
                ✨ New 2025 (2082+)
              </button>
              <button
                type="button"
                className={`bca-pill-btn ${curriculumVersion === "2018" ? "active" : ""}`}
                onClick={() => setCurriculumVersion("2018")}
              >
                Legacy 2018
              </button>
            </div>
          </div>
          {missingCount > 0 ? (
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 10,
                flexWrap: "wrap",
                marginTop: 6,
              }}
            >
              <span
                style={{ fontSize: "12px", color: "var(--muted, #6B625B)" }}
              >
                {missingCount} standard{" "}
                {curriculumVersion === "2025" ? "New 2025" : "Legacy 2018"}{" "}
                subject(s) not yet loaded in this session.
              </span>
              <button
                type="button"
                className="button soft small"
                onClick={() => {
                  onLoadStandard(session.semester, curriculumVersion);
                  onClose();
                }}
              >
                <Download size={14} />
                Load {curriculumVersion === "2025" ? "New 2025" : "2018"}{" "}
                Subjects
              </button>
            </div>
          ) : (
            <div
              style={{
                fontSize: "12px",
                color: "var(--sage, #5C7A67)",
                marginTop: 4,
              }}
            >
              ✓ All {curriculumVersion === "2025" ? "New 2025" : "Legacy 2018"}{" "}
              standard subjects are in this routine.
            </div>
          )}
        </div>

        {allSubjects.length > 0 && (
          <div className="panel routine-auto-panel">
            <div className="routine-auto-header">
              <Sparkles size={16} />
              <strong>Quick Auto-Schedule with Gap Days</strong>
            </div>
            <p className="dialog-description" style={{ marginBottom: 8 }}>
              Select your first exam date and standard gap days to automatically
              calculate the full routine.
            </p>
            <div className="routine-auto-row">
              <label>
                First exam date
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </label>
              <label>
                Gap days
                <select
                  value={gapDays}
                  onChange={(e) => setGapDays(Number(e.target.value))}
                >
                  <option value={1}>1 Gap Day</option>
                  <option value={2}>2 Gap Days (Standard TU)</option>
                  <option value={3}>3 Gap Days</option>
                  <option value={4}>4 Gap Days</option>
                </select>
              </label>
              <button
                type="button"
                className="button outline"
                disabled={!startDate}
                onClick={handleAutoSchedule}
              >
                Auto-Fill Dates
              </button>
            </div>
          </div>
        )}

        <div className="routine-table-container">
          <table className="routine-edit-table">
            <thead>
              <tr>
                <th>Subject</th>
                <th>Course Code</th>
                <th>Exam Date</th>
                <th>Shortcut</th>
              </tr>
            </thead>
            <tbody>
              {allSubjects.map((sub, idx) => {
                const prev = allSubjects[idx - 1];
                const prevDate = prev ? dates[prev.id] : "";
                return (
                  <tr key={sub.id}>
                    <td>
                      <div className="routine-edit-sub-name">
                        <span
                          className="dot"
                          style={{ background: sub.color }}
                        />
                        <div>
                          <strong>{sub.name}</strong>
                          <small style={{ marginLeft: 4 }}>({sub.short})</small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="subject-code-tag">{sub.code}</span>
                    </td>
                    <td>
                      <input
                        type="date"
                        className="routine-date-input"
                        value={dates[sub.id] || ""}
                        onChange={(e) =>
                          setDates((prev) => ({
                            ...prev,
                            [sub.id]: e.target.value,
                          }))
                        }
                      />
                    </td>
                    <td>
                      {prevDate && (
                        <button
                          type="button"
                          className="button text-button small"
                          title="Schedule 3 days after previous paper"
                          onClick={() =>
                            setDates((prev) => ({
                              ...prev,
                              [sub.id]: addDays(prevDate, 3),
                            }))
                          }
                        >
                          +3d from prev
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {showAddCustom ? (
          <form
            onSubmit={handleAddCustom}
            className="panel routine-add-sub-box"
          >
            <h4>Add Custom / Elective / Back Paper</h4>
            <div className="routine-add-grid">
              <label>
                Subject Name
                <input
                  required
                  placeholder="e.g. Cyber Law & Ethics"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                />
              </label>
              <label>
                Course Code
                <input
                  required
                  placeholder="e.g. CACS401"
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                />
              </label>
              <label>
                Short Tag
                <input
                  placeholder="e.g. LAW"
                  value={customShort}
                  onChange={(e) => setCustomShort(e.target.value)}
                />
              </label>
              <label>
                Exam Date
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                />
              </label>
            </div>
            <div className="dialog-footer" style={{ marginTop: 8 }}>
              <button
                type="button"
                className="button outline small"
                onClick={() => setShowAddCustom(false)}
              >
                Cancel
              </button>
              <button type="submit" className="button primary small">
                Add Subject to Routine
              </button>
            </div>
          </form>
        ) : (
          <button
            type="button"
            className="text-button"
            style={{ marginTop: 8 }}
            onClick={() => setShowAddCustom(true)}
          >
            <Plus size={15} />
            Add elective, back paper, or custom subject
          </button>
        )}
      </div>

      <div className="dialog-footer">
        <button type="button" className="button outline" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="button primary"
          onClick={() =>
            onSave(
              dates,
              examTime.trim() || "Time not announced",
              extraSubjects,
            )
          }
        >
          <Check size={16} />
          Save Routine
        </button>
      </div>
    </Dialog>
  );
}
function TopicDialog({ subject, onClose, onSave }) {
  const [unit, setUnit] = useState(subject.units[0]?.title || "Unit 1"),
    [title, setTitle] = useState(""),
    [high, setHigh] = useState(false);
  return (
    <Dialog title={`Add a topic · ${subject.short}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (unit.trim() && title.trim())
            onSave(unit.trim(), title.trim(), high);
        }}
      >
        <label className="form-label">
          Unit / chapter
          <input
            aria-label="Topic unit"
            list="topic-units"
            required
            maxLength={100}
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
          />
          <datalist id="topic-units">
            {subject.units.map((u) => (
              <option key={u.title} value={u.title} />
            ))}
          </datalist>
        </label>
        <label className="form-label">
          Topic name
          <input
            aria-label="New topic name"
            required
            maxLength={200}
            placeholder="Enter a topic from your syllabus"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={high}
            onChange={(e) => setHigh(e.target.checked)}
          />
          Core revision priority
        </label>
        <div className="dialog-footer">
          <button type="button" className="button outline" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" type="submit">
            Add topic
            <Plus size={16} />
          </button>
        </div>
      </form>
    </Dialog>
  );
}
