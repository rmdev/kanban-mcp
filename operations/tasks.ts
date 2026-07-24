/**
 * @fileoverview Task operations for the MCP Kanban server (Planka v2)
 *
 * Planka v2 changes (major redesign):
 * - Tasks are no longer directly attached to cards
 * - Cards have one or more "Task Lists" (e.g. "Development Tasks", "QA Tasks")
 * - Tasks belong to a Task List (`taskListId`) and have `linkedCardId`, `assigneeUserId`
 * - The endpoint `/api/cards/{cardId}/tasks` no longer exists
 *   Use `/api/task-lists/{taskListId}/tasks` instead
 * - `completeTask` is removed; use `updateTask(id, { isCompleted: true })`
 * - `getTasks(cardId)` fetches all task lists of a card and flattens their tasks
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";
import {
  PlankaTaskSchema,
  PlankaTaskListSchema,
} from "../common/types.js";

export const CreateTaskListSchema = z.object({
  cardId: z.string().describe("Card ID"),
  position: z.number().describe("Position of the task list"),
  name: z.string().describe("Task list name"),
  showOnFrontOfCard: z.boolean().optional().describe(
    "Show on the front of the card",
  ),
  hideCompletedTasks: z.boolean().optional().describe(
    "Hide completed tasks",
  ),
});

export const GetTaskListSchema = z.object({
  id: z.string().describe("Task list ID"),
});

export const UpdateTaskListSchema = z.object({
  id: z.string().describe("Task list ID"),
  position: z.number().optional().describe("New position"),
  name: z.string().optional().describe("New name"),
  showOnFrontOfCard: z.boolean().optional(),
  hideCompletedTasks: z.boolean().optional(),
});

export const DeleteTaskListSchema = z.object({
  id: z.string().describe("Task list ID"),
});

export const CreateTaskSchema = z.object({
  taskListId: z.string().describe("Task list ID"),
  position: z.number().optional().describe("Task position (default: 65535)"),
  name: z.string().optional().describe(
    "Task name (required if no linkedCardId)",
  ),
  linkedCardId: z.string().optional().describe("Linked card ID"),
  isCompleted: z.boolean().optional().describe("Whether task is completed"),
});

export const UpdateTaskSchema = z.object({
  id: z.string().describe("Task ID"),
  taskListId: z.string().optional().describe("Task list to move task to"),
  assigneeUserId: z.string().nullable().optional().describe(
    "User ID to assign (null to unassign)",
  ),
  position: z.number().optional().describe("New position"),
  name: z.string().optional().describe("New name"),
  isCompleted: z.boolean().optional().describe("Whether task is completed"),
});

export const DeleteTaskSchema = z.object({
  id: z.string().describe("Task ID"),
});

export type CreateTaskListOptions = z.infer<typeof CreateTaskListSchema>;
export type CreateTaskOptions = z.infer<typeof CreateTaskSchema>;
export type UpdateTaskOptions = z.infer<typeof UpdateTaskSchema>;

const TaskListResponseSchema = z.object({
  item: PlankaTaskListSchema,
  included: z
    .object({
      tasks: z.array(PlankaTaskSchema).optional(),
    })
    .optional(),
});

const TaskListItemResponseSchema = z.object({
  item: PlankaTaskListSchema,
  included: z.record(z.any()).optional(),
});

const TaskResponseSchema = z.object({
  item: PlankaTaskSchema,
  included: z.record(z.any()).optional(),
});

// Task List operations
export async function createTaskList(options: CreateTaskListOptions) {
  try {
    const response = await plankaRequest(
      `/api/cards/${options.cardId}/task-lists`,
      {
        method: "POST",
        body: {
          position: options.position,
          name: options.name,
          showOnFrontOfCard: options.showOnFrontOfCard,
          hideCompletedTasks: options.hideCompletedTasks,
        },
      },
    );
    const parsedResponse = TaskListItemResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to create task list: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function getTaskList(id: string) {
  try {
    const response = await plankaRequest(`/api/task-lists/${id}`);
    const parsedResponse = TaskListResponseSchema.parse(response);
    return {
      ...parsedResponse.item,
      tasks: parsedResponse.included?.tasks || [],
    };
  } catch (error) {
    throw new Error(
      `Failed to get task list: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function updateTaskList(
  id: string,
  options: Partial<Omit<z.infer<typeof UpdateTaskListSchema>, "id">>,
) {
  try {
    const body: Record<string, unknown> = {};
    if (options.position !== undefined) body.position = options.position;
    if (options.name !== undefined) body.name = options.name;
    if (options.showOnFrontOfCard !== undefined) {
      body.showOnFrontOfCard = options.showOnFrontOfCard;
    }
    if (options.hideCompletedTasks !== undefined) {
      body.hideCompletedTasks = options.hideCompletedTasks;
    }

    const response = await plankaRequest(`/api/task-lists/${id}`, {
      method: "PATCH",
      body,
    });
    const parsedResponse = TaskListItemResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to update task list: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function deleteTaskList(id: string) {
  try {
    const response = await plankaRequest(`/api/task-lists/${id}`, {
      method: "DELETE",
    });
    const parsedResponse = TaskListItemResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to delete task list: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

// Task operations
export async function createTask(options: CreateTaskOptions) {
  try {
    const response = await plankaRequest(
      `/api/task-lists/${options.taskListId}/tasks`,
      {
        method: "POST",
        body: {
          position: options.position,
          name: options.name,
          linkedCardId: options.linkedCardId,
          isCompleted: options.isCompleted,
        },
      },
    );
    const parsedResponse = TaskResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to create task: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function getTask(id: string) {
  // Planka v2 does NOT expose GET /api/tasks/{id}.
  // Tasks are only readable as part of a task list's `included.tasks` array
  // (see `getTaskList(id)`). For mutation operations (PATCH/DELETE) the
  // endpoint exists, so we throw a helpful error here.
  throw new Error(
    "getTask(id) is not supported in Planka v2: there is no GET /api/tasks/{id} endpoint. " +
      "Use getTaskList(taskListId) which returns the task list with all its tasks " +
      "in `included.tasks`.",
  );
}

export async function updateTask(
  id: string,
  options: Partial<Omit<UpdateTaskOptions, "id">>,
) {
  try {
    const body: Record<string, unknown> = {};
    if (options.taskListId !== undefined) body.taskListId = options.taskListId;
    if (options.assigneeUserId !== undefined) {
      body.assigneeUserId = options.assigneeUserId;
    }
    if (options.position !== undefined) body.position = options.position;
    if (options.name !== undefined) body.name = options.name;
    if (options.isCompleted !== undefined) body.isCompleted = options.isCompleted;

    const response = await plankaRequest(`/api/tasks/${id}`, {
      method: "PATCH",
      body,
    });
    const parsedResponse = TaskResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to update task: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function deleteTask(id: string) {
  try {
    const response = await plankaRequest(`/api/tasks/${id}`, {
      method: "DELETE",
    });
    const parsedResponse = TaskResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to delete task: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Fetches all tasks of a card.
 * In Planka v2, tasks are nested in task lists. This function reads the card
 * to find all task lists (and their tasks in the `included` data).
 */
