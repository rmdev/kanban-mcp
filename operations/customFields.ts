/**
 * @fileoverview Custom field operations for the MCP Kanban server (Planka v2)
 *
 * Planka v2 custom fields architecture:
 * - "Base Custom Field Groups" are templates at the project level
 *   (`POST /projects/{projectId}/base-custom-field-groups`)
 * - "Custom Field Groups" are instantiated either on a board or on a card
 *   (`POST /boards/{boardId}/custom-field-groups`,
 *    `POST /cards/{cardId}/custom-field-groups`)
 * - "Custom Fields" are the individual fields inside a group
 *   (`POST /base-custom-field-groups/{id}/custom-fields`,
 *    `POST /custom-field-groups/{id}/custom-fields`,
 *    `PATCH /custom-fields/{id}`,
 *    `DELETE /custom-fields/{id}`)
 * - "Custom Field Values" hold the value per card
 *   (`PATCH /cards/{cardId}/custom-field-values/customFieldGroupId:{g}:customFieldId:${f}`,
 *    `DELETE /cards/{cardId}/custom-field-value/customFieldGroupId:{g}:customFieldId:${f}`)
 *
 * NOTE: The DELETE endpoint in v2 has a known swagger bug – the path uses the
 * singular `custom-field-value` (whereas the PATCH uses the plural
 * `custom-field-values`). We send the path as defined in the v2 swagger.
 *
 * Reading strategy: `getCard`/`getBoard` already return all related
 * `customFieldGroups`, `customFields` and `customFieldValues` in `included`.
 * This module uses those embedded reads where possible and falls back to
 * `getCustomFieldGroup(id)` for richer per-group details.
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";
import {
  PlankaCustomFieldGroupSchema,
  PlankaCustomFieldSchema,
  PlankaCustomFieldValueSchema,
} from "../common/types.js";

export const GetCustomFieldGroupSchema = z.object({
  id: z.string().describe("Custom field group ID"),
});

export const GetCardCustomFieldValuesSchema = z.object({
  cardId: z.string().describe("Card ID"),
});

export const GetBoardCustomFieldsSchema = z.object({
  boardId: z.string().describe("Board ID"),
});

export const SetCustomFieldValueSchema = z.object({
  cardId: z.string().describe("Card ID"),
  customFieldGroupId: z
    .string()
    .describe("ID of the custom field group the value belongs to"),
  customFieldId: z.string().describe("ID of the custom field to set"),
  content: z
    .string()
    .max(512)
    .describe("Value to set (string, max 512 chars – Planka stores all field "
      + "types as strings; the UI may render specific widgets per group)"),
});

export const DeleteCustomFieldValueSchema = z.object({
  cardId: z.string().describe("Card ID"),
  customFieldGroupId: z
    .string()
    .describe("ID of the custom field group the value belongs to"),
  customFieldId: z.string().describe("ID of the custom field value to delete"),
});

export type GetCustomFieldGroupOptions = z.infer<
  typeof GetCustomFieldGroupSchema
>;
export type GetCardCustomFieldValuesOptions = z.infer<
  typeof GetCardCustomFieldValuesSchema
>;
export type GetBoardCustomFieldsOptions = z.infer<
  typeof GetBoardCustomFieldsSchema
>;
export type SetCustomFieldValueOptions = z.infer<typeof SetCustomFieldValueSchema>;
export type DeleteCustomFieldValueOptions = z.infer<
  typeof DeleteCustomFieldValueSchema
>;

const CustomFieldGroupResponseSchema = z.object({
  item: PlankaCustomFieldGroupSchema,
  included: z
    .object({
      customFields: z.array(PlankaCustomFieldSchema).optional(),
      customFieldValues: z.array(PlankaCustomFieldValueSchema).optional(),
    })
    .optional(),
});

/**
 * Retrieves a custom field group with its custom fields and (for card-level
 * groups) the values of those fields. Returns null if the group does not
 * exist.
 */
