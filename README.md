# Through ⏱️🧭

> **Uniting Recursive Structural Decomposition with Live, Tactile Execution.**
> A desktop-grade hierarchical goal and time tracker engineered for deep work, milestone navigation, and honest time estimation.

---

## 📸 Interface Preview

### 1. Active Action Execution & Live Stopwatch
*Focus view with second-precision live stopwatch, intentional user-driven workflow states, progress against allocated budget, and chronological notes.*

![Through Action Execution View](public/assets/aistudio/Screenshot_2026-11-01_at_2.37.33_PM_0d080504.png)

### 2. Recursive Goal Rollup & Multi-Tier Hierarchy
*High-level goal dashboard displaying automatically aggregated completion percentages, total allocated hours, actual time spent, and sub-goal breakdowns without second-level noise.*

![Through Goal Rollup View](public/assets/aistudio/Screenshot_2026-11-01_at_2.38.00_PM_038ad189.png)

---

## 🎯 The Higher-Level Purpose: *Why Through?*

Most modern productivity tools force users into an artificial compromise:

1. **Task & Issue Trackers (Jira, Linear, Todoist, Trello)**  
   They treat tasks as static text checkboxes or kanban cards. They are good at answering *"What needs to be done?"*, but completely blind to the actual cost of execution until someone manually logs retroactive hours after the sprint.
2. **Time Trackers (Toggl, Clockify, Harvest)**  
   They treat time as floating, disconnected stopwatch entries tagged with keywords. They are good at answering *"Where did my day go?"*, but lack organic hierarchical structure.

**Through exists to bridge this gap by connecting structural planning directly with live execution—helping you see projects all the way through.**

### Core Philosophy

* **Truth Through Recursive Rollups (Zero Taxonomy Fatigue)**  
  Traditional tools force rigid tiers: *Portfolios &rarr; Epics &rarr; Stories &rarr; Sub-tasks*. Through strips this away to just **two universal primitives**: **Goals** and **Actions**. Because goals can nest into sub-goals to arbitrary depth, the same mental model handles a multi-month company launch, a two-week sprint, or a single afternoon focus block. As work happens in leaf actions, truth cascades upward to parent goals automatically in real time.

* **Conquering the Planning Fallacy (Estimated vs. Real Time)**  
  Humans chronically underestimate how long complex tasks take. Through builds a continuous reality loop: actions require deliberate time allocation during the initial **Draft** phase, and the live stopwatch holds your focus against that budget. Color-coded thresholds subtly signal when you are on pace, approaching limits, or exceeding estimates.

* **Noise-Filtered Calm Work**  
  High-level project views shouldn’t flash ticking seconds or overwhelm you with micro-status updates. Through uses strict signal-to-noise tiering:
  - **Goal Level**: Quiet, stable rollups formatted cleanly (`00h 00m`) with zeros preserved and seconds omitted.
  - **Explorer Tree**: Crisp percentage progression (`0%`, `78%`, `130%`).
  - **Active Action**: Laser-focused, second-precision digital stopwatch (`00:47:03`) and chronological work session intervals.

* **User-Driven Intentionality**  
  Workflow transitions (`Draft` &rarr; `Ready` &rarr; `In Progress` &rarr; `Paused` &rarr; `Completed`) are driven by explicit human decisions rather than accidental clicks. You plan in Draft, arm in Ready, commit in In-Progress, and pause when interrupted.

* **Local-First Deep Work**  
  No modal dialogs breaking deep work flow. Everything happens inline in the details pane. Data is 100% locally stored in your browser with instant JSON backup/restore and standalone desktop PWA installability.

---

## ✨ Features Breakdown

### 🎯 Recursive Hierarchy & Auto-Cascading Rollups
- **Arbitrary Depth**: Create top-level goals or nest sub-goals within goals as deeply as needed.
- **Dynamic Rollup Aggregations**: Parent goals automatically calculate:
  - Total actions and overall completion percentage (`1 / 3 complete (33%)`)
  - Aggregated allocated duration (`02h 15m`)
  - Cumulative active time spent (`01h 36m`)
  - Project delay and schedule status (`On or ahead of schedule` vs. overrun warnings)
- **Zero-Dialog Creation**: Instant inline creation via hover icon buttons on tree nodes (`+ Goal`, `+ Action`), top-level buttons, and inline quick-add rows in the detail pane.

