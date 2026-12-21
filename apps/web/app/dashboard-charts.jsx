"use client";
import React, { useState, useEffect, useMemo } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";
import { ArrowRight, BarChart3, Layers3 } from "lucide-react";
import {
  addDays,
  bsLabel,
  dateLabel,
  subjectReadiness,
} from "../lib/planner";

export const READINESS_COLORS = {
  ready: "#5C7A67",
  revising: "#D9822B",
  unread: "#C78C76",
};

export function buildStudyChartData(days, state, today) {
  return days.map((d) => {
    const blocks = state.days[d] || [];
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
      plannedHours: Number((plannedMins / 60).toFixed(1)),
      completedHours: Number((completedMins / 60).toFixed(1)),
      doneBlocks,
      totalBlocks,
    };
  });
}

export function StudyHoursTooltip({ active, payload, dataPoint }) {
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

function ReadinessTooltip({ active, payload }) {
  if (!active || !payload || !payload.length) return null;
  const row = payload[0]?.payload;
  if (!row) return null;
  const pct = row.total > 0 ? Math.round((row.ready / row.total) * 100) : 0;
  return (
    <div className="analytics-tooltip">
      <div className="analytics-tooltip-header">
        <strong>{row.name}</strong>
        <span className="tooltip-badge">{pct}% ready</span>
      </div>
      <div className="analytics-tooltip-sub">{row.code}</div>
      <div className="analytics-tooltip-body">
        <div className="tooltip-row">
          <span
            className="dot"
            style={{ background: READINESS_COLORS.ready }}
          />
          <span>Ready:</span>
          <strong>{row.ready}</strong>
        </div>
        <div className="tooltip-row">
          <span
            className="dot"
            style={{ background: READINESS_COLORS.revising }}
          />
          <span>Revising:</span>
          <strong>{row.revising}</strong>
        </div>
        <div className="tooltip-row">
          <span
            className="dot"
            style={{ background: READINESS_COLORS.unread }}
          />
          <span>Unread:</span>
          <strong>{row.unread}</strong>
        </div>
        <div className="tooltip-divider" />
        <div className="tooltip-row meta">
          <span>Total topics:</span>
          <strong>{row.total}</strong>
        </div>
      </div>
    </div>
  );
}

export function StudyHoursChart({
  data,
  height = 320,
  onSelectDay,
  maxBarSize = 40,
  compact = false,
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="chart-skeleton" style={{ height }}>
        Loading chart visualizer…
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height} minWidth={0}>
      <BarChart
        data={data}
        margin={
          compact
            ? { top: 8, right: 8, left: -18, bottom: 4 }
            : { top: 20, right: 15, left: -10, bottom: 25 }
        }
        onClick={(e) => {
          if (onSelectDay && e?.activePayload?.length) {
            const targetDate = e.activePayload[0].payload.date;
            if (targetDate) onSelectDay(targetDate);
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
          fontSize={compact ? 11 : 12}
          tickLine={false}
          dy={6}
        />
        <YAxis
          stroke="#8C8279"
          fontSize={compact ? 11 : 12}
          tickLine={false}
          unit="h"
          allowDecimals
        />
        <Tooltip
          cursor={{ fill: "rgba(243, 237, 226, 0.45)" }}
          content={(props) => {
            if (!props.active || !props.payload?.length) return null;
            return (
              <StudyHoursTooltip
                active={props.active}
                payload={props.payload}
                dataPoint={props.payload[0].payload}
              />
            );
          }}
        />
        <Bar
          dataKey="completedHours"
          name="Completed"
          fill="#C86446"
          radius={[4, 4, 0, 0]}
          maxBarSize={maxBarSize}
        />
        <Bar
          dataKey="plannedHours"
          name="Planned"
          fill="#8C8279"
          radius={[4, 4, 0, 0]}
          maxBarSize={maxBarSize}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SubjectReadinessChart({
  data,
  height = 228,
  onSelectSubject,
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="chart-skeleton" style={{ height }}>
        Loading readiness chart…
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height} minWidth={0}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 4, right: 12, left: 0, bottom: 4 }}
        onClick={(e) => {
          if (onSelectSubject && e?.activePayload?.length) {
            const subjectId = e.activePayload[0].payload.id;
            if (subjectId) onSelectSubject(subjectId);
          }
        }}
      >
        <CartesianGrid
          strokeDasharray="3 3"
          stroke="#E8DFD3"
          horizontal={false}
        />
        <XAxis
          type="number"
          stroke="#8C8279"
          fontSize={11}
          tickLine={false}
          allowDecimals={false}
        />
        <YAxis
          type="category"
          dataKey="short"
          stroke="#6B625B"
          fontSize={11}
          tickLine={false}
          axisLine={false}
          width={42}
        />
        <Tooltip
          cursor={{ fill: "rgba(243, 237, 226, 0.45)" }}
          content={<ReadinessTooltip />}
        />
        <Bar
          dataKey="ready"
          name="Ready"
          stackId="readiness"
          fill={READINESS_COLORS.ready}
          maxBarSize={22}
        />
        <Bar
          dataKey="revising"
          name="Revising"
          stackId="readiness"
          fill={READINESS_COLORS.revising}
          maxBarSize={22}
        />
        <Bar
          dataKey="unread"
          name="Unread"
          stackId="readiness"
          fill={READINESS_COLORS.unread}
          radius={[0, 4, 4, 0]}
          maxBarSize={22}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

export default function DashboardCharts({
  state,
  subjects,
  today,
  onSelectDay,
  onSelectSubject,
  onOpenAnalytics,
}) {
  const last7Days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(today, -(6 - i))),
    [today],
  );
  const hoursData = useMemo(
    () => buildStudyChartData(last7Days, state, today),
    [last7Days, state, today],
  );
  const totals = useMemo(() => {
    let completed = 0;
    let planned = 0;
    for (const item of hoursData) {
      completed += item.completedMins;
      planned += item.plannedMins;
    }
    return {
      completedHours: (completed / 60).toFixed(1),
      plannedHours: (planned / 60).toFixed(1),
      hasActivity: completed > 0 || planned > 0,
    };
  }, [hoursData]);

  const readinessData = useMemo(
    () =>
      subjects
        .map((s) => {
          const counts = subjectReadiness(s, state);
          return {
            id: s.id,
            short: s.short,
            name: s.name,
            code: s.code,
            ...counts,
          };
        })
        .filter((item) => item.total > 0),
    [subjects, state],
  );
  const readinessTotals = useMemo(() => {
    let ready = 0;
    let revising = 0;
    let unread = 0;
    for (const row of readinessData) {
      ready += row.ready;
      revising += row.revising;
      unread += row.unread;
    }
    const total = ready + revising + unread;
    return {
      ready,
      revising,
      unread,
      total,
      readyPct: total > 0 ? Math.round((ready / total) * 100) : 0,
    };
  }, [readinessData]);

  return (
    <section
      className="dashboard-charts-section"
      aria-label="Study and readiness charts"
    >
      <div className="section-head">
        <div>
          <h2>Study &amp; Readiness Snapshot</h2>
          <p>
            Interactive 7-day study hours and per-subject topic status.
          </p>
        </div>
        <button
          type="button"
          className="text-button"
          onClick={onOpenAnalytics}
        >
          Full analytics
          <ArrowRight size={14} />
        </button>
      </div>
      <div className="dashboard-charts-grid">
        <article className="panel dashboard-chart-card">
          <div className="dashboard-chart-head">
            <div className="dashboard-chart-title">
              <BarChart3 size={16} />
              <div>
                <h3>Last 7 Days: Study Hours</h3>
                <span>
                  {totals.completedHours}h done · {totals.plannedHours}h planned
                </span>
              </div>
            </div>
            <div className="chart-legend-custom compact">
              <span className="legend-item">
                <span className="legend-indicator completed" />
                Done
              </span>
              <span className="legend-item">
                <span className="legend-indicator planned" />
                Planned
              </span>
            </div>
          </div>
          <div className="dashboard-chart-body">
            <StudyHoursChart
              data={hoursData}
              height={228}
              maxBarSize={26}
              compact
              onSelectDay={onSelectDay}
            />
          </div>
          <div className="chart-footer-hint">
            <small>
              {totals.hasActivity
                ? "Click a bar to open that day’s study blocks."
                : "Auto-plan or complete study blocks to populate your 7-day trend."}
            </small>
          </div>
        </article>

        <article className="panel dashboard-chart-card">
          <div className="dashboard-chart-head">
            <div className="dashboard-chart-title">
              <Layers3 size={16} />
              <div>
                <h3>Readiness by Subject</h3>
                <span>
                  {readinessTotals.ready}/{readinessTotals.total} topics ready (
                  {readinessTotals.readyPct}%)
                </span>
              </div>
            </div>
            <div className="chart-legend-custom compact">
              <span className="legend-item">
                <span
                  className="legend-indicator"
                  style={{ background: READINESS_COLORS.ready }}
                />
                Ready
              </span>
              <span className="legend-item">
                <span
                  className="legend-indicator"
                  style={{ background: READINESS_COLORS.revising }}
                />
                Revising
              </span>
              <span className="legend-item">
                <span
                  className="legend-indicator"
                  style={{ background: READINESS_COLORS.unread }}
                />
                Unread
              </span>
            </div>
          </div>
          <div className="dashboard-chart-body">
            {readinessData.length > 0 ? (
              <SubjectReadinessChart
                data={readinessData}
                height={228}
                onSelectSubject={onSelectSubject}
              />
            ) : (
              <div className="dashboard-chart-empty">
                Add syllabus topics to visualize readiness per subject.
              </div>
            )}
          </div>
          <div className="chart-footer-hint">
            <small>Click any subject bar to open its syllabus tracker.</small>
          </div>
        </article>
      </div>
    </section>
  );
}
