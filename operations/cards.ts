/**
 * @fileoverview Card operations for the MCP Kanban server (Planka v2)
 *
 * Planka v2 changes:
 * - Create card requires `type` (project|story)
 * - Cards have `boardId` (denormalized), `creatorUserId`, `prevListId`,
 *   `coverAttachmentId`, `isDueCompleted`, `commentsTotal`, `isClosed`, `listChangedAt`
 * - `isCompleted` field is REMOVED (replaced by `isDueCompleted`)
 * - `getCards(listId)` only works for endless (active) lists
 * - `getCard` response includes task lists, tasks, attachments, etc. in `included`
 * - `moveCard` is just an `updateCard` with new `listId` and `position`
 * - `duplicateCard` is now a dedicated POST `/api/cards/{id}/duplicate` endpoint
 * - `readCardNotifications` is a new endpoint
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";
import { PlankaCardSchema, PlankaStopwatchSchema } from "../common/types.js";

export const CreateCardSchema = z.object({
  listId: z.string().describe("List ID"),
  type: z.enum(["project", "story"]).default("project").describe(
    "Card type",
  ),
  position: z.number().optional().describe(
    "Card position (defaults to 65535)",
  ),
  name: z.string().describe("Card name"),
  description: z.string().optional().describe("Card description"),
  dueDate: z.string().optional().describe("Card due date (ISO format)"),
  isDueCompleted: z.boolean().optional().describe(
    "Whether the due date is completed",
  ),
  stopwatch: PlankaStopwatchSchema.nullable().optional(),
});

export const GetCardsSchema = z.object({
  listId: z.string().describe("List ID"),
});

export const GetCardSchema = z.object({
  id: z.string().describe("Card ID"),
});

export const UpdateCardSchema = z.object({
  id: z.string().describe("Card ID"),
  boardId: z.string().optional().describe("Board ID to move card to"),
  listId: z.string().optional().describe("List ID to move card to"),
  coverAttachmentId: z.string().nullable().optional(),
  type: z.enum(["project", "story"]).optional().describe("Card type"),
  position: z.number().optional().describe("Card position"),
  name: z.string().optional().describe("Card name"),
  description: z.string().nullable().optional().describe(
    "Card description",
  ),
  dueDate: z.string().nullable().optional().describe(
    "Card due date (ISO format)",
  ),
  isDueCompleted: z.boolean().optional().describe(
    "Whether the due date is completed",
  ),
  stopwatch: PlankaStopwatchSchema.nullable().optional(),
});

export const MoveCardSchema = z.object({
  id: z.string().describe("Card ID"),
  listId: z.string().describe("Target list ID"),
  position: z.number().optional().describe(
    "Card position in the target list (default: 65535)",
  ),
  boardId: z.string().optional().describe(
    "Target board ID (if moving between boards)",
  ),
});

export const DuplicateCardSchema = z.object({
  id: z.string().describe("Card ID to duplicate"),
  position: z.number().optional().describe(
    "Position for the duplicated card (default: 65535)",
  ),
});

export const DeleteCardSchema = z.object({
  id: z.string().describe("Card ID"),
});

export const StartCardStopwatchSchema = z.object({
  id: z.string().describe("Card ID"),
});

export const StopCardStopwatchSchema = z.object({
  id: z.string().describe("Card ID"),
});

export const GetCardStopwatchSchema = z.object({
  id: z.string().describe("Card ID"),
});

export const ResetCardStopwatchSchema = z.object({
  id: z.string().describe("Card ID"),
});

export type CreateCardOptions = z.infer<typeof CreateCardSchema>;
export type UpdateCardOptions = z.infer<typeof UpdateCardSchema>;
export type MoveCardOptions = z.infer<typeof MoveCardSchema>;
export type DuplicateCardOptions = z.infer<typeof DuplicateCardSchema>;

const CardResponseSchema = z.object({
  item: PlankaCardSchema,
  included: z.record(z.any()).optional(),
});

const CardsResponseSchema = z.object({
  items: z.array(PlankaCardSchema),
  included: z.record(z.any()).optional(),
});

export async function createCard(options: CreateCardOptions) {
  try {
    const response = await plankaRequest(
      `/api/lists/${options.listId}/cards`,
      {
        method: "POST",
        body: {
          type: options.type,
          position: options.position,
          name: options.name,
          description: options.description,
          dueDate: options.dueDate,
          isDueCompleted: options.isDueCompleted,
          stopwatch: options.stopwatch,
        },
      },
    );
    const parsedResponse = CardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to create card: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function getCards(listId: string) {
  try {
    const response = await plankaRequest(`/api/lists/${listId}/cards`);
    const parsedResponse = CardsResponseSchema.parse(response);
    return parsedResponse.items;
  } catch (error) {
    throw new Error(
      `Failed to get cards: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function getCard(id: string) {
  try {
    const response = await plankaRequest(`/api/cards/${id}`);
    const parsedResponse = CardResponseSchema.parse(response);
    return {
      ...parsedResponse.item,
      included: parsedResponse.included || {},
    };
  } catch (error) {
    throw new Error(
      `Failed to get card: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function updateCard(
  id: string,
  options: Partial<Omit<UpdateCardOptions, "id">>,
) {
  try {
    const body: Record<string, unknown> = {};
    for (
      const key of [
        "boardId",
        "listId",
        "coverAttachmentId",
        "type",
        "position",
        "name",
        "description",
        "dueDate",
        "isDueCompleted",
        "stopwatch",
      ] as const
    ) {
      if (options[key] !== undefined) body[key] = options[key];
    }

    const response = await plankaRequest(`/api/cards/${id}`, {
      method: "PATCH",
      body,
    });
    const parsedResponse = CardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to update card: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function moveCard(
  cardId: string,
  listId: string,
  position: number = 65535,
  boardId?: string,
) {
  try {
    const response = await plankaRequest(`/api/cards/${cardId}`, {
      method: "PATCH",
      body: {
        listId,
        position,
        boardId,
      },
    });
    const parsedResponse = CardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to move card: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function duplicateCard(id: string, position?: number) {
  try {
    const response = await plankaRequest(`/api/cards/${id}/duplicate`, {
      method: "POST",
      body: { position },
    });
    const parsedResponse = CardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to duplicate card: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function readCardNotifications(id: string) {
  try {
    await plankaRequest(`/api/cards/${id}/read-notifications`, {
      method: "POST",
    });
    return { success: true };
  } catch (error) {
    throw new Error(
      `Failed to read card notifications: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function deleteCard(id: string) {
  try {
    const response = await plankaRequest(`/api/cards/${id}`, {
      method: "DELETE",
    });
    const parsedResponse = CardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to delete card: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

// Stopwatch functions
export async function startCardStopwatch(id: string) {
  try {
    const card = await getCard(id);
    const stopwatch = {
      startedAt: new Date().toISOString(),
      total: (card.stopwatch?.total as number) ?? 0,
    };
    const response = await plankaRequest(`/api/cards/${id}`, {
      method: "PATCH",
      body: { stopwatch },
    });
    const parsedResponse = CardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to start card stopwatch: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function stopCardStopwatch(id: string) {
  try {
    const card = await getCard(id);
    if (!card.stopwatch?.startedAt) {
      return card;
    }
    const startedAt = new Date(card.stopwatch.startedAt as string);
    const now = new Date();
    const elapsedSeconds = Math.floor(
      (now.getTime() - startedAt.getTime()) / 1000,
    );
    const totalSeconds = (card.stopwatch.total as number ?? 0) + elapsedSeconds;
    const stopwatch = { startedAt: null, total: totalSeconds };
    const response = await plankaRequest(`/api/cards/${id}`, {
      method: "PATCH",
      body: { stopwatch },
    });
    const parsedResponse = CardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to stop card stopwatch: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function getCardStopwatch(id: string) {
  try {
    const card = await getCard(id);
    if (!card.stopwatch) {
      return {
        isRunning: false,
        total: 0,
        current: 0,
        formattedTotal: formatDuration(0),
        formattedCurrent: formatDuration(0),
      };
    }
    let currentElapsed = 0;
    const isRunning = !!card.stopwatch.startedAt;
    if (isRunning && card.stopwatch.startedAt) {
      const startedAt = new Date(card.stopwatch.startedAt as string);
      const now = new Date();
      currentElapsed = Math.floor(
        (now.getTime() - startedAt.getTime()) / 1000,
      );
    }
    return {
      isRunning,
      total: card.stopwatch.total as number ?? 0,
      current: currentElapsed,
      startedAt: card.stopwatch.startedAt,
      formattedTotal: formatDuration(card.stopwatch.total as number ?? 0),
      formattedCurrent: formatDuration(currentElapsed),
    };
  } catch (error) {
    throw new Error(
      `Failed to get card stopwatch: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function resetCardStopwatch(id: string) {
  try {
    const response = await plankaRequest(`/api/cards/${id}`, {
      method: "PATCH",
      body: { stopwatch: null },
    });
    const parsedResponse = CardResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to reset card stopwatch: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  let result = "";
  if (hours > 0) result += `${hours}h `;
  if (minutes > 0 || hours > 0) result += `${minutes}m `;
  result += `${remainingSeconds}s`;
  return result.trim();
}
