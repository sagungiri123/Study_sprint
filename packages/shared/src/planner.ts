export type SubjectId = string;
export type Topic = { id: string; title: string; high: boolean };
export type Unit = { title: string; topics: Topic[] };
export type Subject = {
  id: SubjectId;
  name: string;
  short: string;
  code: string;
  date: string;
  color: string;
  units: Unit[];
};
const units = (id: string, list: [string, string, string?][]): Unit[] =>
  list.map(([title, high, rest], u) => ({
    title,
    topics: [
      ...high
        .split("|")
        .filter(Boolean)
        .map((title) => ({ title, high: true })),
      ...(rest || "")
        .split("|")
        .filter(Boolean)
        .map((title) => ({ title, high: false })),
    ].map((t, i) => ({ ...t, id: `${id}-${u}-${i}` })),
  }));
export const SUBJECTS: Subject[] = [
  {
    id: "os",
    name: "Operating System",
    short: "OS",
    code: "CACS251",
    date: "2026-11-26",
    color: "#49734f",
    units: units("os", [
      ["Introduction", "", "OS functions, types and evolution"],
      ["OS structure", "", "System calls, services and layered structure"],
      [
        "Process management",
        "Process states and PCB|CPU scheduling: FCFS, SJF, SRTF, RR, Priority|Semaphores, mutexes and monitors|Producer-consumer, readers-writers, dining philosophers",
        "Threads and multithreading models|Interprocess communication",
      ],
      [
        "Deadlocks",
        "Conditions and resource-allocation graphs|Banker’s algorithm and safe sequences",
        "Prevention, avoidance, detection and recovery",
      ],
      [
        "Memory management",
        "Paging and address translation|FIFO, Optimal and LRU page replacement",
        "Segmentation and virtual memory",
      ],
      [
        "File management",
        "",
        "File organisation, directories and access methods|Allocation and free-space management",
      ],
      [
        "I/O management",
        "Disk scheduling and head movements",
        "I/O systems, buffering and spooling",
      ],
      [
        "Distributed operating systems",
        "",
        "Distributed-system concepts and models",
      ],
      [
        "Protection and security",
        "",
        "Authentication, access control and threats",
      ],
      ["OS case studies", "", "Linux / UNIX and Windows concepts"],
    ]),
  },
  {
    id: "nm",
    name: "Numerical Methods",
    short: "NM",
    code: "CACS252",
    date: "2026-11-30",
    color: "#a67b34",
    units: units("nm", [
      [
        "Nonlinear equations",
        "Bisection and false-position methods|Newton-Raphson method",
        "Errors, convergence and stopping criteria|Fixed-point iteration",
      ],
      [
        "Interpolation and approximation",
        "Lagrange interpolation|Newton forward / backward interpolation|Divided differences",
        "Cubic splines|Least-squares approximation",
      ],
      [
        "Differentiation and integration",
        "Trapezoidal rule|Simpson’s 1/3 and 3/8 rules|Romberg integration",
        "Newton differentiation formula|Double integration",
      ],
      [
        "Linear algebraic equations",
        "Gaussian elimination and Gauss-Jordan|Inverse through elimination|Jacobi and Gauss-Seidel",
        "Factorisation methods|Power method",
      ],
      [
        "Ordinary differential equations",
        "Runge-Kutta methods",
        "Taylor and Picard methods|Euler and Heun methods|Boundary-value and shooting methods",
      ],
      [
        "Partial differential equations",
        "",
        "Laplace / Poisson finite-difference problems",
      ],
    ]),
  },
  {
    id: "se",
    name: "Software Engineering",
    short: "SE",
    code: "CACS253",
    date: "2026-12-02",
    color: "#8d6587",
    units: units("se", [
      [
        "Introduction",
        "",
        "Software characteristics and engineering principles",
      ],
      [
        "Development process models",
        "Waterfall, incremental and evolutionary models|Spiral, RAD, Agile and XP|Prototyping and RUP",
      ],
      [
        "Requirements engineering",
        "Functional and non-functional requirements|Elicitation and feasibility|Use cases, SRS and validation",
      ],
      [
        "Software design",
        "Abstraction, modularity and information hiding|Cohesion and coupling|Architectural models and UI design",
      ],
      ["Coding", "", "Coding principles, standards and documentation"],
      [
        "Testing and quality assurance",
        "Verification vs validation|Black-box and white-box techniques|Unit, integration, system and regression tests",
        "Alpha / beta testing|QA, ISO 9000 and CMM",
      ],
      [
        "Maintenance",
        "",
        "Maintenance types and re-engineering|Configuration management",
      ],
      [
        "Managing software projects",
        "",
        "Planning, estimation and cost|Scheduling and risk management",
      ],
    ]),
  },
  {
    id: "sl",
    name: "Scripting Language",
    short: "SL",
    code: "CACS254",
    date: "2026-12-07",
    color: "#4c7d9f",
    units: units("sl", [
      [
        "Client-side JavaScript",
        "Variables, arrays, functions and control flow|DOM access and modification|Events and form validation|Regular-expression validation",
        "Browser APIs and dialog boxes|Cookies",
      ],
      [
        "PHP and MySQL",
        "GET / POST form handling|Arrays, loops and functions|Files and uploads|Sessions and cookies|MySQL connection and CRUD",
        "Include / require and error handling",
      ],
      [
        "Advanced scripting and CMS",
        "PHP classes, objects, constructors and inheritance",
        "Exceptions|AJAX / XMLHttpRequest|jQuery selectors, events and effects|Joomla / WordPress: themes, modules, pages and MVC",
      ],
    ]),
  },
  {
    id: "db",
    name: "Database Management System",
    short: "DBMS",
    code: "CACS255",
    date: "2026-12-09",
    color: "#bc6b4b",
    units: units("db", [
      ["Introduction", "", "DBMS concepts, advantages and applications"],
      [
        "Design, architecture and models",
        "ER diagrams and ER-to-table mapping",
        "Data abstraction, architectures and data models",
      ],
      ["Relational model", "Keys, constraints and relational algebra"],
      [
        "Normalisation",
        "Functional dependencies and candidate keys|1NF, 2NF, 3NF and BCNF",
        "4NF",
      ],
      [
        "Creating and altering databases",
        "CREATE / ALTER / DROP and constraints",
      ],
      [
        "Manipulating and querying data",
        "SELECT, filtering and aggregation|Joins and subqueries|INSERT, UPDATE, DELETE and views",
      ],
      [
        "Procedures, triggers and indexing",
        "",
        "Stored procedures and functions|BEFORE / AFTER triggers|Indexes and their purpose",
      ],
      [
        "Query processing and security",
        "",
        "Query processing and optimisation concepts|Database security and access control",
      ],
      [
        "Transactions and concurrency",
        "ACID properties|Schedules and conflict serialisability|Locking, isolation and deadlocks",
      ],
    ]),
  },
];
export const IDS = SUBJECTS.map((s) => s.id);
export const ALL_TOPICS = SUBJECTS.flatMap((s) =>
  s.units.flatMap((u) => u.topics),
);
export type Block = {
  id: string;
  subject: SubjectId;
  title: string;
  minutes: number;
  kind: "Learn" | "Practise" | "Recall" | "Past paper";
  done: boolean;
};
export const DEFAULT_TARGET = 45;
export type PlannerState = {
  version: 2;
  subjects: Subject[];
  selected: SubjectId[];
  dailyMinutes: number;
  examMinutes: number;
  dates: Record<SubjectId, string>;
  priorities: Record<SubjectId, number>;
  topics: Record<string, 0 | 1 | 2>;
  days: Record<string, Block[]>;
  mocks: Partial<Record<SubjectId, number>>;
  targets?: Partial<Record<SubjectId, number>>;
};
export const freshState = (): PlannerState => ({
  version: 2,
  subjects: structuredClone(SUBJECTS),
  selected: [...IDS],
  dailyMinutes: 240,
  examMinutes: 60,
  dates: Object.fromEntries(SUBJECTS.map((s) => [s.id, s.date])),
  priorities: { os: 1, nm: 1, se: 1, sl: 1, db: 1 },
  topics: {},
  days: {},
  mocks: {},
  targets: {},
});
export const emptyState = (): PlannerState => ({
  version: 2,
  subjects: [],
  selected: [],
  dailyMinutes: 240,
  examMinutes: 60,
  dates: {},
  priorities: {},
  topics: {},
  days: {},
  mocks: {},
  targets: {},
});
export const subjectTarget = (sId: SubjectId, state: PlannerState): number =>
  state.targets?.[sId] ?? DEFAULT_TARGET;
