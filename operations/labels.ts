/**
 * @fileoverview Label operations for the MCP Kanban server (Planka v2)
 *
 * Planka v2 changes:
 * - Label color enum has been completely overhauled (v1 had ~24 colors, v2 has 41)
 * - Card labels are managed via `/api/cards/{cardId}/card-labels` endpoints
 *   (path now includes `card-labels` instead of `labels`)
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";
import { PlankaLabelSchema, LabelColorSchema } from "../common/types.js";

export const CreateLabelSchema = z.object({
  boardId: z.string().describe("Board ID"),
  name: z.string().describe("Label name"),
  color: LabelColorSchema.describe("Label color"),
  position: z.number().describe("Label position"),
});

export const GetLabelsSchema = z.object({
  boardId: z.string().describe("Board ID"),
});

export const UpdateLabelSchema = z.object({
  id: z.string().describe("Label ID"),
  name: z.string().optional().describe("New label name"),
  color: LabelColorSchema.optional().describe("New label color"),
  position: z.number().optional().describe("New position"),
});

export const DeleteLabelSchema = z.object({
  id: z.string().describe("Label ID"),
});

export const AddLabelToCardSchema = z.object({
  cardId: z.string().describe("Card ID"),
  labelId: z.string().describe("Label ID"),
});

export const RemoveLabelFromCardSchema = z.object({
  cardId: z.string().describe("Card ID"),
  labelId: z.string().describe("Label ID"),
});

export type CreateLabelOptions = z.infer<typeof CreateLabelSchema>;
export type UpdateLabelOptions = z.infer<typeof UpdateLabelSchema>;

const LabelResponseSchema = z.object({
  item: PlankaLabelSchema,
  included: z.record(z.any()).optional(),
});

const LabelsResponseSchema = z.object({
  items: z.array(PlankaLabelSchema),
  included: z.record(z.any()).optional(),
});

const CardLabelResponseSchema = z.object({
  item: z.object({
    id: z.string(),
    cardId: z.string(),
    labelId: z.string(),
    createdAt: z.string().nullish(),
    updatedAt: z.string().nullish(),
  }),
  included: z.record(z.any()).optional(),
});

export async function createLabel(options: CreateLabelOptions) {
  try {
    const response = await plankaRequest(
      `/api/boards/${options.boardId}/labels`,
      {
        method: "POST",
        body: {
          position: options.position,
          name: options.name,
          color: options.color,
        },
      },
    );
    const parsedResponse = LabelResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to create label: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Retrieves all labels for a board.
 * Planka v2 has no dedicated endpoint; we read them from the board's included data.
 */
export async function getLabels(boardId: string) {
  try {
    const response = await plankaRequest(`/api/boards/${boardId}`);
    const data = response as { included?: { labels?: unknown[] } };
    const labels = (data.included?.labels as z.infer<typeof PlankaLabelSchema>[]) ||
      [];
    return z.array(PlankaLabelSchema).parse(labels);
  } catch (error) {
    return [];
  }
}

export async function updateLabel(
  id: string,
  options: Partial<Omit<UpdateLabelOptions, "id">>,
) {
  try {
    const body: Record<string, unknown> = {};
    if (options.name !== undefined) body.name = options.name;
    if (options.color !== undefined) body.color = options.color;
    if (options.position !== undefined) body.position = options.position;

    const response = await plankaRequest(`/api/labels/${id}`, {
      method: "PATCH",
      body,
    });
    const parsedResponse = LabelResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to update label: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function deleteLabel(id: string) {
  try {
    const response = await plankaRequest(`/api/labels/${id}`, {
      method: "DELETE",
    });
    const parsedResponse = LabelResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to delete label: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function addLabelToCard(cardId: string, labelId: string) {
  try {
    const response = await plankaRequest(
      `/api/cards/${cardId}/card-labels`,
      {
        method: "POST",
        body: { labelId },
      },
    );
    const parsedResponse = CardLabelResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to add label to card: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function removeLabelFromCard(cardId: string, labelId: string) {
  try {
    await plankaRequest(
      `/api/cards/${cardId}/card-labels/labelId:${labelId}`,
      {
        method: "DELETE",
      },
    );
    return { success: true };
  } catch (error) {
    throw new Error(
      `Failed to remove label from card: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
