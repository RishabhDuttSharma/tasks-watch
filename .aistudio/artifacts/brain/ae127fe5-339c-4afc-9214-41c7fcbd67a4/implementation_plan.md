# ChronoFlow — Recursive Hierarchical Work & Time Tracker

A high-fidelity, macOS-inspired desktop web application (PWA) built around two recursive primitives: **Containers** (Folders / Scopes) and **Tasks**. 

Containers can be nested to any depth, containing child containers and tasks. Tasks own the workflow state machine (`Draft`, `Ready`, `In Progress`, `Paused`, `Completed`), second-by-second timers, allocated time, and chronological notes. Containers act as reactive aggregators that compute and reflect the live operational status, progress distribution, allocated time, time spent, and delays of everything within them. The root container naturally acts as the workspace-wide "Overall" tracker.

---

### Terminology Recommendation for "Container"

> [!NOTE]
> For the name of `Container`, the following options are recommended:
> 1. **`Folder` (Recommended for macOS feel)**: Familiar to macOS Finder, Apple Notes, and productivity tools (Things 3, OmniFocus). Instantly communicates nesting and containment.
> 2. **`Scope`**: Elegant, professional, and captures the idea of bounding work at different levels of granularity.
> 3. **`Group` / `Project`**: Pragmatic and common in task management.
>
> In the implementation, we can use **Folder** as the default user-facing label (with an option in settings to display as "Container" or "Folder").

---

### User Review & Critical Decisions

> [!IMPORTANT]
> **Streamlined 2-Primitive Architecture**:
> - **Only Tasks Have Manual Workflow States**: `Draft` &rarr; `Ready` &rarr; `In Progress` &rarr; `Paused` &rarr; `Completed`.
> - **Containers Have Pure Computed Indicators (Not Manual States)**: A container's indicator is dynamically derived from its recursive contents:
>   - 🟢 **`In Progress`**: When $\ge 1$ task within this container is currently running.
>   - 🟡 **`Paused`**: When 0 tasks are running, but $\ge 1$ task was started and is paused.
>   - 🔵 **`Ready`**: When 0 tasks are running/paused, and $\ge 1$ task is ready to start.
>   - 🟣 **`Completed`**: When all tasks within the container are completed ($100\%$ completion).
>   - ⚪ **`Draft / Empty`**: When all tasks are draft or the container has no active tasks.
> - **Recursive Container Nesting**: Any container can contain child containers and tasks to arbitrary depth.
> - **Root Container as "Overall"**: The top-level root container ("All Work" / Workspace Root) automatically aggregates the entire system without needing an artificial separate view mode.
> - **Downward Bulk Actions**: Pausing a container cascades a pause to all active running tasks inside it (with confirmation modal). Deleting a container safely confirms deletion of all children.

- **Confirmed Decision 1: Single Active Timer Focus**: Only one task across the entire workspace can be `In Progress` at any given second. Starting another task displays a focus prompt dialog (*"Pause active task & start this one"* or *"Jump to active task"*).
- **Confirmed Decision 2: Desktop macOS PWA Experience**: Native-feeling macOS split layout, monospace tabular timers, collapsible sidebar tree with drag-or-click navigation, and full offline persistence with PWA desktop installability.
- **Confirmed Decision 3: Non-destructive Time Accounting**: Time spent is recorded via immutable session intervals (`start`, `end`, `durationSeconds`). Allocated/estimated time can be edited anytime, immediately recalculating container rollups.

---

### 1. Overview & Core Concept

- **What It Does**: ChronoFlow lets users construct an arbitrary tree of Folders/Containers and Tasks. As you work on individual tasks, second-by-second timers update, and metrics (total tasks, completed tasks, allocated hours, hours spent, and delay deltas) dynamically bubble up to parent containers all the way to the root.
- **Target Audience**: Anyone managing multi-tiered projects, client accounts, or personal workflows who wants strict time accountability without cumbersome status synchronization.
- **Key Value**: Radically simplified mental model: you only manage tasks, while containers do all the status and metric aggregation for you automatically.