export type CurriculumVersion = "2025" | "2018";
export type ExamSession = {
  id: string;
  semester: number;
  name: string;
  examTime: string;
  curriculumVersion?: CurriculumVersion;
  state: PlannerState;
};
export type WorkspaceState = {
  version: 2;
  activeSessionId: string;
  sessions: ExamSession[];
};
export type LegacyState = Omit<PlannerState, "version" | "subjects"> & {
  version: 1;
};
export const SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export const freshWorkspace = (): WorkspaceState => ({
  version: 2,
  activeSessionId: "semester-4",
  sessions: SEMESTERS.map((semester) => ({
    id: `semester-${semester}`,
    semester,
    name: `Semester ${semester} · Board exams`,
    examTime: semester === 4 ? "12:00–3:00 PM" : "Time not announced",
    state: semester === 4 ? freshState() : emptyState(),
  })),
});
export const activeSession = (w: WorkspaceState) =>
  w.sessions.find((s) => s.id === w.activeSessionId)!;
export function ensureAllSemesters(workspace: WorkspaceState): WorkspaceState {
  const existingSemesters = new Set(workspace.sessions.map((s) => s.semester));
  const missing = SEMESTERS.filter((sem) => !existingSemesters.has(sem)).map(
    (semester) => ({
      id: `semester-${semester}`,
      semester,
      name: `Semester ${semester} · Board exams`,
      examTime: semester === 4 ? "12:00–3:00 PM" : "Time not announced",
      state: semester === 4 ? freshState() : emptyState(),
    }),
  );
  const updatedExisting = workspace.sessions.map((s) => ({
    ...s,
    state: {
      ...s.state,
      targets: s.state.targets || {},
    },
  }));
  const sessions = [...updatedExisting, ...missing].sort(
    (a, b) => a.semester - b.semester,
  );
  return {
    ...workspace,
    sessions,
  };
}
export function migrateLegacy(old: LegacyState): WorkspaceState {
  const workspace = freshWorkspace();
  const session =
    workspace.sessions.find((s) => s.semester === 4) ||
    workspace.sessions.find((s) => s.id === workspace.activeSessionId) ||
    workspace.sessions[0];
  session.state = {
    ...structuredClone(old),
    version: 2,
    subjects: structuredClone(SUBJECTS),
    targets: old.targets || {},
  };
  return workspace;
}
export type BCAStandardSubject = {
  semester: number;
  name: string;
  code: string;
  short: string;
  version?: CurriculumVersion;
  credits?: number;
};

