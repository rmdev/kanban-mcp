/**
 * @fileoverview List operations for the MCP Kanban server (Planka v2)
 *
 * Planka v2 changes:
 * - Lists have `type` (active|closed|archive|trash) and `color`
 * - `getLists` is not a single endpoint; lists are obtained via `getBoard`
 * - Update list can move list between boards
 * - New endpoints: `/api/lists/{id}/clear`, `/api/lists/{id}/sort`, `/api/lists/{id}/move-cards`
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";
import { PlankaListSchema, ListColorSchema } from "../common/types.js";

export const CreateListSchema = z.object({
  boardId: z.string().describe("Board ID"),
  type: z.enum(["active", "closed"]).default("active").describe(
    "Type of list",
  ),
  position: z.number().describe("List position"),
  name: z.string().describe("List name"),
});

export const GetListSchema = z.object({
  id: z.string().describe("List ID"),
});

export const UpdateListSchema = z.object({
  id: z.string().describe("List ID"),
  boardId: z.string().optional().describe("Board ID to move list to"),
  type: z.enum(["active", "closed"]).optional().describe("New list type"),
  position: z.number().optional().describe("New position"),
  name: z.string().optional().describe("New list name"),
  color: ListColorSchema.nullable().optional().describe("List color"),
});

export const DeleteListSchema = z.object({
  id: z.string().describe("List ID"),
});

export type CreateListOptions = z.infer<typeof CreateListSchema>;
export type UpdateListOptions = z.infer<typeof UpdateListSchema>;

const ListResponseSchema = z.object({
  item: PlankaListSchema,
  included: z.record(z.any()).optional(),
});

const ListsResponseSchema = z.object({
  items: z.array(PlankaListSchema),
  included: z.record(z.any()).optional(),
});

export async function createList(options: CreateListOptions) {
  try {
    const response = await plankaRequest(
      `/api/boards/${options.boardId}/lists`,
      {
        method: "POST",
        body: {
          type: options.type,
          position: options.position,
          name: options.name,
        },
      },
    );
    const parsedResponse = ListResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to create list: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function getLists(boardId: string) {
  try {
    const response = await plankaRequest(`/api/boards/${boardId}`);
    const data = response as { included?: { lists?: unknown[] } };
    const lists = (data.included?.lists as z.infer<typeof PlankaListSchema>[]) ||
      [];
    const parsed = z.array(PlankaListSchema).parse(lists);
    return parsed;
  } catch (error) {
    throw new Error(
      `Failed to get lists: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function getList(id: string) {
  try {
    const response = await plankaRequest(`/api/lists/${id}`);
    const parsedResponse = ListResponseSchema.parse(response);
    return {
      ...parsedResponse.item,
      included: parsedResponse.included || {},
    };
  } catch (error) {
    throw new Error(
      `Failed to get list: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function updateList(
  id: string,
  options: Partial<Omit<UpdateListOptions, "id">>,
) {
  try {
    const body: Record<string, unknown> = {};
    if (options.boardId !== undefined) body.boardId = options.boardId;
    if (options.type !== undefined) body.type = options.type;
    if (options.position !== undefined) body.position = options.position;
    if (options.name !== undefined) body.name = options.name;
    if (options.color !== undefined) body.color = options.color;

    const response = await plankaRequest(`/api/lists/${id}`, {
      method: "PATCH",
      body,
    });
    const parsedResponse = ListResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to update list: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function deleteList(id: string) {
  try {
    const response = await plankaRequest(`/api/lists/${id}`, {
      method: "DELETE",
    });
    const parsedResponse = ListResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to delete list: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