---

### 2. User Experience & Visual Design

#### The Two Primitives

```
┌────────────────────────────────────────────────────────┐
│                        CONTAINER                       │
│  (Pure aggregator: no manual state, recursive rollup)  │
│                                                        │
│  ├── 📁 Child Container (Sub-folder)                   │
│  │     └── ⏱ Task                                     │
│  └── ⏱ Task (Leaf item: state, timer, notes, estimate) │
└────────────────────────────────────────────────────────┘
```

#### Key User Flows
1. **Unified Hierarchy Explorer (Left Sidebar)**:
   - Root Container (e.g. "All Work") permanently anchored at the top with overall aggregate progress.
   - Expandable/collapsible tree displaying nested containers and tasks with live status indicators and badge counts.
   - Quick-add buttons at every container level: `+ New Folder` and `+ New Task`.
   - Live search/filter bar to locate any task or container instantly.
2. **Container Detail View**:
   - Header with container name, breadcrumb path, and dynamic status indicator (e.g., `In Progress · 3 completed, 1 running, 2 ready`).
   - High-level metric grid: Total Tasks, Completed Tasks, % Complete, Total Allocated Time, Total Time Spent, Total Delay.
   - Child items table: List of immediate child containers and tasks with inline quick-actions (start/pause task, open child container).
   - Bulk actions: "Pause All Active Tasks" (with confirmation) and "Delete Container".
3. **Task Detail View**:
   - Header with task title, breadcrumb path, and interactive state workflow selector (`Draft`, `Ready`, `In Progress`, `Paused`, `Completed`).
   - Prominent macOS-styled live stopwatch display (`01:42:18`) with large Play / Pause / Complete action buttons.
   - Estimate and Schedule editor: Allocated Time in hours/minutes, optional start and due dates.
   - Delay indicator: Displays remaining time or overdue delay in red with tabular figures.
   - Chronological Notes Stream: Timeline of timestamped notes with inline edit and delete capabilities.

#### Visual Identity & Theme
- **macOS Desktop Styling**: Frosted translucent sidebar, traffic light accents, clean hairline borders, and smooth transitions.
- **Typography**: Clean contemporary display font (`Plus Jakarta Sans`), combined with tabular monospace figures (`font-mono tabular-nums`, `JetBrains Mono`) for all counters and clocks.
- **Color Discipline**:
  - Dominant clean canvas (60%): Crisp white / slate-950 dark background.
  - Structural surfaces (30%): Subdued container cards and sidebar navigation.
  - Semantic accents (10%): Blue for active navigation, Emerald for on-time/complete, Crimson for delayed, Amber for paused.

---

### 3. Technical Architecture & Data Model

#### Architecture Diagram

```
┌────────────────────────────────────────────────────────────────────────┐
│                      macOS Titlebar & Breadcrumbs                      │
│   [● ● ●]   Workspace / Marketing / Q4 Campaign / Draft Copy           │
├───────────────────────────────┬────────────────────────────────────────┤
│  Hierarchy Explorer (Sidebar) │       Unified Detail Pane              │
│                               │                                        │
│  [🔍 Filter tasks...]         │  ┌───────────────────────────────────┐ │
│  ┌──────────────────────────┐ │  │ Container or Task Header          │ │
│  │ 📁 All Work (Root)       │ │  │ - Title, Breadcrumbs, Status Pill │ │
│  │   ├── 📁 Client Alpha    │ │  ├───────────────────────────────────┤ │
│  │   │     ├── ⏱ Wireframe  │ │  │ Metric Strip                      │ │
│  │   │     └── 📁 Sprint 1  │ │  │ - Total Allocated | Spent | Delay │ │
│  │   │           └── ⏱ Logo │ │  ├───────────────────────────────────┤ │
│  │   └── 📁 Internal R&D    │ │  │ Task: Live Timer & Controls       │ │
│  │         └── ⏱ Setup CI   │ │  │ Container: Child Grid & Quick-Add │ │
│  ├──────────────────────────┤ │  ├───────────────────────────────────┤ │
│  │ [+ New Folder] [+ Task]  │ │  │ Task: Chronological Notes Feed    │ │
│  └──────────────────────────┘ │  └───────────────────────────────────┘ │
└───────────────────────────────┴────────────────────────────────────────┘
```

