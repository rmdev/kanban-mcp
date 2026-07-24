/**
 * @fileoverview Board operations for the MCP Kanban server (Planka v2)
 *
 * Planka v2 changes:
 * - Board create uses multipart/form-data (or JSON without position depending on version)
 * - Boards have `defaultView`, `defaultCardType`, `limitCardTypesToDefaultOne`,
 *   `alwaysDisplayCardCreator`, `expandTaskListsByDefault`
 * - `getBoard` returns the board with all included data (lists, cards, etc.)
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";
import { PlankaBoardSchema } from "../common/types.js";

export const CreateBoardSchema = z.object({
  projectId: z.string().describe("Project ID"),
  name: z.string().describe("Board name"),
  position: z.number().describe("Board position"),
});

export const GetBoardSchema = z.object({
  id: z.string().describe("Board ID"),
});

export const UpdateBoardSchema = z.object({
  id: z.string().describe("Board ID"),
  name: z.string().optional().describe("New board name"),
  position: z.number().optional().describe("New position"),
  defaultView: z.enum(["kanban", "grid", "list"]).optional().describe(
    "Default view",
  ),
  defaultCardType: z.enum(["project", "story"]).optional().describe(
    "Default card type for new cards",
  ),
  limitCardTypesToDefaultOne: z.boolean().optional().describe(
    "Whether to limit card types to default one",
  ),
  alwaysDisplayCardCreator: z.boolean().optional().describe(
    "Whether to always display card creator",
  ),
  expandTaskListsByDefault: z.boolean().optional().describe(
    "Whether to expand task lists by default",
  ),
});

export const DeleteBoardSchema = z.object({
  id: z.string().describe("Board ID"),
});

export type CreateBoardOptions = z.infer<typeof CreateBoardSchema>;
export type UpdateBoardOptions = z.infer<typeof UpdateBoardSchema>;

const BoardResponseSchema = z.object({
  item: PlankaBoardSchema,
  included: z.record(z.any()).optional(),
});

const BoardsResponseSchema = z.object({
  items: z.array(PlankaBoardSchema),
  included: z.record(z.any()).optional(),
});

export async function createBoard(options: CreateBoardOptions) {
  try {
    const response = await plankaRequest(
      `/api/projects/${options.projectId}/boards`,
      {
        method: "POST",
        body: {
          position: options.position,
          name: options.name,
        },
      },
    );
    const parsedResponse = BoardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to create board: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function getBoard(id: string) {
  try {
    const response = await plankaRequest(`/api/boards/${id}`);
    const parsedResponse = BoardResponseSchema.parse(response);
    return {
      ...parsedResponse.item,
      included: parsedResponse.included || {},
    };
  } catch (error) {
    throw new Error(
      `Failed to get board: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function updateBoard(
  id: string,
  options: Partial<Omit<UpdateBoardOptions, "id">>,
) {
  try {
    const body: Record<string, unknown> = {};
    if (options.name !== undefined) body.name = options.name;
    if (options.position !== undefined) body.position = options.position;
    if (options.defaultView !== undefined) body.defaultView = options.defaultView;
    if (options.defaultCardType !== undefined) {
      body.defaultCardType = options.defaultCardType;
    }
    if (options.limitCardTypesToDefaultOne !== undefined) {
      body.limitCardTypesToDefaultOne = options.limitCardTypesToDefaultOne;
    }
    if (options.alwaysDisplayCardCreator !== undefined) {
      body.alwaysDisplayCardCreator = options.alwaysDisplayCardCreator;
    }
    if (options.expandTaskListsByDefault !== undefined) {
      body.expandTaskListsByDefault = options.expandTaskListsByDefault;
    }

    const response = await plankaRequest(`/api/boards/${id}`, {
      method: "PATCH",
      body,
    });
    const parsedResponse = BoardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to update board: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function deleteBoard(id: string) {
  try {
    const response = await plankaRequest(`/api/boards/${id}`, {
      method: "DELETE",
    });
    const parsedResponse = BoardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to delete board: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