export const BCA_CURRICULUM_2025: BCAStandardSubject[] = [
  // Semester 1 (New 2025 / 2082 BS+)
  { semester: 1, name: "Computer Fundamentals & Applications", code: "BCA 101", short: "CFA", version: "2025", credits: 3 },
  { semester: 1, name: "Programming in C", code: "BCA 102", short: "C-PROG", version: "2025", credits: 3 },
  { semester: 1, name: "Digital Logic", code: "BCA 103", short: "DL", version: "2025", credits: 3 },
  { semester: 1, name: "Mathematics I", code: "BCA 104", short: "MTH I", version: "2025", credits: 3 },
  { semester: 1, name: "Professional Communication & Ethics", code: "BCA 105", short: "PCE", version: "2025", credits: 3 },
  { semester: 1, name: "Hardware Workshop", code: "BCA 106", short: "HW", version: "2025", credits: 1 },

  // Semester 2 (New 2025)
  { semester: 2, name: "Discrete Structure", code: "BCA 151", short: "DS", version: "2025", credits: 3 },
  { semester: 2, name: "Microprocessor & Computer Architecture", code: "BCA 152", short: "MCA", version: "2025", credits: 3 },
  { semester: 2, name: "Object Oriented Programming in Java", code: "BCA 153", short: "JAVA", version: "2025", credits: 3 },
  { semester: 2, name: "Mathematics II", code: "BCA 154", short: "MTH II", version: "2025", credits: 3 },
  { semester: 2, name: "UX/UI Design", code: "BCA 155", short: "UX/UI", version: "2025", credits: 3 },

  // Semester 3 (New 2025)
  { semester: 3, name: "Data Structures & Algorithms", code: "BCA 201", short: "DSA", version: "2025", credits: 3 },
  { semester: 3, name: "Probability & Statistics", code: "BCA 202", short: "STAT", version: "2025", credits: 3 },
  { semester: 3, name: "System Analysis & Design", code: "BCA 203", short: "SAD", version: "2025", credits: 3 },
  { semester: 3, name: "Database Management System", code: "BCA 204", short: "DBMS", version: "2025", credits: 3 },
  { semester: 3, name: "Web Technology I", code: "BCA 205", short: "WT I", version: "2025", credits: 3 },

  // Semester 4 (New 2025)
  { semester: 4, name: "Operating System", code: "BCA 251", short: "OS", version: "2025", credits: 3 },
  { semester: 4, name: "Software Engineering", code: "BCA 252", short: "SE", version: "2025", credits: 3 },
  { semester: 4, name: "Numerical Methods", code: "BCA 253", short: "NM", version: "2025", credits: 3 },
  { semester: 4, name: "Python Programming", code: "BCA 254", short: "PYTHON", version: "2025", credits: 3 },
  { semester: 4, name: "Web Technology II", code: "BCA 255", short: "WT II", version: "2025", credits: 3 },
  { semester: 4, name: "Project I", code: "BCA 256", short: "PROJ I", version: "2025", credits: 2 },

  // Semester 5 (New 2025)
  { semester: 5, name: "Computer Network", code: "BCA 301", short: "CN", version: "2025", credits: 3 },
  { semester: 5, name: "Artificial Intelligence", code: "BCA 302", short: "AI", version: "2025", credits: 3 },
  { semester: 5, name: "Advanced Java Programming", code: "BCA 303", short: "A-JAVA", version: "2025", credits: 3 },
  { semester: 5, name: "MIS & e-Business", code: "BCA 304", short: "MIS", version: "2025", credits: 3 },
  { semester: 5, name: "Society & Technology", code: "BCA 305", short: "ST", version: "2025", credits: 3 },
  { semester: 5, name: "Project II", code: "BCA 306", short: "PROJ II", version: "2025", credits: 2 },

  // Semester 6 (New 2025)
  { semester: 6, name: "Computer Graphics & Animation", code: "BCA 351", short: "CGA", version: "2025", credits: 3 },
  { semester: 6, name: "Mobile Programming", code: "BCA 352", short: "MOB", version: "2025", credits: 3 },
  { semester: 6, name: "Cryptography & Network Security", code: "BCA 353", short: "CNS", version: "2025", credits: 3 },
  { semester: 6, name: "Technical Writing", code: "BCA 354", short: "TW", version: "2025", credits: 3 },
  { semester: 6, name: "Distributed System", code: "BCA 355", short: "DS", version: "2025", credits: 3 },

  // Semester 7 (New 2025)
  { semester: 7, name: "Cyber Security & Ethical Hacking", code: "BCA 401", short: "CS", version: "2025", credits: 3 },
  { semester: 7, name: "Software Project Management", code: "BCA 402", short: "SPM", version: "2025", credits: 3 },
  { semester: 7, name: "Cloud Computing", code: "BCA 403", short: "CC", version: "2025", credits: 3 },
  { semester: 7, name: "Elective I", code: "BCA 404", short: "ELEC I", version: "2025", credits: 3 },
  { semester: 7, name: "Internship", code: "BCA 405", short: "INT", version: "2025", credits: 3 },

  // Semester 8 (New 2025)
  { semester: 8, name: "Operations Research & Optimization", code: "BCA 451", short: "OR", version: "2025", credits: 3 },
  { semester: 8, name: "Elective II", code: "BCA 452", short: "ELEC II", version: "2025", credits: 3 },
  { semester: 8, name: "Project III (Major Project)", code: "BCA 453", short: "PROJ III", version: "2025", credits: 4 },
];

