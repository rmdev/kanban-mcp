/**
 * @fileoverview Board membership operations for the MCP Kanban server (Planka v2)
 *
 * Planka v2 changes:
 * - BoardMembership has `projectId` (denormalized) and `canComment` (applies only to viewers)
 * - `getBoardMemberships` reads from the board's `included.boardMemberships` field
 *   since there is no dedicated endpoint in v2
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";
import { PlankaBoardMembershipSchema } from "../common/types.js";

export const CreateBoardMembershipSchema = z.object({
  boardId: z.string().describe("Board ID"),
  userId: z.string().describe("User ID"),
  role: z.enum(["editor", "viewer"]).describe(
    "Membership role (editor or viewer)",
  ),
});

export const GetBoardMembershipsSchema = z.object({
  boardId: z.string().describe("Board ID"),
});

export const GetBoardMembershipSchema = z.object({
  id: z.string().describe("Board Membership ID"),
});

export const UpdateBoardMembershipSchema = z.object({
  id: z.string().describe("Board Membership ID"),
  role: z.enum(["editor", "viewer"]).optional().describe(
    "Membership role (editor or viewer)",
  ),
  canComment: z.boolean().nullable().optional().describe(
    "Whether the user can comment on cards (only applies to viewers)",
  ),
});

export const DeleteBoardMembershipSchema = z.object({
  id: z.string().describe("Board Membership ID"),
});

export type CreateBoardMembershipOptions = z.infer<
  typeof CreateBoardMembershipSchema
>;

export type UpdateBoardMembershipOptions = z.infer<
  typeof UpdateBoardMembershipSchema
>;

const BoardMembershipResponseSchema = z.object({
  item: PlankaBoardMembershipSchema,
  included: z.record(z.any()).optional(),
});

export async function createBoardMembership(
  options: CreateBoardMembershipOptions,
) {
  try {
    const response = await plankaRequest(
      `/api/boards/${options.boardId}/board-memberships`,
      {
        method: "POST",
        body: {
          userId: options.userId,
          role: options.role,
        },
      },
    );
    const parsedResponse = BoardMembershipResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to create board membership: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Retrieves all memberships for a specific board.
 * Planka v2 has no dedicated endpoint for this; we read them from the board response.
 */
export async function getBoardMemberships(boardId: string) {
  try {
    const response = await plankaRequest(`/api/boards/${boardId}`);
    const data = response as {
      included?: { boardMemberships?: unknown[] };
    };
    const memberships =
      (data.included?.boardMemberships as z.infer<
        typeof PlankaBoardMembershipSchema
      >[]) || [];
    return z.array(PlankaBoardMembershipSchema).parse(memberships);
  } catch (error) {
    return [];
  }
}

export async function getBoardMembership(id: string) {
  try {
    const response = await plankaRequest(`/api/board-memberships/${id}`);
    const parsedResponse = BoardMembershipResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to get board membership: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function updateBoardMembership(
  id: string,
  options: Partial<Omit<UpdateBoardMembershipOptions, "id">>,
) {
  try {
    const body: Record<string, unknown> = {};
    if (options.role !== undefined) body.role = options.role;
    if (options.canComment !== undefined) body.canComment = options.canComment;

    const response = await plankaRequest(`/api/board-memberships/${id}`, {
      method: "PATCH",
      body,
    });
    const parsedResponse = BoardMembershipResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to update board membership: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function deleteBoardMembership(id: string) {
  try {
    await plankaRequest(`/api/board-memberships/${id}`, {
      method: "DELETE",
    });
    return { success: true };
  } catch (error) {
    throw new Error(
      `Failed to delete board membership: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