export async function getCustomFieldGroup(id: string) {
  try {
    const response = await plankaRequest(`/api/custom-field-groups/${id}`);
    const parsed = CustomFieldGroupResponseSchema.parse(response);
    return {
      ...parsed.item,
      customFields: parsed.included?.customFields || [],
      customFieldValues: parsed.included?.customFieldValues || [],
    };
  } catch (error) {
    throw new Error(
      `Failed to get custom field group: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Returns the custom field groups visible on a card (both card-level groups
 * and board-level groups inherited from the card's board), together with the
 * field definitions and the card's values for those fields.
 *
 * In Planka v2 the card payload already includes `included.customFieldGroups`,
 * `included.customFields` and `included.customFieldValues`, so we resolve
 * everything with a single GET /api/cards/{id} call.
 */
export async function getCardCustomFields(cardId: string) {
  try {
    const response = await plankaRequest(`/api/cards/${cardId}`);
    const data = response as {
      item?: { id?: string; boardId?: string };
      included?: {
        customFieldGroups?: unknown[];
        customFields?: unknown[];
        customFieldValues?: unknown[];
      };
    };

    const groups = (data.included?.customFieldGroups ?? []) as Array<
      z.infer<typeof PlankaCustomFieldGroupSchema> & { boardId?: string | null }
    >;
    const fields = (data.included?.customFields ?? []) as Array<
      z.infer<typeof PlankaCustomFieldSchema>
    >;
    const values = (data.included?.customFieldValues ?? []) as Array<
      z.infer<typeof PlankaCustomFieldValueSchema>
    >;

    const boardId = data.item?.boardId ?? null;

    // Filter groups: card-level groups belong to this card, board-level
    // groups belong to the card's board.
    const visibleGroups = groups.filter((g) => {
      if (g.cardId === cardId) return true;
      if (boardId && g.boardId === boardId) return true;
      return false;
    });

    const visibleGroupIds = new Set(visibleGroups.map((g) => g.id));
    const visibleFields = fields.filter((f) =>
      f.customFieldGroupId && visibleGroupIds.has(f.customFieldGroupId)
    );
    const visibleFieldIds = new Set(visibleFields.map((f) => f.id));
    const visibleValues = values.filter((v) =>
      v.cardId === cardId && visibleFieldIds.has(v.customFieldId)
    );

    return {
      groups: visibleGroups.map((g) => PlankaCustomFieldGroupSchema.parse(g)),
      fields: visibleFields.map((f) => PlankaCustomFieldSchema.parse(f)),
      values: visibleValues.map((v) => PlankaCustomFieldValueSchema.parse(v)),
    };
  } catch (error) {
    throw new Error(
      `Failed to get custom fields for card ${cardId}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Returns the custom field groups defined for a board (board-level only) along
 * with their custom field definitions. Custom field values are not included –
 * they are per-card. The board response already exposes the relevant data in
 * `included.customFieldGroups` and `included.customFields`.
 */
export async function getBoardCustomFields(boardId: string) {
  try {
    const response = await plankaRequest(`/api/boards/${boardId}`);
    const data = response as {
      included?: {
        customFieldGroups?: unknown[];
        customFields?: unknown[];
      };
    };

    const groups = (data.included?.customFieldGroups ?? []) as Array<
      z.infer<typeof PlankaCustomFieldGroupSchema>
    >;
    const fields = (data.included?.customFields ?? []) as Array<
      z.infer<typeof PlankaCustomFieldSchema>
    >;

    const boardGroups = groups.filter((g) => g.boardId === boardId);
    const boardGroupIds = new Set(boardGroups.map((g) => g.id));
    const boardFields = fields.filter((f) =>
      f.customFieldGroupId && boardGroupIds.has(f.customFieldGroupId)
    );

    return {
      groups: boardGroups.map((g) => PlankaCustomFieldGroupSchema.parse(g)),
      fields: boardFields.map((f) => PlankaCustomFieldSchema.parse(f)),
    };
  } catch (error) {
    throw new Error(
      `Failed to get custom fields for board ${boardId}: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Creates or updates a custom field value for a card.
 * Planka v2 uses an upsert-style PATCH on the (cardId, groupId, fieldId)
 * tuple.
 */
export async function setCustomFieldValue(options: SetCustomFieldValueOptions) {
  try {
    const path =
      `/api/cards/${options.cardId}` +
      `/custom-field-values` +
      `/customFieldGroupId:${options.customFieldGroupId}` +
      `:customFieldId:${options.customFieldId}`;
    const response = await plankaRequest(path, {
      method: "PATCH",
      body: { content: options.content },
    });
    const item = (response as { item?: unknown }).item;
    return PlankaCustomFieldValueSchema.parse(item);
  } catch (error) {
    throw new Error(
      `Failed to set custom field value: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Deletes a custom field value for a card. The endpoint is
 * `DELETE /api/cards/{cardId}/custom-field-value/...` (singular
 * `custom-field-value` – the v2 swagger has a known typo here; the server
 * expects this exact path).
 */
export async function deleteCustomFieldValue(
  options: DeleteCustomFieldValueOptions,
) {
  try {
    const path =
      `/api/cards/${options.cardId}` +
      `/custom-field-value` +
      `/customFieldGroupId:${options.customFieldGroupId}` +
      `:customFieldId:${options.customFieldId}`;
    const response = await plankaRequest(path, {
      method: "DELETE",
    });
    const item = (response as { item?: unknown }).item;
    return PlankaCustomFieldValueSchema.parse(item);
  } catch (error) {
    throw new Error(
      `Failed to delete custom field value: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
