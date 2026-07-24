/**
 * @fileoverview Project operations for the MCP Kanban server (Planka v2)
 *
 * This module provides functions for interacting with projects in the Planka Kanban board,
 * including creating, retrieving, updating, and deleting projects.
 *
 * Planka v2 changes:
 * - Create project now requires `type: "private" | "shared"`
 * - Projects have `description`, `backgroundType`, `backgroundGradient`, `backgroundImageId`, `isHidden`
 * - Projects are fetched via single endpoint (no more pagination - `getProjects(page, perPage)` is replaced)
 * - Delete project requires no boards
 */

import { z } from "zod";
import { plankaRequest } from "../common/utils.js";
import { PlankaProjectSchema, PlankaBoardSchema } from "../common/types.js";

// Schema definitions
export const CreateProjectSchema = z.object({
  type: z.enum(["private", "shared"]).default("private").describe(
    "Type of project",
  ),
  name: z.string().describe("Project name"),
  description: z.string().optional().describe("Project description"),
});

export const GetProjectSchema = z.object({
  id: z.string().describe("Project ID"),
});

export const UpdateProjectSchema = z.object({
  id: z.string().describe("Project ID"),
  name: z.string().optional().describe("New project name"),
  description: z.string().nullable().optional().describe(
    "New project description",
  ),
});

// Type exports
export type CreateProjectOptions = z.infer<typeof CreateProjectSchema>;
export type UpdateProjectOptions = z.infer<typeof UpdateProjectSchema>;

// Response schemas
const ProjectResponseSchema = z.object({
  item: PlankaProjectSchema,
  included: z.record(z.any()).optional(),
});

const ProjectsResponseSchema = z.object({
  items: z.array(PlankaProjectSchema),
  included: z.record(z.any()).optional(),
});

const BoardsResponseSchema = z.object({
  items: z.array(PlankaBoardSchema),
  included: z.record(z.any()).optional(),
});

// Function implementations
export async function createProject(options: CreateProjectOptions) {
  try {
    const response = await plankaRequest("/api/projects", {
      method: "POST",
      body: {
        type: options.type,
        name: options.name,
        description: options.description,
      },
    });
    const parsedResponse = ProjectResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to create project: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Retrieves all projects accessible by the current user.
 * Note: In Planka v2, there is no pagination - all projects are returned.
 */
export async function getProjects() {
  try {
    const response = await plankaRequest(`/api/projects`);
    const parsedResponse = ProjectsResponseSchema.parse(response);
    return {
      items: parsedResponse.items,
      included: parsedResponse.included || {},
    };
  } catch (error) {
    throw new Error(
      `Failed to get projects: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function getProject(id: string) {
  try {
    const response = await plankaRequest(`/api/projects/${id}`);
    const parsedResponse = ProjectResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to get project: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function updateProject(
  id: string,
  options: Partial<Omit<CreateProjectOptions, "type">>,
) {
  try {
    const response = await plankaRequest(`/api/projects/${id}`, {
      method: "PATCH",
      body: {
        name: options.name,
        description: options.description,
      },
    });
    const parsedResponse = ProjectResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to update project: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

export async function deleteProject(id: string) {
  try {
    const response = await plankaRequest(`/api/projects/${id}`, {
      method: "DELETE",
    });
    const parsedResponse = ProjectResponseSchema.parse(response);
    return parsedResponse.item;
  } catch (error) {
    throw new Error(
      `Failed to delete project: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}

/**
 * Retrieves all boards in a project.
 * In Planka v2, there is no `GET /api/projects/{id}/boards` endpoint.
 * Boards are returned as `included.boards` in the project response.
 */
export async function getBoards(projectId: string) {
  try {
    const response = await plankaRequest(`/api/projects/${projectId}`);
    const data = response as { included?: { boards?: unknown[] } };
    const boards = (data.included?.boards as z.infer<typeof PlankaBoardSchema>[]) ||
      [];
    return z.array(PlankaBoardSchema).parse(boards);
  } catch (error) {
    throw new Error(
      `Failed to get boards: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }
}
