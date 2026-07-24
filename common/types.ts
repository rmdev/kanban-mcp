import { z } from "zod";

// Planka v2 enums
export const LabelColorSchema = z.enum([
  "muddy-grey",
  "autumn-leafs",
  "morning-sky",
  "antique-blue",
  "egg-yellow",
  "desert-sand",
  "dark-granite",
  "fresh-salad",
  "lagoon-blue",
  "midnight-blue",
  "light-orange",
  "pumpkin-orange",
  "light-concrete",
  "sunny-grass",
  "navy-blue",
  "lilac-eyes",
  "apricot-red",
  "orange-peel",
  "silver-glint",
  "bright-moss",
  "deep-ocean",
  "summer-sky",
  "berry-red",
  "light-cocoa",
  "grey-stone",
  "tank-green",
  "coral-green",
  "sugar-plum",
  "pink-tulip",
  "shady-rust",
  "wet-rock",
  "wet-moss",
  "turquoise-sea",
  "lavender-fields",
  "piggy-red",
  "light-mud",
  "gun-metal",
  "modern-green",
  "french-coast",
  "sweet-lilac",
  "red-burgundy",
  "pirate-gold",
]);

export const ListColorSchema = z.enum([
  "berry-red",
  "pumpkin-orange",
  "lagoon-blue",
  "pink-tulip",
  "light-mud",
  "orange-peel",
  "bright-moss",
  "antique-blue",
  "dark-granite",
  "turquoise-sea",
]);

export const ListTypeSchema = z.enum(["active", "closed", "archive", "trash"]);

export const CardTypeSchema = z.enum(["project", "story"]);

export const BoardViewSchema = z.enum(["kanban", "grid", "list"]);

export const UserRoleSchema = z.enum(["admin", "projectOwner", "boardUser"]);

export const NotificationTypeSchema = z.enum([
  "moveCard",
  "commentCard",
  "addMemberToCard",
  "mentionInComment",
]);

export const ActionTypeSchema = z.enum([
  "createCard",
  "moveCard",
  "addMemberToCard",
  "removeMemberFromCard",
  "completeTask",
  "uncompleteTask",
]);