export const BCA_CURRICULUM_2018: BCAStandardSubject[] = [
  // Semester 1 (Legacy 2018)
  { semester: 1, name: "Computer Fundamentals & Applications", code: "CACS101", short: "CFA", version: "2018" },
  { semester: 1, name: "Society and Technology", code: "CACO102", short: "ST", version: "2018" },
  { semester: 1, name: "English I", code: "CAEN103", short: "ENG I", version: "2018" },
  { semester: 1, name: "Mathematics I", code: "CAMT104", short: "MTH I", version: "2018" },
  { semester: 1, name: "Digital Logic", code: "CACS105", short: "DL", version: "2018" },

  // Semester 2 (Legacy 2018)
  { semester: 2, name: "C Programming", code: "CACS151", short: "CP", version: "2018" },
  { semester: 2, name: "Financial Accounting", code: "CAAC152", short: "FA", version: "2018" },
  { semester: 2, name: "English II", code: "CAEN153", short: "ENG II", version: "2018" },
  { semester: 2, name: "Mathematics II", code: "CAMT154", short: "MTH II", version: "2018" },
  { semester: 2, name: "Microprocessor and Computer Architecture", code: "CACS155", short: "MCA", version: "2018" },

  // Semester 3 (Legacy 2018)
  { semester: 3, name: "Data Structures and Algorithms", code: "CACS201", short: "DSA", version: "2018" },
  { semester: 3, name: "Probability and Statistics", code: "CAST202", short: "STAT", version: "2018" },
  { semester: 3, name: "System Analysis and Design", code: "CACS203", short: "SAD", version: "2018" },
  { semester: 3, name: "OOP in Java", code: "CACS204", short: "JAVA", version: "2018" },
  { semester: 3, name: "Web Technology", code: "CACS205", short: "WT", version: "2018" },

  // Semester 4 (Legacy 2018)
  { semester: 4, name: "Operating System", code: "CACS251", short: "OS", version: "2018" },
  { semester: 4, name: "Numerical Methods", code: "CACS252", short: "NM", version: "2018" },
  { semester: 4, name: "Software Engineering", code: "CACS253", short: "SE", version: "2018" },
  { semester: 4, name: "Scripting Language", code: "CACS254", short: "SL", version: "2018" },
  { semester: 4, name: "Database Management System", code: "CACS255", short: "DBMS", version: "2018" },

  // Semester 5 (Legacy 2018)
  { semester: 5, name: "MIS and E-Business", code: "CACS301", short: "MIS", version: "2018" },
  { semester: 5, name: "DotNet Technology", code: "CACS302", short: "DOTNET", version: "2018" },
  { semester: 5, name: "Computer Networking", code: "CACS303", short: "CN", version: "2018" },
  { semester: 5, name: "Introduction to Management", code: "CAMG304", short: "MGMT", version: "2018" },
  { semester: 5, name: "Computer Graphics and Animation", code: "CACS305", short: "CGA", version: "2018" },

  // Semester 6 (Legacy 2018)
  { semester: 6, name: "Mobile Programming", code: "CACS351", short: "MOB", version: "2018" },
  { semester: 6, name: "Distributed System", code: "CACS352", short: "DS", version: "2018" },
  { semester: 6, name: "Applied Statistics", code: "CAST353", short: "A-STAT", version: "2018" },
  { semester: 6, name: "Advanced Java Programming", code: "CACS354", short: "A-JAVA", version: "2018" },
  { semester: 6, name: "Network Programming", code: "CACS355", short: "NP", version: "2018" },

  // Semester 7 (Legacy 2018)
  { semester: 7, name: "Cyber Law and Professional Ethics", code: "CACS401", short: "CL", version: "2018" },
  { semester: 7, name: "Cloud Computing", code: "CACS402", short: "CC", version: "2018" },
  { semester: 7, name: "Internships", code: "CACS403", short: "INT", version: "2018" },

  // Semester 8 (Legacy 2018)
  { semester: 8, name: "Operations Research", code: "CAOR451", short: "OR", version: "2018" },
  { semester: 8, name: "Project III", code: "CAPJ452", short: "PROJ", version: "2018" },
];

