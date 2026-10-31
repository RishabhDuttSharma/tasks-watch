import { ContainerEntity, TaskEntity } from '../types';

export const ROOT_CONTAINER_ID = 'root_all_work';

export function createInitialSampleData(): {
  containers: Record<string, ContainerEntity>;
  tasks: Record<string, TaskEntity>;
  activeTaskId: string | null;
} {
  const now = Date.now();
  const oneHourAgo = now - 3600 * 1000;
  const twoHoursAgo = now - 7200 * 1000;
  const threeHoursAgo = now - 10800 * 1000;

  const containers: Record<string, ContainerEntity> = {
    [ROOT_CONTAINER_ID]: {
      id: ROOT_CONTAINER_ID,
      parentId: null,
      title: 'All Work',
      description: 'Global workspace root container tracking all active folders, workflows, and task metrics.',
      createdAt: new Date(threeHoursAgo).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    folder_engineering: {
      id: 'folder_engineering',
      parentId: ROOT_CONTAINER_ID,
      title: 'Engineering & Architecture',
      description: 'Core infrastructure, database optimizations, and API security workstreams.',
      createdAt: new Date(threeHoursAgo).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    folder_auth_service: {
      id: 'folder_auth_service',
      parentId: 'folder_engineering',
      title: 'Auth & Session Hardening',
      description: 'Sub-folder focused on PKCE token verification and session invalidation.',
      createdAt: new Date(twoHoursAgo).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    folder_design: {
      id: 'folder_design',
      parentId: ROOT_CONTAINER_ID,
      title: 'Design System & UX',
      description: 'macOS human interface guidelines, typographic scales, and component library.',
      createdAt: new Date(threeHoursAgo).toISOString(),
      updatedAt: new Date(oneHourAgo).toISOString(),
    },
    folder_marketing: {
      id: 'folder_marketing',
      parentId: ROOT_CONTAINER_ID,
      title: 'Product Launch & Docs',
      description: 'Release notes, onboarding guides, and performance benchmarks.',
      createdAt: new Date(twoHoursAgo).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
  };

  const tasks: Record<string, TaskEntity> = {
    task_auth_review: {
      id: 'task_auth_review',
      parentId: 'folder_auth_service',
      title: 'Audit JWT Refresh Token Flow & Clock Skew',
      description: 'Ensure token rotation correctly invalidates revoked refresh tokens and tolerates 5s clock skew.',
      state: 'In Progress',
      allocatedMinutes: 45,
      scheduledStart: new Date(oneHourAgo).toISOString().slice(0, 16),
      intervals: [
        {
          start: now - 1420 * 1000, // 23m 40s ago
          // currently active / open
        },
      ],
      notes: [
        {
          id: 'note_1',
          createdAt: new Date(now - 1200 * 1000).toISOString(),
          updatedAt: new Date(now - 1200 * 1000).toISOString(),
          content: 'Inspected token validation middleware. Discovered replay vulnerability in stale session revocation.',
        },
        {
          id: 'note_2',
          createdAt: new Date(now - 450 * 1000).toISOString(),
          updatedAt: new Date(now - 450 * 1000).toISOString(),
          content: 'Applied HMAC signature check and added test suite covering edge cases.',
        },
      ],
      createdAt: new Date(twoHoursAgo).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    task_db_indexes: {
      id: 'task_db_indexes',
      parentId: 'folder_engineering',
      title: 'Add Composite Index to User Workspaces Table',
      description: 'Optimize queries filtering by user_id and workspace_status.',
      state: 'Completed',
      allocatedMinutes: 30,
      scheduledStart: new Date(threeHoursAgo).toISOString().slice(0, 16),
      scheduledEnd: new Date(twoHoursAgo).toISOString().slice(0, 16),
      intervals: [
        {
          start: threeHoursAgo,
          end: threeHoursAgo + 1440 * 1000, // 24 minutes (completed on time)
        },
      ],
      notes: [
        {
          id: 'note_db_1',
          createdAt: new Date(threeHoursAgo + 600 * 1000).toISOString(),
          updatedAt: new Date(threeHoursAgo + 600 * 1000).toISOString(),
          content: 'Ran EXPLAIN ANALYZE on query. Confirmed index reduces query latency from 140ms to 4ms.',
        },
      ],
      createdAt: new Date(threeHoursAgo).toISOString(),
      updatedAt: new Date(twoHoursAgo).toISOString(),
    },
    task_rate_limiter: {
      id: 'task_rate_limiter',
      parentId: 'folder_engineering',
      title: 'Configure Token Bucket API Rate Limiter',
      description: 'Implement distributed rate limiter using Redis sliding window log.',
      state: 'Paused',
      allocatedMinutes: 60,
      intervals: [
        {
          start: twoHoursAgo,
          end: twoHoursAgo + 2800 * 1000, // 46m 40s
        },
      ],
      notes: [
        {
          id: 'note_rl_1',
          createdAt: new Date(twoHoursAgo + 1200 * 1000).toISOString(),
          updatedAt: new Date(twoHoursAgo + 1200 * 1000).toISOString(),
          content: 'Drafted sliding window algorithm. Pausing to attend client sync.',
        },
      ],
      createdAt: new Date(twoHoursAgo).toISOString(),
      updatedAt: new Date(twoHoursAgo + 2800 * 1000).toISOString(),
    },
    task_tokens: {
      id: 'task_tokens',
      parentId: 'folder_design',
      title: 'Build Dark / Light Dynamic CSS Token System',
      description: 'Harmonize neutral surface brightness, border contrast, and semantic accent colors.',
      state: 'Completed',
      allocatedMinutes: 40,
      intervals: [
        {
          start: twoHoursAgo,
          end: twoHoursAgo + 3120 * 1000, // 52 minutes (Delayed by 12 mins -> Red indicator test case)
        },
      ],
      notes: [
        {
          id: 'note_ds_1',
          createdAt: new Date(twoHoursAgo + 1500 * 1000).toISOString(),
          updatedAt: new Date(twoHoursAgo + 1500 * 1000).toISOString(),
          content: 'WCAG AA contrast verified across all semantic states.',
        },
      ],
      createdAt: new Date(threeHoursAgo).toISOString(),
      updatedAt: new Date(twoHoursAgo + 3120 * 1000).toISOString(),
    },
    task_typography: {
      id: 'task_typography',
      parentId: 'folder_design',
      title: 'Configure Tabular Numerals for Timers & Metrics',
      description: 'Ensure JetBrains Mono and tabular-nums are enforced across all clocks to prevent layout jitter.',
      state: 'Ready',
      allocatedMinutes: 20,
      intervals: [],
      notes: [],
      createdAt: new Date(oneHourAgo).toISOString(),
      updatedAt: new Date(oneHourAgo).toISOString(),
    },
    task_docs: {
      id: 'task_docs',
      parentId: 'folder_marketing',
      title: 'Draft Interactive Keyboard Shortcuts Guide',
      description: 'Document Space for play/pause, Cmd+K for search, and Esc to clear selection.',
      state: 'Ready',
      allocatedMinutes: 30,
      intervals: [],
      notes: [],
      createdAt: new Date(twoHoursAgo).toISOString(),
      updatedAt: new Date(twoHoursAgo).toISOString(),
    },
    task_demo_video: {
      id: 'task_demo_video',
      parentId: 'folder_marketing',
      title: 'Record 60-Second ChronoFlow Workflow Walkthrough',
      description: 'Showcase starting a task, auto-cascading metrics to parent folder, and adding chronological notes.',
      state: 'Draft',
      allocatedMinutes: 90,
      intervals: [],
      notes: [],
      createdAt: new Date(oneHourAgo).toISOString(),
      updatedAt: new Date(oneHourAgo).toISOString(),
    },
  };

  return {
    containers,
    tasks,
    activeTaskId: 'task_auth_review',
  };
}
