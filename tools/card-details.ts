import { z } from "zod";
import { getCard } from "../operations/cards.js";
import { getTasks } from "../operations/tasks.js";
import { getComments } from "../operations/comments.js";
import { getLabels } from "../operations/labels.js";
import { getLists } from "../operations/lists.js";

/**
 * Zod schema for the getCardDetails function parameters
 * @property {string} cardId - The ID of the card to get details for
 */
export const getCardDetailsSchema = z.object({
    cardId: z.string().describe("The ID of the card to get details for"),
});

/**
 * Type definition for getCardDetails parameters
 */
export type GetCardDetailsParams = z.infer<typeof getCardDetailsSchema>;

/**
 * Retrieves comprehensive details about a card including tasks, comments, labels, and analysis
 *
 * This function aggregates data from multiple sources to provide a complete view of a card,
 * including its tasks, comments, and labels. It also calculates task completion percentage
 * and performs analysis on the card's status.
 *
 * In Planka v2 the board id is denormalized on the card response, so we can skip the
 * "scan every project/board" search that was needed in v1.
 *
 * @param {GetCardDetailsParams} params - Parameters for retrieving card details
 * @param {string} params.cardId - The ID of the card to get details for
 * @returns {Promise<object>} Comprehensive card details including tasks, comments, labels, and analysis
 * @throws {Error} If the card is not found or if the board ID cannot be determined
 */
export async function getCardDetails(params: GetCardDetailsParams) {
    const { cardId } = params;

    try {
        const card = await getCard(cardId);

        if (!card) {
            throw new Error(`Card with ID ${cardId} not found`);
        }

        const tasks = await getTasks(card.id);
        const comments = await getComments(card.id);

        // Planka v2 includes the boardId on every card
        const boardId = (card as { boardId?: string }).boardId ?? null;

        if (!boardId) {
            throw new Error(`Could not determine board ID for card ${cardId}`);
        }

        const labels = await getLabels(boardId);

        // Calculate task completion percentage
        const completedTasks = tasks.filter((task: any) =>
            task.isCompleted
        ).length;
        const totalTasks = tasks.length;
        const completionPercentage = totalTasks > 0
            ? Math.round((completedTasks / totalTasks) * 100)
            : 0;

        const sortedComments = comments.sort((a: any, b: any) =>
            new Date(b.createdAt ?? 0).getTime() -
            new Date(a.createdAt ?? 0).getTime()
        );

        const hasRecentHumanFeedback = sortedComments.length > 0 &&
            typeof sortedComments[0].text === "string" &&
            !sortedComments[0].text.includes("Implemented feature") &&
            !sortedComments[0].text.includes("Awaiting human review");

        return {
            card,
            taskItems: tasks,
            taskStats: {
                total: totalTasks,
                completed: completedTasks,
                completionPercentage,
            },
            comments: sortedComments,
            labels,
            analysis: {
                hasRecentHumanFeedback,
                isComplete: completionPercentage === 100,
                needsAttention: hasRecentHumanFeedback || completedTasks === 0,
            },
        };
    } catch (error) {
        console.error("Error in getCardDetails:", error);
        throw error;
    }
}