// Planka v2 schemas
export const PlankaUserSchema = z.object({
  id: z.string(),
  email: z.string().nullish(),
  role: UserRoleSchema,
  name: z.string().nullish(),
  username: z.string().nullish(),
  avatar: z
    .object({
      url: z.string(),
      thumbnailUrls: z.object({ cover180: z.string() }),
    })
    .nullish(),
  gravatarUrl: z.string().nullish(),
  phone: z.string().nullish(),
  organization: z.string().nullish(),
  language: z.string().nullish(),
  subscribeToOwnCards: z.boolean().optional(),
  subscribeToCardWhenCommenting: z.boolean().optional(),
  turnOffRecentCardHighlighting: z.boolean().optional(),
  enableFavoritesByDefault: z.boolean().optional(),
  isDeactivated: z.boolean().optional(),
  isDefaultAdmin: z.boolean().optional(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaProjectSchema = z.object({
  id: z.string(),
  ownerProjectManagerId: z.string().nullable(),
  backgroundImageId: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  backgroundType: z.enum(["gradient", "image"]).nullable(),
  backgroundGradient: z.string().nullable(),
  isHidden: z.boolean().optional(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaBoardSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  position: z.number(),
  name: z.string(),
  defaultView: BoardViewSchema,
  defaultCardType: CardTypeSchema,
  limitCardTypesToDefaultOne: z.boolean(),
  alwaysDisplayCardCreator: z.boolean(),
  expandTaskListsByDefault: z.boolean(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaListSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  type: ListTypeSchema,
  position: z.number().nullable(),
  name: z.string().nullable(),
  color: ListColorSchema.nullable(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaLabelSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  position: z.number(),
  name: z.string().nullable(),
  color: LabelColorSchema,
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaStopwatchSchema = z.object({
  startedAt: z.string().nullable(),
  total: z.number(),
});

export const PlankaCardSchema = z.object({
  id: z.string(),
  boardId: z.string(),
  listId: z.string(),
  creatorUserId: z.string().nullable(),
  prevListId: z.string().nullable(),
  coverAttachmentId: z.string().nullable(),
  type: CardTypeSchema,
  position: z.number().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  dueDate: z.string().nullable(),
  isDueCompleted: z.boolean().nullable(),
  stopwatch: PlankaStopwatchSchema.nullable().optional(),
  commentsTotal: z.number().optional(),
  isClosed: z.boolean().optional(),
  listChangedAt: z.string().nullable().optional(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaTaskListSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  position: z.number(),
  name: z.string().nullable(),
  showOnFrontOfCard: z.boolean(),
  hideCompletedTasks: z.boolean(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaTaskSchema = z.object({
  id: z.string(),
  taskListId: z.string(),
  linkedCardId: z.string().nullable(),
  assigneeUserId: z.string().nullable(),
  position: z.number(),
  name: z.string().nullable(),
  isCompleted: z.boolean(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaCommentSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  userId: z.string().nullable(),
  text: z.string(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullable(),
});

export const PlankaAttachmentSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  creatorUserId: z.string().nullable(),
  type: z.enum(["file", "link"]),
  data: z.object({
    url: z.string().nullish(),
    faviconUrl: z.string().nullish(),
  }).passthrough(),
  name: z.string(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaCardMembershipSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  userId: z.string(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaBoardMembershipSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  boardId: z.string(),
  userId: z.string(),
  role: z.enum(["editor", "viewer"]),
  canComment: z.boolean().nullish(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaProjectManagerSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  userId: z.string(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaCardLabelSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  labelId: z.string(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaActionSchema = z.object({
  id: z.string(),
  boardId: z.string().nullable(),
  cardId: z.string(),
  userId: z.string().nullable(),
  type: ActionTypeSchema,
  data: z.record(z.any()),
  createdAt: z.string().nullable(),
  updatedAt: z.string().nullable(),
});

export const PlankaNotificationSchema = z.object({
  id: z.string(),
  userId: z.string(),
  creatorUserId: z.string().nullable(),
  boardId: z.string(),
  cardId: z.string(),
  commentId: z.string().nullable(),
  actionId: z.string().nullable(),
  type: NotificationTypeSchema,
  data: z.record(z.any()),
  isRead: z.boolean(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaBaseCustomFieldGroupSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaCustomFieldGroupSchema = z.object({
  id: z.string(),
  boardId: z.string().nullable(),
  cardId: z.string().nullable(),
  baseCustomFieldGroupId: z.string().nullable(),
  position: z.number(),
  name: z.string().nullable(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaCustomFieldSchema = z.object({
  id: z.string(),
  baseCustomFieldGroupId: z.string().nullable(),
  customFieldGroupId: z.string().nullable(),
  position: z.number(),
  name: z.string(),
  showOnFrontOfCard: z.boolean(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

export const PlankaCustomFieldValueSchema = z.object({
  id: z.string(),
  cardId: z.string(),
  customFieldGroupId: z.string(),
  customFieldId: z.string(),
  content: z.string(),
  createdAt: z.string().nullish(),
  updatedAt: z.string().nullish(),
});

// Type exports for Planka
export type LabelColor = z.infer<typeof LabelColorSchema>;
export type ListColor = z.infer<typeof ListColorSchema>;
export type ListType = z.infer<typeof ListTypeSchema>;
export type CardType = z.infer<typeof CardTypeSchema>;
export type BoardView = z.infer<typeof BoardViewSchema>;
export type UserRole = z.infer<typeof UserRoleSchema>;
export type NotificationType = z.infer<typeof NotificationTypeSchema>;
export type ActionType = z.infer<typeof ActionTypeSchema>;
export type PlankaUser = z.infer<typeof PlankaUserSchema>;
export type PlankaProject = z.infer<typeof PlankaProjectSchema>;
export type PlankaBoard = z.infer<typeof PlankaBoardSchema>;
export type PlankaList = z.infer<typeof PlankaListSchema>;
export type PlankaLabel = z.infer<typeof PlankaLabelSchema>;
export type PlankaCard = z.infer<typeof PlankaCardSchema>;
export type PlankaTaskList = z.infer<typeof PlankaTaskListSchema>;
export type PlankaTask = z.infer<typeof PlankaTaskSchema>;
export type PlankaComment = z.infer<typeof PlankaCommentSchema>;
export type PlankaAttachment = z.infer<typeof PlankaAttachmentSchema>;
export type PlankaCardMembership = z.infer<typeof PlankaCardMembershipSchema>;
export type PlankaBoardMembership = z.infer<typeof PlankaBoardMembershipSchema>;
export type PlankaProjectManager = z.infer<typeof PlankaProjectManagerSchema>;
export type PlankaCardLabel = z.infer<typeof PlankaCardLabelSchema>;
export type PlankaAction = z.infer<typeof PlankaActionSchema>;
export type PlankaNotification = z.infer<typeof PlankaNotificationSchema>;
export type PlankaBaseCustomFieldGroup = z.infer<
  typeof PlankaBaseCustomFieldGroupSchema
>;
export type PlankaCustomFieldGroup = z.infer<typeof PlankaCustomFieldGroupSchema>;
export type PlankaCustomField = z.infer<typeof PlankaCustomFieldSchema>;
export type PlankaCustomFieldValue = z.infer<typeof PlankaCustomFieldValueSchema>;
