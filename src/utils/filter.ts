import { ContainerEntity, TaskEntity, WorkflowFilter, ItemFilter, TaskState } from '../types';

/**
 * Checks whether a task satisfies the active workflow, item (deletion), and search filters.
 * Supports multi-state selection (OR matching logic).
 */
export function taskMatchesFilter(
  task: TaskEntity,
  workflowFilter: WorkflowFilter | TaskState[],
  itemFilter: ItemFilter,
  searchQuery: string
): boolean {
  // 1. Deletion / Item state filter
  if (itemFilter === 'active' && task.isDeleted) return false;
  if (itemFilter === 'deleted' && !task.isDeleted) return false;

  // 2. Workflow state filter (Multi-state OR logic)
  if (Array.isArray(workflowFilter)) {
    if (workflowFilter.length > 0 && !workflowFilter.includes(task.state)) {
      return false;
    }
  } else if (workflowFilter !== 'All' && task.state !== workflowFilter) {
    return false;
  }

  // 3. Search query filter
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    const titleMatch = task.title.toLowerCase().includes(q);
    const descMatch = task.description ? task.description.toLowerCase().includes(q) : false;
    if (!titleMatch && !descMatch) return false;
  }

  return true;
}

/**
 * Checks whether any direct or indirect descendant task or child container matches the filter.
 */
export function containerHasMatchingDescendants(
  containerId: string,
  containers: Record<string, ContainerEntity>,
  tasks: Record<string, TaskEntity>,
  workflowFilter: WorkflowFilter | TaskState[],
  itemFilter: ItemFilter,
  searchQuery: string
): boolean {
  // Check direct tasks
  for (const t of Object.values(tasks)) {
    if (t.parentId === containerId && taskMatchesFilter(t, workflowFilter, itemFilter, searchQuery)) {
      return true;
    }
  }

  // Check sub-containers recursively
  for (const c of Object.values(containers)) {
    if (c.parentId === containerId) {
      if (containerMatchesFilter(c, containers, tasks, workflowFilter, itemFilter, searchQuery)) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Checks whether a container should be rendered under current filter rules.
 */
export function containerMatchesFilter(
  container: ContainerEntity,
  containers: Record<string, ContainerEntity>,
  tasks: Record<string, TaskEntity>,
  workflowFilter: WorkflowFilter | TaskState[],
  itemFilter: ItemFilter,
  searchQuery: string
): boolean {
  const isWorkflowActive = Array.isArray(workflowFilter)
    ? workflowFilter.length > 0
    : workflowFilter !== 'All';

  // If filtering for active items only and this container is soft-deleted, exclude it
  if (itemFilter === 'active' && container.isDeleted) {
    return false;
  }

  // If filtering for deleted items (Trash):
  if (itemFilter === 'deleted') {
    if (container.isDeleted) {
      if (isWorkflowActive) {
        return containerHasMatchingDescendants(container.id, containers, tasks, workflowFilter, itemFilter, searchQuery);
      }
      return true;
    }
    // If container is active but has deleted descendants, keep it visible so user can navigate
    return containerHasMatchingDescendants(container.id, containers, tasks, workflowFilter, itemFilter, searchQuery);
  }

  // If workflow multi-state filter is active
  if (isWorkflowActive) {
    return containerHasMatchingDescendants(container.id, containers, tasks, workflowFilter, itemFilter, searchQuery);
  }

  // If search query is active
  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase();
    const titleMatch = container.title.toLowerCase().includes(q);
    const descMatch = container.description ? container.description.toLowerCase().includes(q) : false;
    if (titleMatch || descMatch) return true;
    return containerHasMatchingDescendants(container.id, containers, tasks, workflowFilter, itemFilter, searchQuery);
  }

  return true;
}