### 🔄 Structured Action Lifecycle
Actions advance through a disciplined pipeline:
1. **Draft**: Newly created actions start in Draft mode. Fill in the title, description, and allocated hours/minutes without cluttering active goal metrics.
2. **Ready**: Clicking **"Save & Mark Ready"** validates the action and arms it for work.
3. **In Progress**: Clicking **"Start Working"** activates the live, millisecond-accurate stopwatch.
4. **Paused**: Click **"Pause Work"** (or pause all active actions in a goal at once). Click **"Resume Working"** to continue.
5. **Completed**: Mark actions complete with celebration confetti and progress indicators.

### 🗑️ Two-Stage Soft Deletion & Safe Recovery
- **Distinct Red Strikethrough**: Soft-deleted goals and actions display a distinctive red strikethrough in the explorer and detail views, clearly separated from completed items.
- **Automatic Cascades**: Soft-deleting a parent goal automatically soft-deletes its children, halts active timers, and excludes their time from active parent goal rollups.
- **Instant Draft Deletion**: Actions still in `Draft` state bypass trash and are permanently deleted in a single click.
- **Safe Restoration**: Restoring an item restores all nested children and safely resets action timers to the `Ready` state.
- **Clean In-Trash Interface**: Replaces intrusive red alert banners with a concise inline status note (`[In Trash] • This goal/action is deleted and present in the trash.`) and paired `Restore` / `Delete Permanently` action buttons.
- **Sidebar Trash Filter**: Toggle visibility of deleted items on demand to keep the workspace uncluttered.

### 📝 Chronological Action Notes
- Log bug reproduction steps, architectural decisions, blockers, or meeting minutes directly attached to actions.
- Inline editing, creation, deletion, and chronological sort order toggle (newest first vs. oldest first).

### 💾 Backup, Restore & Offline PWA
- **100% Client-Side Privacy**: Data persists automatically to `localStorage`.
- **JSON Backup & Import**: Export full workspace backups or import existing workspaces anytime from the top bar.
- **Desktop PWA**: Progressive Web App with standalone window mode, custom navigation breadcrumbs, and dark deep-work styling.

---

## 🛠️ Tech Stack

- **Framework**: React 19 + TypeScript
- **Bundler & Dev Server**: Vite 6
- **Styling**: Tailwind CSS v4
- **Icons**: Lucide React
- **PWA**: `vite-plugin-pwa`
- **Effects**: `canvas-confetti`

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v18 or higher recommended)
- [npm](https://www.npmjs.com/) or [bun](https://bun.sh/)

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/<your-username>/through.git
   cd through
   ```

2. **Install dependencies**:
   ```bash
   npm install
   # or
   bun install
   ```

3. **Start the development server**:
   ```bash
   npm run dev
   ```
   Open your browser and navigate to `http://localhost:3000`.

4. **Build for production**:
   ```bash
   npm run build
   ```
   The production assets will be output to the `dist/` folder.

---

## 📂 Project Architecture

```
through/
├── public/                 # Static assets, screenshots & PWA manifest icons
│   └── assets/aistudio/    # Application screenshots
├── src/
│   ├── components/         # Modular React components
│   │   ├── ContainerDetail.tsx  # Goal rollup metrics, sub-goal & action lists
│   │   ├── TaskDetail.tsx       # Live stopwatch, workflow controls, notes
│   │   ├── Sidebar.tsx          # Multi-root tree navigation & trash filter
│   │   ├── TreeNode.tsx         # Recursive goal & action explorer tree nodes
│   │   └── TitleBar.tsx         # Clean top bar, breadcrumbs, search, export/import
│   ├── context/
│   │   └── WorkspaceContext.tsx # Central recursive state management & actions
│   ├── hooks/
│   │   └── usePWAInstall.ts     # PWA desktop installation trigger
│   ├── types/
│   │   └── index.ts             # TypeScript definitions for goals, actions, metrics
│   ├── utils/
│   │   ├── sampleData.ts        # Initial demo workspace dataset
│   │   └── time.ts              # Noise-free time formatters and delay calculators
│   ├── App.tsx                  # Root layout and selection state
│   ├── index.css                # Tailwind CSS v4 styles
│   └── main.tsx                 # React DOM mount point
├── index.html               # HTML entry point with PWA meta tags
├── package.json             # Scripts & dependencies
├── tsconfig.json            # TypeScript compiler configuration
└── vite.config.ts           # Vite + Tailwind + PWA plugin setup
```

---

## 📄 License

MIT License. Free for personal and commercial use.
