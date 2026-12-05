"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import {
  Clock,
  CheckCircle2,
  TrendingUp,
  Calendar,
  Flame,
  ArrowRight,
  BookOpen,
  PieChart as PieIcon,
  Award,
} from "lucide-react";
import {
  activeSession,
  addDays,
  allTopics,
  coverage,
  dateLabel,
  bsLabel,
  daysBetween,
  type WorkspaceState,
  type Block,
  type Subject,
} from "../lib/planner";

type Props = {
  workspace: WorkspaceState;
  today: string;
  onNavigateToToday: () => void;
  onNavigateToDay: (day: string) => void;
};

type RangeOption = "7d" | "14d" | "week";

type CustomTooltipProps = {
  active?: boolean;
  payload?: Array<{
    name: string;
    value: number;
    color: string;
    dataKey: string;
  }>;
  label?: string | number;
  dataPoint?: {
    date: string;
    dayLabel: string;
    plannedMins: number;
    completedMins: number;
    totalBlocks: number;
    doneBlocks: number;
    isToday: boolean;
  };
};

function CustomTooltip({ active, payload, dataPoint }: CustomTooltipProps) {
  if (!active || !payload || !payload.length || !dataPoint) return null;

  const pct =
    dataPoint.plannedMins > 0
      ? Math.round((dataPoint.completedMins / dataPoint.plannedMins) * 100)
      : dataPoint.completedMins > 0
        ? 100
        : 0;

  return (
    <div className="analytics-tooltip">
      <div className="analytics-tooltip-header">
        <strong>{dataPoint.dayLabel}</strong>
        {dataPoint.isToday && <span className="tooltip-badge">Today</span>}
      </div>
      <div className="analytics-tooltip-sub">
        {dateLabel(dataPoint.date, true)} · {bsLabel(dataPoint.date)}
      </div>
      <div className="analytics-tooltip-body">
        <div className="tooltip-row completed">
          <span className="dot" style={{ background: "#C86446" }} />
          <span>Completed:</span>
          <strong>
            {Math.floor(dataPoint.completedMins / 60)}h{" "}
            {dataPoint.completedMins % 60}m
          </strong>
        </div>
        <div className="tooltip-row planned">
          <span className="dot" style={{ background: "#8C8279" }} />
          <span>Planned:</span>
          <strong>
            {Math.floor(dataPoint.plannedMins / 60)}h{" "}
            {dataPoint.plannedMins % 60}m
          </strong>
        </div>
        <div className="tooltip-divider" />
        <div className="tooltip-row meta">
          <span>Adherence:</span>
          <strong style={{ color: pct >= 100 ? "#C86446" : "#26211D" }}>
            {pct}%
          </strong>
        </div>
        <div className="tooltip-row meta">
          <span>Blocks finished:</span>
          <strong>
            {dataPoint.doneBlocks} / {dataPoint.totalBlocks}
          </strong>
        </div>
      </div>
    </div>
  );
}

