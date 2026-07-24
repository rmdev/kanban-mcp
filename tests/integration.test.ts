/**
 * Integration tests for the MCP Kanban server (Planka v2)
 *
 * Requires a running Planka v2 instance. Set the following environment variables:
 * - PLANKA_BASE_URL
 * - PLANKA_AGENT_EMAIL
 * - PLANKA_AGENT_PASSWORD
 * - PLANKA_ADMIN_EMAIL or PLANKA_ADMIN_USERNAME (optional, only for admin tests)
 *
 * Tests that require admin privileges (create project, create board, list users)
 * are automatically skipped if the user does not have the necessary permissions.
 */

import { afterAll, describe, expect, jest, test } from "@jest/globals";
import * as boardMemberships from "../operations/boardMemberships.js";
import * as cards from "../operations/cards.js";
import * as comments from "../operations/comments.js";
import * as customFields from "../operations/customFields.js";
import * as labels from "../operations/labels.js";
import * as lists from "../operations/lists.js";
import * as projects from "../operations/projects.js";
import * as tasks from "../operations/tasks.js";

import {
  createCardWithTasks,
  getBoardSummary,
  getCardDetails,
} from "../tools/index.js";

import { plankaRequest } from "../common/utils.js";

const testPrefix = `test-${Date.now()}`;

// Existing resources on the test server (read at runtime)
const EXISTING_PROJECT_ID = process.env.TEST_PROJECT_ID || "1785560219611300867";
const EXISTING_BOARD_ID = process.env.TEST_BOARD_ID || "1785560360766407685";
const EXISTING_LIST_ID = process.env.TEST_LIST_ID || "1785561973954446345";

let projectId: string;
let boardId: string;
let listId: string;
let cardId: string;
let labelId: string;
let taskListId: string;
let taskId: string;
let commentId: string;
let customFieldGroupId: string;
let customFieldId: string;
let canCreateProjects = false;
let canCreateBoards = false;
let canManageCustomFieldGroups = false;

jest.setTimeout(300000);

async function tryCreateProject(name: string): Promise<any | null> {
  try {
    const response: any = await plankaRequest("/api/projects", {
      method: "POST",
      body: { name, type: "private" },
    });
    return response.item;
  } catch (error) {
    return null;
  }
}

async function tryCreateBoard(
  projectId: string,
  name: string,
  position: number,
): Promise<any | null> {
  try {
    const response: any = await plankaRequest(
      `/api/projects/${projectId}/boards`,
      {
        method: "POST",
        body: { position, name },
      },
    );
    return response.item;
  } catch (error) {
    return null;
  }
}