export const BCA_CURRICULUM: BCAStandardSubject[] = [
  ...BCA_CURRICULUM_2025,
  ...BCA_CURRICULUM_2018,
];

export function standardSubjectsForSemester(
  semester: number,
  version: CurriculumVersion = "2025",
): Subject[] {
  const source = version === "2018" ? BCA_CURRICULUM_2018 : BCA_CURRICULUM_2025;
  const list = source.filter((s) => s.semester === semester);
  const colors = ["#49734f", "#a67b34", "#8d6587", "#4c7d9f", "#bc6b4b", "#0284c7"];
  return list.map((item, idx) => ({
    id: `sem${semester}-${item.code.toLowerCase().replace(/[^a-z0-9]/g, "")}`,
    name: item.name,
    short: item.short,
    code: item.code,
    date: "",
    color: colors[idx % colors.length],
    units: [],
  }));
}

export function loadStandardSubjects(
  state: PlannerState,
  semester: number,
  version: CurriculumVersion = "2025",
  replaceExisting: boolean = false,
): PlannerState {
  const standard = standardSubjectsForSemester(semester, version);
  if (replaceExisting) {
    const ids = standard.map((s) => s.id);
    const dates: Record<string, string> = {};
    const priorities: Record<string, number> = {};
    for (const s of standard) {
      priorities[s.id] = 1;
      dates[s.id] = "";
    }
    return {
      ...state,
      subjects: standard,
      selected: ids,
      dates,
      priorities,
    };
  }

  const existingCodes = new Set(
    state.subjects.map((s) => s.code.trim().toUpperCase().replace(/\s+/g, "")),
  );
  const newSubjects = standard.filter(
    (s) => !existingCodes.has(s.code.trim().toUpperCase().replace(/\s+/g, "")),
  );
  if (!newSubjects.length) return state;
  const ids = newSubjects.map((s) => s.id);
  const dates = { ...state.dates };
  const priorities = { ...state.priorities };
  for (const s of newSubjects) {
    priorities[s.id] = 1;
    dates[s.id] = "";
  }
  return {
    ...state,
    subjects: [...state.subjects, ...newSubjects],
    selected: Array.from(new Set([...state.selected, ...ids])),
    dates,
    priorities,
  };
}
export const newId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `item-${Date.now()}-${Math.random().toString(36).slice(2)}`;
export function addSubject(
  state: PlannerState,
  subject: Subject,
  target?: number,
): PlannerState {
  return {
    ...state,
    subjects: [...state.subjects, subject],
    selected: [...state.selected, subject.id],
    dates: { ...state.dates, [subject.id]: subject.date },
    priorities: { ...state.priorities, [subject.id]: 1 },
    targets:
      target !== undefined
        ? { ...(state.targets || {}), [subject.id]: target }
        : state.targets || {},
  };
}
export function nepalToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day + "T00:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
export const daysBetween = (a: string, b: string) =>
  Math.round(
    (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000,
  );
export const dateLabel = (day: string, full = false) =>
  !day
    ? "Date TBA"
    : new Intl.DateTimeFormat("en-GB", {
        day: "numeric",
        month: full ? "long" : "short",
        ...(full ? { year: "numeric" } : {}),
        timeZone: "UTC",
      }).format(new Date(day + "T00:00:00Z"));
export const bsLabel = (day: string) => {
  if (!day) return "Date TBA";
  const d = daysBetween("2026-11-17", day) + 1;
  return d >= 1 && d <= 30 ? `Mangsir ${d}` : dateLabel(day);
};
export const bsLongLabel = (day: string) =>
  bsLabel(day).startsWith("Mangsir")
    ? `${bsLabel(day)}, 2083`
    : dateLabel(day, true);
export const allTopics = (s: Subject) => s.units.flatMap((u) => u.topics);
export type ReadinessStatus = "unread" | "revising" | "ready";
export type ReadinessCounts = {
  unread: number;
  revising: number;
  ready: number;
  total: number;
};
export type UnitReadinessSummary = {
  unread: number;
  revising: number;
  ready: number;
  totalUnits: number;
  topics: ReadinessCounts;
};
export const subjectReadiness = (
  s: Subject,
  state: PlannerState,
): ReadinessCounts => {
  let unread = 0;
  let revising = 0;
  let ready = 0;
  for (const t of allTopics(s)) {
    const status = state.topics[t.id] || 0;
    if (status === 2) ready += 1;
    else if (status === 1) revising += 1;
    else unread += 1;
  }
  return { unread, revising, ready, total: unread + revising + ready };
};
export const unitStatus = (u: Unit, state: PlannerState): ReadinessStatus => {
  if (u.topics.length === 0) return "unread";
  let ready = 0;
  let started = 0;
  for (const t of u.topics) {
    const status = state.topics[t.id] || 0;
    if (status === 2) {
      ready += 1;
      started += 1;
    } else if (status === 1) {
      started += 1;
    }
  }
  if (ready === u.topics.length) return "ready";
  if (started > 0) return "revising";
  return "unread";
};
export const unitReadinessSummary = (
  subjects: Subject[],
  state: PlannerState,
): UnitReadinessSummary => {
  let unreadUnits = 0;
  let revisingUnits = 0;
  let readyUnits = 0;
  const topics: ReadinessCounts = { unread: 0, revising: 0, ready: 0, total: 0 };
  for (const s of subjects) {
    for (const u of s.units) {
      if (u.topics.length === 0) continue;
      const status = unitStatus(u, state);
      if (status === "ready") readyUnits += 1;
      else if (status === "revising") revisingUnits += 1;
      else unreadUnits += 1;
      for (const t of u.topics) {
        const ts = state.topics[t.id] || 0;
        if (ts === 2) topics.ready += 1;
        else if (ts === 1) topics.revising += 1;
        else topics.unread += 1;
        topics.total += 1;
      }
    }
  }
  return {
    unread: unreadUnits,
    revising: revisingUnits,
    ready: readyUnits,
    totalUnits: unreadUnits + revisingUnits + readyUnits,
    topics,
  };
};
export const coverage = (s: Subject, state: PlannerState) => {
  const ts = allTopics(s);
  return ts.length
    ? ts.filter((t) => state.topics[t.id] === 2).length / ts.length
    : 0;
};
export const examOn = (day: string, state: PlannerState) =>
  state.subjects.filter((s) => state.dates[s.id] === day);
export const dayBudget = (day: string, state: PlannerState) =>
  examOn(day, state).length ? state.examMinutes : state.dailyMinutes;
export function availableMinutes(
  from: string,
  to: string,
  state: PlannerState,
) {
  let minutes = 0;
  for (let day = from; day < to; day = addDays(day, 1)) {
    const done = (state.days[day] || [])
      .filter((b) => b.done)
      .reduce((n, b) => n + b.minutes, 0);
    minutes += Math.max(0, dayBudget(day, state) - done);
  }
  return minutes;
}
export function rankedSubjects(day: string, state: PlannerState) {
  return state.subjects
    .filter(
      (s) =>
        state.selected.includes(s.id) &&
        (!state.dates[s.id] || state.dates[s.id] > day),
    )
    .sort((a, b) => {
      const score = (s: Subject) =>
        ((state.priorities[s.id] || 1) * (1 - coverage(s, state) * 0.7)) /
        (state.dates[s.id]
          ? Math.pow(Math.max(1, daysBetween(day, state.dates[s.id])), 1.3)
          : 100000);
      return score(b) - score(a);
    });
}
export function suggestBlocks(day: string, state: PlannerState): Block[] {
  const ranked = rankedSubjects(day, state);
  const main = ranked[0];
  if (!main) return [];
  const second = ranked[1] || main;
  const budget = dayBudget(day, state);
  if (budget === 0) return [];
  const studyTopic = (s: Subject) =>
    allTopics(s)
      .filter((t) => state.topics[t.id] !== 2)
      .sort((a, b) => Number(b.high) - Number(a.high))[0]?.title ||
    "Closed-book revision";
  const template = examOn(day, state).length
    ? [
        {
          s: main,
          title: "Light review: " + studyTopic(main),
          kind: "Recall",
          minutes: budget,
        },
      ]
    : [
        { s: main, title: studyTopic(main), kind: "Learn", minutes: 90 },
        { s: second, title: studyTopic(second), kind: "Learn", minutes: 60 },
        {
          s: main,
          title:
            main.id === "os"
              ? "Scheduling / Banker’s / page-replacement problems"
              : main.id === "nm"
                ? "Solve a method without looking at notes"
                : main.id === "sl"
                  ? "Write JavaScript / PHP patterns from memory"
                  : main.id === "db"
                    ? "SQL, ER mapping and normalisation practice"
                    : "Write past-paper answers with diagrams",
          kind: "Practise",
          minutes: 60,
        },
        {
          s: main,
          title: "Active recall, formulas and error log",
          kind: "Recall",
          minutes: 30,
        },
      ];
  let remaining = budget;
  return template.flatMap((b, i) => {
    const minutes =
      i === template.length - 1
        ? remaining
        : Math.min(
            remaining,
            Math.max(15, Math.round((b.minutes * budget) / 240 / 15) * 15),
          );
    remaining -= minutes;
    return minutes > 0
      ? [
          {
            id: `suggest-${day}-${i}`,
            subject: b.s.id,
            title: b.title,
            minutes,
            kind: b.kind as Block["kind"],
            done: false,
          },
        ]
      : [];
  });
}
