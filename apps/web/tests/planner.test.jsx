import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { JSDOM } from "jsdom";
import {
  freshWorkspace,
  allTopics,
  unitReadinessSummary,
} from "@studysprint/shared/planner";
// Component interaction tests use a local DOM, with no browser or provider network.
const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:3000",
});
for (const key of [
  "window",
  "document",
  "navigator",
  "HTMLElement",
  "HTMLDialogElement",
  "MutationObserver",
  "localStorage",
  "File",
  "FormData",
  "Event",
  "MouseEvent",
])
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: dom.window[key],
  });
Object.defineProperty(globalThis, "getComputedStyle", {
  value: dom.window.getComputedStyle.bind(dom.window),
  configurable: true,
});
if (!("ResizeObserver" in globalThis)) {
  Object.defineProperty(globalThis, "ResizeObserver", {
    value: class ResizeObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    configurable: true,
  });
}
Object.defineProperty(globalThis, "IS_REACT_ACT_ENVIRONMENT", {
  value: true,
  writable: true,
  configurable: true,
});
Object.defineProperty(dom.window.HTMLDialogElement.prototype, "showModal", {
  value: function () {
    this.setAttribute("open", "");
  },
});
Object.defineProperty(dom.window.HTMLDialogElement.prototype, "close", {
  value: function () {
    this.removeAttribute("open");
  },
});
const { render, screen, within, waitFor, fireEvent, cleanup } =
  await import("@testing-library/react");
const { default: userEvent } = await import("@testing-library/user-event");
const { default: Planner } = await import("../app/planner");
const { default: Analytics } = await import("../app/analytics");
let saved = null,
  revision = 0;
const papers = [];
const reply = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
const user = userEvent.setup({ document: dom.window.document });
const navigate = async (name) =>
  user.click(
    within(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).getByRole("button", { name }),
  );
const savedStatus = () =>
  waitFor(() => assert.ok(screen.getByText("All changes saved")), {
    timeout: 4000,
  });