describe("MCP Kanban Integration Tests (Planka v2)", () => {
  afterAll(async () => {
    try {
      if (commentId) await comments.deleteComment(commentId);
      if (taskId) await tasks.deleteTask(taskId);
      if (taskListId) await tasks.deleteTaskList(taskListId);
      if (labelId) await labels.deleteLabel(labelId);
      if (cardId) await cards.deleteCard(cardId);
      if (canManageCustomFieldGroups && customFieldId) {
        await plankaRequest(`/api/custom-fields/${customFieldId}`, {
          method: "DELETE",
        });
      }
      if (canManageCustomFieldGroups && customFieldGroupId) {
        await plankaRequest(`/api/custom-field-groups/${customFieldGroupId}`, {
          method: "DELETE",
        });
      }
      if (listId && listId !== EXISTING_LIST_ID) {
        await lists.deleteList(listId);
      }
      if (canCreateBoards && boardId && boardId !== EXISTING_BOARD_ID) {
        await plankaRequest(`/api/boards/${boardId}`, { method: "DELETE" });
      }
      if (canCreateProjects && projectId && projectId !== EXISTING_PROJECT_ID) {
        await plankaRequest(`/api/projects/${projectId}`, { method: "DELETE" });
      }
    } catch (error) {
      console.error("Error during cleanup:", error);
    }
  });

  describe("Project Operations", () => {
    test("should get projects", async () => {
      const result: any = await projects.getProjects();
      expect(result).toBeDefined();
      expect(Array.isArray(result.items)).toBe(true);
    });

    test("should get a project by ID (existing)", async () => {
      const result = await projects.getProject(EXISTING_PROJECT_ID);
      expect(result).toBeDefined();
      expect(result.id).toBe(EXISTING_PROJECT_ID);
    });

    test("should create a project (admin only)", async () => {
      const result = await tryCreateProject(`${testPrefix}-project`);
      if (result === null) {
        canCreateProjects = false;
        console.log("  → Skipped: user lacks admin privileges");
        return;
      }
      canCreateProjects = true;
      expect(result.name).toBe(`${testPrefix}-project`);
      projectId = result.id;
    });

    test("should update a project (admin only)", async () => {
      if (!projectId) {
        console.log("  → Skipped: no project created");
        return;
      }
      const updatedName = `${testPrefix}-project-updated`;
      const response: any = await plankaRequest(`/api/projects/${projectId}`, {
        method: "PATCH",
        body: { name: updatedName },
      });
      const result = response.item;
      expect(result).toBeDefined();
      expect(result.name).toBe(updatedName);
    });
  });

  describe("Board Operations", () => {
    test("should get boards for a project", async () => {
      const response: any[] = await projects.getBoards(EXISTING_PROJECT_ID);
      expect(response).toBeDefined();
      expect(Array.isArray(response)).toBe(true);
    });

    test("should get a board by ID (existing)", async () => {
      const result = await plankaRequest(`/api/boards/${EXISTING_BOARD_ID}`);
      const board = (result as any).item;
      expect(board).toBeDefined();
      expect(board.id).toBe(EXISTING_BOARD_ID);
    });

    test("should create a board (admin only)", async () => {
      const result = await tryCreateBoard(
        EXISTING_PROJECT_ID,
        `${testPrefix}-board`,
        999999,
      );
      if (result === null) {
        canCreateBoards = false;
        console.log("  → Skipped: user lacks admin privileges");
        return;
      }
      canCreateBoards = true;
      expect(result.name).toBe(`${testPrefix}-board`);
      boardId = result.id;
    });
  });

  describe("List Operations", () => {
    test("should get lists for a board", async () => {
      const response: any[] = await lists.getLists(EXISTING_BOARD_ID);
      expect(response).toBeDefined();
      expect(Array.isArray(response)).toBe(true);
    });

    test("should create a list (member)", async () => {
      const result = await lists.createList({
        boardId: EXISTING_BOARD_ID,
        name: `${testPrefix}-list`,
        position: 999999,
        type: "active",
      });
      expect(result).toBeDefined();
      expect(result.name).toBe(`${testPrefix}-list`);
      listId = result.id;
    });

    test("should update a list", async () => {
      const updatedName = `${testPrefix}-list-updated`;
      const result = await lists.updateList(listId, {
        name: updatedName,
        position: 999999,
      });
      expect(result).toBeDefined();
      expect(result.id).toBe(listId);
      expect(result.name).toBe(updatedName);
    });
  });

  describe("Card Operations", () => {
    test("should get cards for a list", async () => {
      const response: any[] = await cards.getCards(EXISTING_LIST_ID);
      expect(response).toBeDefined();
      expect(Array.isArray(response)).toBe(true);
    });

    test("should create a card", async () => {
      const result = await cards.createCard({
        listId: EXISTING_LIST_ID,
        name: `${testPrefix}-card`,
        type: "project",
        description: `Description for ${testPrefix}-card`,
        position: 999999,
      });
      expect(result).toBeDefined();
      expect(result.name).toBe(`${testPrefix}-card`);
      cardId = result.id;
    });

    test("should update a card", async () => {
      const updatedName = `${testPrefix}-card-updated`;
      const result = await cards.updateCard(cardId, {
        name: updatedName,
        description: `Updated description for ${updatedName}`,
        position: 999999,
      });
      expect(result).toBeDefined();
      expect(result.id).toBe(cardId);
      expect(result.name).toBe(updatedName);
    });

    test("should duplicate a card", async () => {
      const result = await cards.duplicateCard(cardId, 999998);
      expect(result).toBeDefined();
      // v2 server-localized: "Copy of" in English, "(Kopie)" in German
      expect(result.name).toMatch(/(Copy of|Kopie)/i);

      await cards.deleteCard(result.id);
    });

    test("should start, get, and stop card stopwatch", async () => {
      await cards.startCardStopwatch(cardId);

      const stopwatch = await cards.getCardStopwatch(cardId);
      expect(stopwatch).toBeDefined();
      expect(stopwatch.isRunning).toBe(true);

      await cards.stopCardStopwatch(cardId);

      const stoppedStopwatch = await cards.getCardStopwatch(cardId);
      expect(stoppedStopwatch).toBeDefined();
      expect(stoppedStopwatch.isRunning).toBe(false);

      await cards.resetCardStopwatch(cardId);
    });
  });

  describe("Label Operations", () => {
    test("should get labels for a board", async () => {
      const response: any[] = await labels.getLabels(EXISTING_BOARD_ID);
      expect(response).toBeDefined();
      expect(Array.isArray(response)).toBe(true);
    });

    test("should create a label", async () => {
      const result = await labels.createLabel({
        boardId: EXISTING_BOARD_ID,
        name: `${testPrefix}-label`,
        color: "berry-red",
        position: 999999,
      });
      expect(result).toBeDefined();
      expect(result.name).toBe(`${testPrefix}-label`);
      labelId = result.id;
    });
  });

  describe("Task Operations", () => {
    test("should create a task list", async () => {
      const result = await tasks.createTaskList({
        cardId,
        position: 65535,
        name: `${testPrefix}-task-list`,
      });
      expect(result).toBeDefined();
      expect(result.name).toBe(`${testPrefix}-task-list`);
      taskListId = result.id;
    });

    test("should create a task in the task list", async () => {
      const result = await tasks.createTask({
        taskListId,
        name: `${testPrefix}-task`,
        position: 65535,
      });
      expect(result).toBeDefined();
      expect(result.name).toBe(`${testPrefix}-task`);
      taskId = result.id;
    });

    test("should get a task list with its tasks", async () => {
      // Planka v2 has no GET /api/tasks/{id}; tasks are accessible via
      // GET /api/task-lists/{id} which returns the tasks in `included.tasks`
      const result = await tasks.getTaskList(taskListId);
      expect(result).toBeDefined();
      const listTasks = (result as any).tasks as any[];
      const found = listTasks.find((t) => t.id === taskId);
      expect(found).toBeDefined();
      expect(found?.name).toBe(`${testPrefix}-task`);
    });

    test("should update a task", async () => {
      const updatedName = `${testPrefix}-task-updated`;
      const result = await tasks.updateTask(taskId, {
        name: updatedName,
        position: 131070,
      });
      expect(result).toBeDefined();
      expect(result.id).toBe(taskId);
      expect(result.name).toBe(updatedName);
      expect(result.isCompleted).toBeDefined();
    });

    test("should get tasks for a card", async () => {
      const response: any[] = await tasks.getTasks(cardId);
      expect(response).toBeDefined();
      expect(Array.isArray(response)).toBe(true);
    });

    test("should batch create tasks", async () => {
      const batchTasks = [
        { name: `${testPrefix}-task-batch-1` },
        { name: `${testPrefix}-task-batch-2` },
      ];
      const result = await tasks.batchCreateTasks({
        taskListId,
        tasks: batchTasks,
      });
      expect(result).toBeDefined();
      expect(Array.isArray(result.successes)).toBe(true);
      expect(result.successes.length).toBe(2);

      for (const t of result.successes) {
        await tasks.deleteTask(t.id);
      }
    });
  });

  describe("Comment Operations", () => {
    test("should get comments for a card", async () => {
      const response: any[] = await comments.getComments(cardId);
      expect(response).toBeDefined();
      expect(Array.isArray(response)).toBe(true);
    });

    test("should create a comment", async () => {
      const result = await comments.createComment({
        cardId,
        text: `${testPrefix}-comment`,
      });
      expect(result).toBeDefined();
      expect(result.text).toBe(`${testPrefix}-comment`);
      commentId = result.id;
    });

    test("should get a comment via card comments", async () => {
      const allComments: any[] = await comments.getComments(cardId);
      const comment = allComments.find((c) => c.id === commentId);
      expect(comment).toBeDefined();
      expect(comment?.id).toBe(commentId);
      expect(comment?.text).toBe(`${testPrefix}-comment`);
    });

    test("should update a comment", async () => {
      const updatedText = `${testPrefix}-comment-updated`;
      const result = await comments.updateComment(commentId, {
        text: updatedText,
      });
      expect(result).toBeDefined();
      expect(result.id).toBe(commentId);
      expect(result.text).toBe(updatedText);
    });
  });

  describe("Custom Field Operations", () => {
    test("should get custom fields for a card (read-only, no setup needed)", async () => {
      const result = await customFields.getCardCustomFields(cardId);
      expect(result).toBeDefined();
      expect(Array.isArray(result.groups)).toBe(true);
      expect(Array.isArray(result.fields)).toBe(true);
      expect(Array.isArray(result.values)).toBe(true);
    });

    test("should get custom fields for a board (read-only, no setup needed)", async () => {
      const result = await customFields.getBoardCustomFields(EXISTING_BOARD_ID);
      expect(result).toBeDefined();
      expect(Array.isArray(result.groups)).toBe(true);
      expect(Array.isArray(result.fields)).toBe(true);
    });

    test("should set, read, and delete a custom field value (board editor only)", async () => {
      // Create a board-level custom field group + one field.
      // Board members (editors) can manage board-level custom field groups.
      let createdGroup: any = null;
      try {
        createdGroup = await plankaRequest(
          `/api/boards/${EXISTING_BOARD_ID}/custom-field-groups`,
          {
            method: "POST",
            body: { position: 999999, name: `${testPrefix}-group` },
          },
        ).then((r) => (r as any).item);
      } catch (_error) {
        canManageCustomFieldGroups = false;
        console.log("  → Skipped: user cannot create custom field groups");
        return;
      }
      expect(createdGroup).toBeDefined();
      expect(createdGroup.id).toBeDefined();
      customFieldGroupId = createdGroup.id;
      canManageCustomFieldGroups = true;

      const createdField: any = await plankaRequest(
        `/api/custom-field-groups/${customFieldGroupId}/custom-fields`,
        {
          method: "POST",
          body: {
            position: 999999,
            name: `${testPrefix}-field`,
            showOnFrontOfCard: false,
          },
        },
      ).then((r) => (r as any).item);
      expect(createdField).toBeDefined();
      expect(createdField.id).toBeDefined();
      customFieldId = createdField.id;

      // set_value (upsert)
      const setResult = await customFields.setCustomFieldValue({
        cardId,
        customFieldGroupId,
        customFieldId,
        content: `${testPrefix}-value`,
      });
      expect(setResult).toBeDefined();
      expect(setResult.content).toBe(`${testPrefix}-value`);
      expect(setResult.cardId).toBe(cardId);

      // Read it back via getCardCustomFields
      const cardFields = await customFields.getCardCustomFields(cardId);
      const found = cardFields.values.find(
        (v) =>
          v.customFieldGroupId === customFieldGroupId &&
          v.customFieldId === customFieldId,
      );
      expect(found).toBeDefined();
      expect(found?.content).toBe(`${testPrefix}-value`);

      // Update the value (set_value is upsert)
      const updatedResult = await customFields.setCustomFieldValue({
        cardId,
        customFieldGroupId,
        customFieldId,
        content: `${testPrefix}-value-updated`,
      });
      expect(updatedResult.content).toBe(`${testPrefix}-value-updated`);

      // delete_value
      const deleted = await customFields.deleteCustomFieldValue({
        cardId,
        customFieldGroupId,
        customFieldId,
      });
      expect(deleted).toBeDefined();
      expect(deleted.id).toBeDefined();

      // After delete, the value should be gone
      const afterDelete = await customFields.getCardCustomFields(cardId);
      const stillThere = afterDelete.values.find(
        (v) =>
          v.customFieldGroupId === customFieldGroupId &&
          v.customFieldId === customFieldId,
      );
      expect(stillThere).toBeUndefined();

      // get_group should still return the group with its (now valueless) field
      const group = await customFields.getCustomFieldGroup(customFieldGroupId);
      expect(group).toBeDefined();
      expect(group.id).toBe(customFieldGroupId);
      expect(
        group.customFields.find((f: any) => f.id === customFieldId),
      ).toBeDefined();
    });
  });

  describe("Board Membership Operations", () => {
    test("should get board memberships", async () => {
      const response: any[] = await boardMemberships.getBoardMemberships(
        EXISTING_BOARD_ID,
      );
      expect(response).toBeDefined();
      expect(Array.isArray(response)).toBe(true);
    });
  });

  describe("Custom Tools", () => {
    test("should get board summary", async () => {
      const result = await getBoardSummary({
        boardId: EXISTING_BOARD_ID,
        includeComments: true,
        includeTaskDetails: true,
      });
      expect(result).toBeDefined();
      expect(result.board).toBeDefined();
      expect(result.board.id).toBe(EXISTING_BOARD_ID);
      expect(Array.isArray(result.lists)).toBe(true);
      expect(result.stats).toBeDefined();
    });

    test("should get card details", async () => {
      const result = await getCardDetails({ cardId });
      expect(result).toBeDefined();
      expect(result.card).toBeDefined();
      expect(result.card.id).toBe(cardId);
      expect(result.taskItems).toBeDefined();
      expect(result.comments).toBeDefined();
    });

    test("should create card with tasks", async () => {
      const taskDescriptions = [
        `${testPrefix}-with-tasks-1`,
        `${testPrefix}-with-tasks-2`,
      ];
      const result = await createCardWithTasks({
        listId: EXISTING_LIST_ID,
        name: `${testPrefix}-card-with-tasks`,
        description: `Description for ${testPrefix}-card-with-tasks`,
        tasks: taskDescriptions,
        comment: `Initial comment for ${testPrefix}-card-with-tasks`,
      });

      expect(result).toBeDefined();
      expect(result.card).toBeDefined();
      expect(result.card.name).toBe(`${testPrefix}-card-with-tasks`);
      expect(Array.isArray(result.tasks)).toBe(true);
      expect(result.tasks.length).toBe(2);
      expect(result.comment).toBeDefined();

      await cards.deleteCard(result.card.id);
    });
  });
});