export async function getTasks(cardId: string) {
  try {
    const response = await plankaRequest(`/api/cards/${cardId}`);
    const data = response as {
      included?: { taskLists?: unknown[]; tasks?: unknown[] };
    };
    const taskLists = data.included?.taskLists as
      | z.infer<typeof PlankaTaskListSchema>[]
      | undefined;
    const tasks = data.included?.tasks as
      | z.infer<typeof PlankaTaskSchema>[]
      | undefined;
    const tasksByList = new Map<string, unknown[]>();
    for (const t of tasks ?? []) {
      const task = t as { taskListId?: string };
      if (task.taskListId) {
        if (!tasksByList.has(task.taskListId)) {
          tasksByList.set(task.taskListId, []);
        }
        tasksByList.get(task.taskListId)!.push(t);
      }
    }
    const allTasks: z.infer<typeof PlankaTaskSchema>[] = [];
    for (const tl of taskLists ?? []) {
      const listTasks = (tasksByList.get(tl.id) || []) as z.infer<
        typeof PlankaTaskSchema
      >[];
      allTasks.push(...listTasks);
    }
    return z.array(PlankaTaskSchema).parse(allTasks);
  } catch (error) {
    return [];
  }
}

/**
 * Convenience: marks a task as completed.
 * In Planka v2 this is just an updateTask with isCompleted: true.
 */
export async function completeTask(id: string) {
  return updateTask(id, { isCompleted: true });
}

/**
 * Convenience: batch create multiple tasks within the same task list.
 */
export async function batchCreateTasks(
  options: { taskListId: string; tasks: Array<{ name: string }> },
) {
  const results = [];
  let position = 65535;
  for (const t of options.tasks) {
    const created = await createTask({
      taskListId: options.taskListId,
      name: t.name,
      position,
    });
    results.push(created);
    position += 65535;
  }
  return { successes: results, errors: [] };
}