export default function Analytics({
  workspace,
  today,
  onNavigateToToday,
  onNavigateToDay,
}: Props) {
  const [range, setRange] = useState<RangeOption>("7d");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const session = activeSession(workspace);
  const state = session.state;

  // Calculate day list based on chosen range
  const days = useMemo(() => {
    if (range === "7d") {
      // Last 7 days ending today
      return Array.from({ length: 7 }, (_, i) => addDays(today, -(6 - i)));
    }
    if (range === "14d") {
      // Last 14 days ending today
      return Array.from({ length: 14 }, (_, i) => addDays(today, -(13 - i)));
    }
    // "week": current week starting Monday
    const dayOfWeek = (new Date(today + "T00:00:00Z").getUTCDay() + 6) % 7; // 0 for Monday
    const monday = addDays(today, -dayOfWeek);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [range, today]);

  // Aggregate daily study hours
  const chartData = useMemo(() => {
    return days.map((d) => {
      const blocks: Block[] = state.days[d] || [];
      const completedMins = blocks
        .filter((b) => b.done)
        .reduce((sum, b) => sum + (b.minutes || 0), 0);
      const plannedMins = blocks.reduce((sum, b) => sum + (b.minutes || 0), 0);
      const doneBlocks = blocks.filter((b) => b.done).length;
      const totalBlocks = blocks.length;

      const dateObj = new Date(d + "T00:00:00Z");
      const weekday = new Intl.DateTimeFormat("en-US", {
        weekday: "short",
        timeZone: "UTC",
      }).format(dateObj);
      const dayNum = dateObj.getUTCDate();

      const isToday = d === today;
      const shortLabel = isToday ? "Today" : `${weekday} ${dayNum}`;
      const dayLabel = `${weekday}, ${dateLabel(d)}`;

      return {
        date: d,
        shortLabel,
        dayLabel,
        isToday,
        plannedMins,
        completedMins,
        // Convert to hours (with 1 decimal place) for clear chart display
        plannedHours: Number((plannedMins / 60).toFixed(1)),
        completedHours: Number((completedMins / 60).toFixed(1)),
        doneBlocks,
        totalBlocks,
      };
    });
  }, [days, state.days, today]);

  // Summary KPI computations
  const metrics = useMemo(() => {
    let totalCompletedMins = 0;
    let totalPlannedMins = 0;
    let maxDayMins = 0;
    let maxDayLabel = "—";
    let daysWithStudy = 0;
    let totalDoneBlocks = 0;
    let totalBlocks = 0;

    chartData.forEach((item) => {
      totalCompletedMins += item.completedMins;
      totalPlannedMins += item.plannedMins;
      totalDoneBlocks += item.doneBlocks;
      totalBlocks += item.totalBlocks;

      if (item.completedMins > 0) {
        daysWithStudy += 1;
      }
      if (item.completedMins > maxDayMins) {
        maxDayMins = item.completedMins;
        maxDayLabel = item.shortLabel;
      }
    });

    const completionRate =
      totalPlannedMins > 0
        ? Math.round((totalCompletedMins / totalPlannedMins) * 100)
        : totalCompletedMins > 0
          ? 100
          : 0;

    const avgMinsPerDay =
      days.length > 0 ? Math.round(totalCompletedMins / days.length) : 0;

    return {
      totalCompletedHours: (totalCompletedMins / 60).toFixed(1),
      totalPlannedHours: (totalPlannedMins / 60).toFixed(1),
      completionRate,
      avgHoursPerDay: (avgMinsPerDay / 60).toFixed(1),
      mostProductiveDay:
        maxDayMins > 0
          ? `${maxDayLabel} (${(maxDayMins / 60).toFixed(1)}h)`
          : "—",
      studyDaysCount: `${daysWithStudy}/${days.length} days`,
      totalDoneBlocks,
      totalBlocks,
    };
  }, [chartData, days]);

  // Subject distribution for the selected timeframe
  const subjectBreakdown = useMemo(() => {
    const minsBySubject: Record<string, number> = {};
    days.forEach((d) => {
      const blocks: Block[] = state.days[d] || [];
      blocks
        .filter((b) => b.done)
        .forEach((b) => {
          minsBySubject[b.subject] =
            (minsBySubject[b.subject] || 0) + (b.minutes || 0);
        });
    });

    const subjectMap = new Map<string, Subject>(
      state.subjects.map((s) => [s.id, s]),
    );

    const items = Object.entries(minsBySubject)
      .map(([subId, mins]) => {
        const sub = subjectMap.get(subId);
        return {
          id: subId,
          name: sub ? sub.name : subId.toUpperCase(),
          color: sub?.color || "#2563eb",
          mins,
          hours: (mins / 60).toFixed(1),
        };
      })
      .sort((a, b) => b.mins - a.mins);

    const totalSubjectMins = items.reduce((sum, item) => sum + item.mins, 0);

    return items.map((item) => ({
      ...item,
      percentage:
        totalSubjectMins > 0
          ? Math.round((item.mins / totalSubjectMins) * 100)
          : 0,
    }));
  }, [days, state.days, state.subjects]);

  // Method breakdown (Learn, Practise, Recall, Past paper)
  const methodBreakdown = useMemo(() => {
    const counts: Record<string, number> = {
      Learn: 0,
      Practise: 0,
      Recall: 0,
      "Past paper": 0,
    };
    days.forEach((d) => {
      const blocks: Block[] = state.days[d] || [];
      blocks
        .filter((b) => b.done)
        .forEach((b) => {
          if (b.kind in counts) {
            counts[b.kind] += b.minutes || 0;
          }
        });
    });
    const totalMins = Object.values(counts).reduce((a, b) => a + b, 0);
    return Object.entries(counts).map(([kind, mins]) => ({
      kind,
      mins,
      hours: (mins / 60).toFixed(1),
      percentage: totalMins > 0 ? Math.round((mins / totalMins) * 100) : 0,
    }));
  }, [days, state.days]);

  // Subject syllabus & exam completion progress across the active session
  const subjectProgressSummary = useMemo(() => {
    const activeIds = new Set(state.selected);
    const items = state.subjects.map((s) => {
      const topics = allTopics(s);
      const totalTopics = topics.length;
      const readyTopics = topics.filter((t) => state.topics[t.id] === 2).length;
      const pct = totalTopics > 0 ? Math.round(coverage(s, state) * 100) : 0;
      const isSyllabusFinished = totalTopics > 0 && readyTopics === totalTopics;
      const examDate = state.dates[s.id] || "";
      const daysRemaining = examDate ? daysBetween(today, examDate) : null;
      const isExamFinished = daysRemaining !== null && daysRemaining < 0;
      const isExamToday = daysRemaining === 0;
      const isFinished = isSyllabusFinished || isExamFinished;
      const isPaused = state.selected.length > 0 && !activeIds.has(s.id);

      return {
        id: s.id,
        name: s.name,
        short: s.short,
        code: s.code,
        color: s.color || "#C86446",
        totalTopics,
        readyTopics,
        pct,
        examDate,
        daysRemaining,
        isSyllabusFinished,
        isExamFinished,
        isExamToday,
        isFinished,
        isPaused,
      };
    });

    const relevantItems =
      state.selected.length > 0
        ? items.filter((item) => !item.isPaused)
        : items;

    const totalTopicsAll = relevantItems.reduce(
      (sum, item) => sum + item.totalTopics,
      0,
    );
    const readyTopicsAll = relevantItems.reduce(
      (sum, item) => sum + item.readyTopics,
      0,
    );
    const overallPct =
      totalTopicsAll > 0
        ? Math.round((readyTopicsAll / totalTopicsAll) * 100)
        : 0;
    const examsFinishedCount = relevantItems.filter(
      (item) => item.isExamFinished,
    ).length;
    const syllabusFinishedCount = relevantItems.filter(
      (item) => item.isSyllabusFinished,
    ).length;
    const hasUnscheduledExams = relevantItems.some((item) => !item.examDate);
    const allExamsCompleted =
      relevantItems.length > 0 &&
      relevantItems.every((item) => item.isExamFinished);

    let allTimeCompletedMins = 0;
    let allTimeCompletedBlocks = 0;
    Object.values(state.days).forEach((blocks) => {
      blocks.forEach((b) => {
        if (b.done) {
          allTimeCompletedMins += b.minutes || 0;
          allTimeCompletedBlocks += 1;
        }
      });
    });

    return {
      items,
      relevantCount: relevantItems.length,
      totalTopicsAll,
      readyTopicsAll,
      overallPct,
      examsFinishedCount,
      syllabusFinishedCount,
      hasUnscheduledExams,
      allExamsCompleted,
      allTimeStudyHours: (allTimeCompletedMins / 60).toFixed(1),
      allTimeCompletedBlocks,
    };
  }, [state, today]);

  return (
    <div className="analytics-view">
      {/* Top Page Heading & Time Range Selector */}
      <div className="page-heading">
        <div>
          <h1>Progress & Analytics</h1>
          <p>
            Study hour trends, completed schedules, and performance insights
            for {session.name}.
          </p>
        </div>
        <div className="analytics-range-selector">
          <button
            type="button"
            className={`range-pill ${range === "7d" ? "active" : ""}`}
            onClick={() => setRange("7d")}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            className={`range-pill ${range === "14d" ? "active" : ""}`}
            onClick={() => setRange("14d")}
          >
            Last 14 Days
          </button>
          <button
            type="button"
            className={`range-pill ${range === "week" ? "active" : ""}`}
            onClick={() => setRange("week")}
          >
            This Week
          </button>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <section className="stats analytics-stats" aria-label="Study KPIs">
        <div className="stat first">
          <span className="stat-label">
            Total Completed Hours
            <Clock size={16} />
          </span>
          <div className="stat-value">
            {metrics.totalCompletedHours}
            <small>hrs</small>
          </div>
          <p>
            Planned: {metrics.totalPlannedHours} hrs (
            {metrics.completionRate}% completion)
          </p>
        </div>

        <div className="stat">
          <span className="stat-label">
            Daily Study Average
            <TrendingUp size={16} />
          </span>
          <div className="stat-value">
            {metrics.avgHoursPerDay}
            <small>hrs/day</small>
          </div>
          <p>Active study on {metrics.studyDaysCount}</p>
        </div>

        <div className="stat">
          <span className="stat-label">
            Schedule Adherence
            <CheckCircle2 size={16} />
          </span>
          <div className="stat-value">
            {metrics.completionRate}
            <small>%</small>
          </div>
          <p>
            {metrics.totalDoneBlocks} of {metrics.totalBlocks} blocks finished
          </p>
        </div>

        <div className="stat">
          <span className="stat-label">
            Peak Productive Day
            <Flame size={16} />
          </span>
          <div className="stat-value">
            <span style={{ fontSize: "20px", fontWeight: 700 }}>
              {metrics.mostProductiveDay}
            </span>
          </div>
          <p>Highest completed study hours</p>
        </div>
      </section>

      {/* Main Bar Chart Section */}
      <section className="analytics-chart-card">
        <div className="chart-card-header">
          <div>
            <h2>Weekly Study Hours: Planned vs Completed</h2>
            <p className="chart-subtitle">
              Visual comparison of scheduled study time against actual completed
              sessions.
            </p>
          </div>
          <div className="chart-legend-custom">
            <span className="legend-item">
              <span className="legend-indicator completed" />
              Completed Hours
            </span>
            <span className="legend-item">
              <span className="legend-indicator planned" />
              Planned Hours
            </span>
          </div>
        </div>

        <div className="chart-container-wrapper">
          {mounted ? (
            <ResponsiveContainer width="100%" height={320}>
              <BarChart
                data={chartData}
                margin={{ top: 20, right: 15, left: -10, bottom: 25 }}
                onClick={(e: any) => {
                  if (e && e.activePayload && e.activePayload.length) {
                    const targetDate = e.activePayload[0].payload.date;
                    if (targetDate) onNavigateToDay(targetDate);
                  }
                }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#E8DFD3"
                  vertical={false}
                />
                <XAxis
                  dataKey="shortLabel"
                  stroke="#8C8279"
                  fontSize={12}
                  tickLine={false}
                  dy={8}
                />
                <YAxis
                  stroke="#8C8279"
                  fontSize={12}
                  tickLine={false}
                  unit="h"
                />
                <Tooltip
                  cursor={{ fill: "rgba(243, 237, 226, 0.45)" }}
                  content={(props) => {
                    if (!props.active || !props.payload?.length) return null;
                    const dataPoint = props.payload[0].payload;
                    return (
                      <CustomTooltip
                        active={props.active}
                        payload={props.payload as any}
                        label={props.label}
                        dataPoint={dataPoint}
                      />
                    );
                  }}
                />
                <Bar
                  dataKey="completedHours"
                  name="Completed"
                  fill="#C86446"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
                <Bar
                  dataKey="plannedHours"
                  name="Planned"
                  fill="#8C8279"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={40}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="chart-skeleton">Loading chart visualizer…</div>
          )}
        </div>
        <div className="chart-footer-hint">
          <small>
            Tip: Click on any day's bar to jump directly to that date in your study
            day planner.
          </small>
        </div>
      </section>

      {/* Subject & Exam Progress Section */}
      <section className="analytics-card subject-progress-card">
        <div className="subject-progress-header">
          <div className="card-header-simple" style={{ marginBottom: 0 }}>
            <Award size={18} className="card-icon" />
            <div>
              <h3>Subject & Exam Progress</h3>
              <p>
                Every subject’s syllabus readiness and finished exam milestones
              </p>
            </div>
          </div>
          <div className="subject-progress-badges">
            <span className="summary-pill">
              {subjectProgressSummary.syllabusFinishedCount}/
              {subjectProgressSummary.relevantCount} syllabus finished
            </span>
            <span className="summary-pill">
              {subjectProgressSummary.examsFinishedCount}/
              {subjectProgressSummary.relevantCount} exams finished
            </span>
          </div>
        </div>

        {subjectProgressSummary.items.length > 0 ? (
          <>
            {/* Combined Subject Progress Bar */}
            <div className="combined-progress-wrap">
              <div
                className="combined-progress-bar"
                role="group"
                aria-label="Combined subject progress bar"
              >
                {subjectProgressSummary.items.map((item) => (
                  <div
                    key={item.id}
                    className={`combined-segment ${item.isFinished ? "finished" : ""}`}
                    title={`${item.name}: ${item.pct}% topics ready${item.isExamFinished ? " · Exam finished" : ""}`}
                  >
                    <div
                      className="combined-segment-fill"
                      style={{
                        width: `${item.pct}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                ))}
                {subjectProgressSummary.allExamsCompleted && (
                  <div
                    className="combined-overall-chip"
                    title={`Overall Progress: ${subjectProgressSummary.overallPct}%`}
                  >
                    Overall {subjectProgressSummary.overallPct}%
                  </div>
                )}
              </div>
              <div className="combined-progress-labels">
                {subjectProgressSummary.items.map((item) => (
                  <span
                    key={item.id}
                    className={`combined-label-item ${item.isFinished ? "finished" : ""}`}
                  >
                    <span
                      className="color-dot"
                      style={{ background: item.color }}
                    />
                    {item.short} {item.pct}%
                    {item.isFinished && (
                      <CheckCircle2
                        size={11}
                        className="finished-inline-icon"
                        aria-label={`${item.name} finished`}
                      />
                    )}
                  </span>
                ))}
              </div>
            </div>

            {/* Individual Subject Progress Bars */}
            <div className="subject-progress-list">
              {subjectProgressSummary.items.map((item) => (
                <div
                  key={item.id}
                  className={`subject-progress-row ${item.isFinished ? "is-finished" : ""}`}
                >
                  <div className="subject-bar-meta">
                    <span className="subject-name">
                      <span
                        className="color-dot"
                        style={{ background: item.color }}
                      />
                      <span>{item.name}</span>
                      {item.code && (
                        <span className="subject-code-tag">{item.code}</span>
                      )}
                      {item.isSyllabusFinished && (
                        <span className="progress-status-pill syllabus-done">
                          <CheckCircle2 size={11} />
                          Syllabus Finished
                        </span>
                      )}
                      {item.isExamFinished && (
                        <span className="progress-status-pill exam-done">
                          <CheckCircle2 size={11} />
                          Exam Finished
                        </span>
                      )}
                      {item.isExamToday && (
                        <span className="progress-status-pill exam-today">
                          Exam Today
                        </span>
                      )}
                      {!item.isExamFinished &&
                        !item.isExamToday &&
                        item.daysRemaining !== null && (
                          <span className="progress-status-pill upcoming">
                            {item.daysRemaining}d left
                          </span>
                        )}
                      {!item.examDate && (
                        <span className="progress-status-pill tba">
                          Date TBA
                        </span>
                      )}
                      {item.isPaused && (
                        <span className="progress-status-pill paused">
                          Paused
                        </span>
                      )}
                    </span>
                    <span className="subject-time">
                      {item.readyTopics} / {item.totalTopics} topics ·{" "}
                      <strong>{item.pct}%</strong>
                    </span>
                  </div>
                  <div
                    className="progress-track"
                    role="progressbar"
                    aria-label={`${item.name} syllabus progress`}
                    aria-valuenow={item.pct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div
                      className="progress-fill"
                      style={{
                        width: `${item.pct}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Overall Progress Summary at the end once all exams are completed */}
            {subjectProgressSummary.allExamsCompleted ? (
              <div
                className="overall-progress-summary"
                aria-label="Overall progress after exams"
              >
                <div className="overall-progress-head">
                  <div className="overall-progress-title">
                    <Award size={18} />
                    <div>
                      <h4>Overall Progress</h4>
                      <span>All scheduled exams completed</span>
                    </div>
                  </div>
                  <strong className="overall-progress-pct">
                    {subjectProgressSummary.overallPct}%
                  </strong>
                </div>
                <div
                  className="progress-track overall-progress-track"
                  role="progressbar"
                  aria-label="Overall syllabus progress"
                  aria-valuenow={subjectProgressSummary.overallPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="progress-fill overall-progress-fill"
                    style={{ width: `${subjectProgressSummary.overallPct}%` }}
                  />
                </div>
                <div className="overall-progress-metrics">
                  <div className="overall-metric-item">
                    <span>Topics Ready</span>
                    <strong>
                      {subjectProgressSummary.readyTopicsAll} /{" "}
                      {subjectProgressSummary.totalTopicsAll}
                    </strong>
                  </div>
                  <div className="overall-metric-item">
                    <span>Exams Finished</span>
                    <strong>
                      {subjectProgressSummary.examsFinishedCount} /{" "}
                      {subjectProgressSummary.relevantCount}
                    </strong>
                  </div>
                  <div className="overall-metric-item">
                    <span>Total Study Hours</span>
                    <strong>
                      {subjectProgressSummary.allTimeStudyHours} hrs
                    </strong>
                  </div>
                </div>
              </div>
            ) : (
              <p className="overall-progress-pending">
                {subjectProgressSummary.hasUnscheduledExams
                  ? "Add exam dates for all active subjects in Exam routine to see your overall progress summary after exams finish."
                  : `${subjectProgressSummary.relevantCount - subjectProgressSummary.examsFinishedCount} ${
                      subjectProgressSummary.relevantCount -
                        subjectProgressSummary.examsFinishedCount ===
                      1
                        ? "exam"
                        : "exams"
                    } remaining — your overall progress summary will appear here once all exams are completed.`}
              </p>
            )}
          </>
        ) : (
          <p className="empty-hint">
            Add subjects in Semesters or Exam routine to track per-subject and
            overall progress.
          </p>
        )}
      </section>

      {/* Grid of Secondary Breakdown Cards */}
      <div className="analytics-breakdown-grid">
        {/* Subject-Wise Time Distribution */}
        <section className="analytics-card">
          <div className="card-header-simple">
            <BookOpen size={18} className="card-icon" />
            <div>
              <h3>Subject Study Time</h3>
              <p>Where your completed study hours went</p>
            </div>
          </div>

          <div className="subject-bars-list">
            {subjectBreakdown.length > 0 ? (
              subjectBreakdown.map((item) => (
                <div key={item.id} className="subject-bar-row">
                  <div className="subject-bar-meta">
                    <span className="subject-name">
                      <span
                        className="color-dot"
                        style={{ background: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="subject-time">
                      <strong>{item.hours}h</strong> ({item.percentage}%)
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${item.percentage}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="empty-hint">
                No completed study sessions recorded in this period yet. Mark
                study blocks as done in your study day planner to see your
                subject distribution.
              </p>
            )}
          </div>
        </section>

        {/* Study Method Breakdown */}
        <section className="analytics-card">
          <div className="card-header-simple">
            <PieIcon size={18} className="card-icon" />
            <div>
              <h3>Study Modes</h3>
              <p>Breakdown by study activity type</p>
            </div>
          </div>

          <div className="method-breakdown-list">
            {methodBreakdown.map((m) => (
              <div key={m.kind} className="method-row">
                <div className="method-label">
                  <span className={`method-badge ${m.kind.toLowerCase().replace(" ", "-")}`}>
                    {m.kind}
                  </span>
                  <span className="method-time">{m.hours} hrs</span>
                </div>
                <div className="progress-track">
                  <div
                    className="progress-fill"
                    style={{
                      width: `${m.percentage}%`,
                      backgroundColor:
                        m.kind === "Learn"
                          ? "#C86446"
                          : m.kind === "Practise"
                            ? "#5C7A67"
                            : m.kind === "Recall"
                              ? "#8b5cf6"
                              : "#D9822B",
                    }}
                  />
                </div>
                <div className="method-percentage">{m.percentage}% of study time</div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Quick Jump Action Banner */}
      <div className="analytics-banner">
        <div>
          <h4>Ready to plan or review your study blocks?</h4>
          <p>
            Stay on top of your daily sprint targets and mark off finished
            topics.
          </p>
        </div>
        <button
          type="button"
          className="button primary"
          onClick={onNavigateToToday}
        >
          Go to Today's Plan
          <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}
