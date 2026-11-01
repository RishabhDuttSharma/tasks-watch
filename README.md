# ChronoFlow ⏱️📁

> **Hierarchical Work & Time Tracker with Recursive Container Rollups and User-Driven Workflow States.**

ChronoFlow is a desktop-grade productivity application designed for deep work, milestone planning, and precision time tracking. It replaces rigid flat task lists with arbitrary-depth recursive **Folders (Containers)** and **Tasks**, allowing high-level project managers and individual contributors alike to structure projects cleanly and observe metrics roll up automatically in real time.

---

## ✨ Key Features

### 📁 Recursive Hierarchy (Folders & Tasks)
- **Arbitrary Depth**: Create top-level folders or nest folders within folders as deeply as needed.
- **Two First-Class Entities**: Simple, consistent mental model consisting exclusively of **Folders** (milestones/categories) and **Tasks** (actionable units of work).
- **Auto-Cascading Metrics**: Parent folders dynamically calculate total tasks, completion percentage, total allocated time, elapsed time, running stopwatch counts, and schedule delays from all nested tasks and sub-folders.
- **Zero-Dialog Creation**: Create folders and tasks instantly inline with dedicated hover icon buttons on tree nodes, detail pane quick-add inputs, and sidebar controls.

### 🔄 User-Driven Workflow Pipeline
Tasks follow a clean, structured lifecycle driven by explicit user actions:
1. **Draft**: Newly created tasks start in Draft mode. Fill in the title, description, and allocated hours/minutes without cluttering active metrics.
2. **Ready**: Clicking **"Save & Mark Ready"** validates the task and arms it for execution.
3. **In Progress**: Clicking **"Start Working"** activates the live, millisecond-accurate stopwatch.
4. **Paused**: Need a break or context switch? Click **"Pause Work"** (or pause all active tasks in a folder at once). Click **"Resume Working"** to continue.
5. **Completed**: Mark tasks complete with celebration confetti and progress indicators.
6. **Task Delay Alerts**: If elapsed time surpasses allocated time or scheduled deadlines pass, the system flags the task with delay indicators and elapsed overrun alerts.

### 🗑️ Soft-Deletion & Safe Recovery
- **Two-Stage Deletion**: Soft-deleted folders and tasks display a distinctive red strikethrough in the explorer and detail views.
- **Automatic Cascades**: Soft-deleting a parent folder automatically soft-deletes its children, halts active timers, and excludes their time from active parent folder rollups.
- **Instant Draft Deletion**: Tasks still in `Draft` state bypass trash and are permanently deleted in a single click.
- **Safe Restoration**: Restoring an item restores all nested children and safely resets task timers to the `Ready` state.
- **Clean In-Trash Interface**: Replaces intrusive red banners with a concise inline status note (`[In Trash] • This folder/task is deleted and present in the trash.`) and paired `Restore` / `Delete Permanently` action buttons.
- **Sidebar Trash Filter**: Toggle visibility of deleted items on demand to keep the workspace uncluttered.

### ⏱️ Noise-Free Time Formatting
- **Container Level**: High-level rollup metrics are formatted as `00h 00m` (zeros preserved for consistency, seconds omitted to reduce noise).
- **Explorer Node Level**: Tasks show clean elapsed completion percentages (e.g., `0%`, `72%`, `105%`).
- **Task Detail Level**: Precision millisecond stopwatch with live monospace digital readouts (`00:00:00`), elapsed progress bars, and chronological note timestamps.

### 📝 Chronological Task Notes
- Keep milestone logs, bug reproduction steps, or meeting minutes directly attached to tasks.
- Inline editing, creation, deletion, and chronological sort order toggle (newest first vs. oldest first).

### 💾 Backup, Restore & Offline PWA
- **100% Client-Side Privacy**: Data persists automatically to `localStorage`.
- **JSON Backup & Import**: Export full workspace backups or import existing workspaces anytime from the top bar.
- **macOS Desktop PWA**: Progressive Web App with standalone window mode, custom titlebar crumbs, dark/light theme toggle, and keyboard accessibility.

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
   git clone https://github.com/<your-username>/chronoflow.git
   cd chronoflow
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
chronoflow/
├── public/                 # Static assets & PWA manifest icons
├── src/
│   ├── components/         # Modular React components
│   │   ├── ContainerDetail.tsx  # Folder rollup metrics, sub-folder & task lists
│   │   ├── TaskDetail.tsx       # Live stopwatch, workflow controls, notes
│   │   ├── Sidebar.tsx          # Multi-root tree navigation & trash filter
│   │   ├── TreeNode.tsx         # Recursive folder & task explorer tree nodes
│   │   └── TitleBar.tsx         # macOS-style top bar, crumbs, theme, export/import
│   ├── context/
│   │   └── WorkspaceContext.tsx # Central recursive state management & actions
│   ├── hooks/
│   │   └── usePWAInstall.ts     # PWA desktop installation trigger
│   ├── types/
│   │   └── index.ts             # TypeScript definitions for containers, tasks, metrics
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

## ⌨️ Quick Tips

- **Add Sub-Folder or Task**: Hover over any folder in the left sidebar to reveal the `+ Folder` and `+ Task` action buttons.
- **Top-Level Folders**: Click the `+ New Top-Level Folder` button at the bottom of the sidebar or top toolbar to create independent root milestones.
- **Trash Toggle**: Click the trash can icon at the top of the sidebar to show/hide soft-deleted items.
- **Pause All**: Use the `Pause All` button in a folder detail view to immediately pause all concurrent active timers inside that folder.

---

## 📄 License

MIT License. Free for personal and commercial use.