test("Next.js planner component interactions", async (t) => {
  t.mock.method(globalThis, "fetch", async (input, options) => {
    const url = String(input);
    if (url === "/api/auth/logout") throw Error("Test network outage");
    if (url === "/api/planner" && options?.method === "PUT") {
      const body = JSON.parse(String(options.body));
      assert.equal(body.revision, revision);
      saved = structuredClone(body.state);
      revision++;
      return reply({ revision });
    }
    if (url === "/api/planner") return reply({ state: saved, revision });
    if (url.startsWith("/api/papers?")) {
      const query = new URL(url, "http://localhost:3000").searchParams;
      return reply({
        papers: papers.filter(
          (p) => p.semester === Number(query.get("semester")),
        ),
        hasMore: false,
      });
    }
    if (url === "/api/papers" && options?.method === "POST") {
      const form = options.body;
      const file = form.get("file");
      papers.push({
        id: String(form.get("uploadId")),
        semester: Number(form.get("semester")),
        title: String(form.get("title")),
        subjectName: String(form.get("subjectName")),
        courseCode: String(form.get("courseCode")),
        examYear: String(form.get("examYear")),
        paperType: "Regular",
        filename: file.name,
        contentType: file.type,
        size: file.size,
        createdAt: new Date().toISOString(),
        trashedAt: null,
      });
      return reply({ paper: papers.at(-1) }, 201);
    }
    throw Error("Unexpected component test request: " + url);
  });
  let view = render(
    <Planner userKey="component-owner" userName="Sagun Test" />,
  );
  try {
    await savedStatus();
    await t.test(
      "auto-plans the four-hour budget and completes a block",
      async () => {
        await user.click(screen.getByRole("button", { name: "Plan my day" }));
        await savedStatus();
        const sem4 = saved.sessions.find((s) => s.semester === 4);
        const day = Object.values(sem4.state.days)[0];
        assert.ok(day.length > 0);
        assert.equal(
          day.reduce((sum, b) => sum + b.minutes, 0),
          240,
        );
        await user.click(
          screen.getAllByRole("button", { name: /^Complete block:/ })[0],
        );
        await savedStatus();
        assert.equal(
          Object.values(
            saved.sessions.find((s) => s.semester === 4).state.days,
          )[0][0].done,
          true,
        );
      },
    );
    await t.test("topic completion survives a component reload", async () => {
      await navigate("Syllabus tracker");
      await user.click(screen.getAllByLabelText(/^Mark .+ ready$/)[0]);
      await savedStatus();
      assert.ok(
        Object.values(
          saved.sessions.find((s) => s.semester === 4).state.topics,
        ).includes(2),
      );
      view.unmount();
      view = render(
        <Planner userKey="component-owner" userName="Sagun Test" />,
      );
      await savedStatus();
      await navigate("Syllabus tracker");
      assert.equal(
        screen.getAllByLabelText(/^Mark .+ ready$/)[0].checked,
        true,
      );
    });
    await t.test(
      "future semester gets its own subject, topics and exam date",
      async () => {
        await navigate("Semesters");
        await user.click(
          screen.getByRole("button", {
            name: "Open Semester 5 · Board exams",
          }),
        );
        await navigate("Semesters");
        await user.click(screen.getByRole("button", { name: "Add subject" }));
        await user.type(
          screen.getByLabelText("Subject name"),
          "Web Technology",
        );
        await user.type(screen.getByLabelText("Course code"), "TEST351");
        fireEvent.input(screen.getByLabelText("Subject exam date"), {
          target: { value: "2027-06-10" },
        });
        await user.type(
          screen.getByLabelText("Subject topics"),
          "HTTP fundamentals\nServer rendering",
        );
        await user.click(screen.getByRole("button", { name: "Save subject" }));
        await savedStatus();
        const future = saved.sessions.find((s) => s.semester === 5);
        assert.equal(future.state.subjects.length, 1);
        assert.equal(future.state.subjects[0].units[0].topics.length, 2);
        assert.equal(
          future.state.dates[future.state.subjects[0].id],
          "2027-06-10",
        );
        assert.equal(
          saved.sessions.find((s) => s.semester === 4).state.subjects.length,
          5,
        );
      },
    );
    await t.test(
      "past-paper upload carries the selected semester and labels",
      async () => {
        await navigate("Past papers");
        await user.click(screen.getByRole("button", { name: "Upload papers" }));
        await user.type(
          screen.getByLabelText("Paper title"),
          "Web board questions",
        );
        await user.type(screen.getByLabelText("Paper exam year"), "2083 BS");
        const file = new dom.window.File(
          ["%PDF-1.4\nfixture\n%%EOF"],
          "board.pdf",
          { type: "application/pdf" },
        );
        await user.upload(screen.getByLabelText("Question paper files"), file);
        await user.click(screen.getByRole("button", { name: "Upload 1 file" }));
        await waitFor(() => assert.equal(papers.length, 1));
        assert.equal(papers[0].semester, 5);
        assert.equal(papers[0].title, "Web board questions");
        assert.equal(papers[0].examYear, "2083 BS");
        await user.click(screen.getByRole("button", { name: "Done" }));
        assert.ok(await screen.findByText("Web board questions"));
      },
    );
    await t.test(
      "cloud saves work when browser storage is unavailable",
      async (s) => {
        const storage = Object.getPrototypeOf(dom.window.localStorage);
        for (const method of ["getItem", "setItem", "removeItem"])
          s.mock.method(storage, method, () => {
            throw new dom.window.DOMException(
              "Storage is disabled",
              "SecurityError",
            );
          });
        view.unmount();
        view = render(
          <Planner userKey="component-owner" userName="Sagun Test" />,
        );
        await savedStatus();
        await navigate("Syllabus tracker");
        const previousRevision = revision;
        await user.click(screen.getAllByLabelText(/^Mark .+ ready$/)[0]);
        await savedStatus();
        assert.ok(revision > previousRevision);
        const future = saved.sessions.find((s) => s.semester === 5);
        assert.ok(Object.values(future.state.topics).includes(2));
        assert.equal(screen.queryByRole("alert"), null);
      },
    );
    await t.test(
      "subject targets can be modified and reset via target dialog",
      async () => {
        await navigate("Semesters");
        await user.click(
          screen.getByRole("button", {
            name: "Open Semester 4 · Board exams",
          }),
        );
        await navigate("My study day");
        // Click the target stat card to open TargetDialog
        const targetStat = screen.getByTitle(
          "Click to modify or reset your subject targets",
        );
        await user.click(targetStat);
        // Verify TargetDialog opened
        assert.ok(
          await screen.findByRole("heading", { name: "Subject Target Scores" }),
        );
        // Modify target for Operating System
        const osInput = screen.getByLabelText(
          /Target score for Operating System/,
        );
        await user.clear(osInput);
        await user.type(osInput, "52");
        // Save targets
        await user.click(screen.getByRole("button", { name: "Save targets" }));
        await savedStatus();
        // Verify updated in saved state
        const sem4 = saved.sessions.find((s) => s.semester === 4);
        assert.equal(sem4.state.targets?.os, 52);
        // Open TargetDialog again and reset all
        await user.click(
          screen.getByTitle("Click to modify or reset your subject targets"),
        );
        assert.ok(
          await screen.findByRole("heading", { name: "Subject Target Scores" }),
        );
        await user.click(
          screen.getByRole("button", { name: /Reset all to 45/ }),
        );
        await user.click(screen.getByRole("button", { name: "Save targets" }));
        await savedStatus();
        // Verify targets are reset in saved state
        const sem4Reset = saved.sessions.find((s) => s.semester === 4);
        assert.deepEqual(sem4Reset.state.targets, {});
      },
    );
    await t.test(
      "a sign-out network failure gives retry feedback",
      async () => {
        await user.click(screen.getByRole("button", { name: /^Sign out$/ }));
        assert.ok(
          await screen.findByText(
            "Sign-out could not be completed. Please retry.",
          ),
        );
        assert.ok(screen.getByRole("navigation", { name: "Main navigation" }));
      },
    );
    await t.test(
      "Progress & Analytics displays every finished subject and overall progress after all exams complete",
      async () => {
        const ws = freshWorkspace();
        const sem4 = ws.sessions.find((s) => s.semester === 4);
        const os = sem4.state.subjects.find((s) => s.id === "os");
        const sl = sem4.state.subjects.find((s) => s.id === "sl");
        for (const topic of allTopics(os)) {
          sem4.state.topics[topic.id] = 2;
        }
        for (const topic of allTopics(sl).slice(0, 2)) {
          sem4.state.topics[topic.id] = 2;
        }
        sem4.state.days["2026-12-01"] = [
          {
            id: "b1",
            subject: "os",
            title: "OS review",
            minutes: 90,
            kind: "Recall",
            done: true,
          },
        ];
        view.unmount();
        // Mid-exam period: OS, NM, SE dates (< 2026-12-05) finished; SL (2026-12-07) and DB (2026-12-09) upcoming.
        view = render(
          <Analytics
            workspace={ws}
            today="2026-12-05"
            onNavigateToToday={() => {}}
            onNavigateToDay={() => {}}
          />,
        );
        assert.ok(screen.getByText("Subject & Exam Progress"));
        assert.ok(
          screen.getByRole("progressbar", {
            name: "Operating System syllabus progress",
          }),
        );
        assert.ok(
          screen.getByRole("progressbar", {
            name: "Numerical Methods syllabus progress",
          }),
        );
        assert.ok(
          screen.getByRole("progressbar", {
            name: "Scripting Language syllabus progress",
          }),
        );
        assert.ok(screen.getByText("Syllabus Finished"));
        assert.equal(screen.getAllByText("Exam Finished").length, 3);
        assert.equal(
          screen.queryByRole("progressbar", {
            name: "Overall syllabus progress",
          }),
          null,
        );
        assert.ok(
          screen.getByText(
            /2 exams remaining — your overall progress summary will appear here/i,
          ),
        );
        // After all exam dates have passed: overall progress bar & summary appear at the end.
        view.rerender(
          <Analytics
            workspace={ws}
            today="2026-12-10"
            onNavigateToToday={() => {}}
            onNavigateToDay={() => {}}
          />,
        );
        const overallBar = screen.getByRole("progressbar", {
          name: "Overall syllabus progress",
        });
        assert.ok(overallBar);
        assert.ok(screen.getByText("All scheduled exams completed"));
        assert.ok(screen.getByText("1.5 hrs"));
        assert.ok(screen.getByText("5 / 5"));
      },
    );
    await t.test(
      "dashboard renders Unread/Revising/Ready unit cards and Recharts snapshot",
      async () => {
        const ws = freshWorkspace();
        const sem4 = ws.sessions.find((s) => s.semester === 4);
        const os = sem4.state.subjects.find((s) => s.id === "os");
        // Mark all topics in Unit 0 ready (Ready unit), and one topic in Unit 1 revising (Revising unit).
        for (const topic of os.units[0].topics) {
          sem4.state.topics[topic.id] = 2;
        }
        sem4.state.topics[os.units[1].topics[0].id] = 1;
        const expected = unitReadinessSummary(
          sem4.state.subjects.filter((s) => sem4.state.selected.includes(s.id)),
          sem4.state,
        );
        assert.equal(expected.ready, 1);
        assert.equal(expected.revising, 1);
        assert.ok(expected.unread > 0);
        saved = ws;
        view.unmount();
        view = render(
          <Planner userKey="component-owner" userName="Sagun Test" />,
        );
        await savedStatus();
        // Verify the three unit readiness cards render with accurate counts.
        const unitOverview = screen.getByRole("region", {
          name: "Unit readiness overview",
        });
        assert.ok(
          within(unitOverview).getByRole("button", {
            name: new RegExp(
              `^Ready: 1 unit, ${expected.topics.ready} topics?$`,
            ),
          }),
        );
        assert.ok(
          within(unitOverview).getByRole("button", {
            name: /^Revising: 1 unit, 1 topic$/,
          }),
        );
        assert.ok(
          within(unitOverview).getByRole("button", {
            name: new RegExp(
              `^Unread: ${expected.unread} units?, ${expected.topics.unread} topics?$`,
            ),
          }),
        );
        // Verify Recharts snapshot section appears on My study day.
        const chartsRegion = screen.getByRole("region", {
          name: "Study and readiness charts",
        });
        assert.ok(within(chartsRegion).getByText("Last 7 Days: Study Hours"));
        assert.ok(within(chartsRegion).getByText("Readiness by Subject"));
        // Clicking the Revising unit card navigates straight to Syllabus filtered to Revising.
        await user.click(
          within(unitOverview).getByRole("button", {
            name: /^Revising: 1 unit, 1 topic$/,
          }),
        );
        const filterSelect = await screen.findByLabelText("Filter by readiness");
        assert.equal(filterSelect.value, "1");
        assert.ok(screen.getByText(os.units[1].topics[0].title));
        // Navigate back to My study day and jump to Full analytics from the snapshot card.
        await navigate("My study day");
        await user.click(
          screen.getByRole("button", { name: /Full analytics/i }),
        );
        assert.ok(
          await screen.findByRole("heading", { name: "Progress & Analytics" }),
        );
      },
    );
  } finally {
    cleanup();
    dom.window.close();
  }
});