#### Unified Data Schema

```typescript
export type TaskState = 'Draft' | 'Ready' | 'In Progress' | 'Paused' | 'Completed';

export interface NoteItem {
  id: string;
  createdAt: string; // ISO string
  updatedAt: string;
  content: string;
}

export interface TimeInterval {
  start: number; // Unix timestamp ms
  end?: number;  // Unix timestamp ms (undefined while actively running)
}

export interface TaskEntity {
  id: string;
  parentId: string; // Container ID
  title: string;
  description: string;
  state: TaskState;
  allocatedMinutes: number;
  scheduledStart?: string;
  scheduledEnd?: string;
  intervals: TimeInterval[];
  notes: NoteItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ContainerEntity {
  id: string;
  parentId: string | null; // null for Root container
  title: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceStore {
  containers: Record<string, ContainerEntity>;
  tasks: Record<string, TaskEntity>;
  activeTaskId: string | null; // Currently running task ID
  selectedEntityId: string;   // Currently selected container or task
}
```

#### Recursive Aggregations Engine
- For any Container $C$:
  - Descendant Tasks $T(C)$ = All tasks directly in $C$ + all tasks in any sub-container under $C$.
  - **Status Indicator**:
    - If any $t \in T(C)$ has `state === 'In Progress'` &rarr; `In Progress`
    - Else if any $t \in T(C)$ has `state === 'Paused'` &rarr; `Paused`
    - Else if any $t \in T(C)$ has `state === 'Ready'` &rarr; `Ready`
    - Else if $T(C)$ is non-empty and all $t \in T(C)$ are `Completed` &rarr; `Completed`
    - Else &rarr; `Draft / Empty`
  - **Metric Totals**:
    - $\text{Total Allocated} = \sum_{t \in T(C)} t.\text{allocatedMinutes}$
    - $\text{Total Spent} = \sum_{t \in T(C)} \text{timeSpent}(t)$
    - $\text{Total Delay} = \sum_{t \in T(C)} \max(0, \text{timeSpent}(t) - t.\text{allocatedMinutes} \times 60)$
    - $\text{Completion Rate} = \frac{|\{t \in T(C) : t.\text{state} = \text{'Completed'}\}|}{|T(C)|} \times 100\%$

---

### Planned Implementation Steps

1. **PWA & Desktop Shell Setup**:
   - Configure `vite-plugin-pwa` in `vite.config.ts`, manifest metadata, responsive titlebar, and install hooks (`usePWAInstall`).
2. **State Store & State Propagation Engine**:
   - Implement the deterministic 2-primitive recursive store (`ContainerEntity`, `TaskEntity`) with reactive aggregations and timer interval math.
3. **Left Navigation Hierarchy Explorer**:
   - Build recursive tree navigator with collapsibles, state badges, inline entity creation (+ Folder, + Task), search filtering, and active item indicators.
4. **Detail Views**:
   - `ContainerDetail`: Unified container view handling both the Root container ("All Work") and any nested folder, with KPI metrics, progress distributions, child list, and bulk actions.
   - `TaskDetail`: Live stopwatch display, second-by-second updates, delay color coding, allocated time editor, and chronological notes editor.
5. **Conflict & Safety Dialogs**:
   - Wire confirmation modals for multi-timer conflict, pause cascading, and cascade deletion.
6. **Data Export & Import**:
   - Provide backup/restore JSON download and upload controls for total data portability.
7. **Verification & Testing**:
   - Verify zero compile errors (`compile_applet`), proper tab title syncing, and end-to-end state transitions.
