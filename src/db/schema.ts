import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export type ChapterStatus = "in_progress" | "completed" | "retired";
export type TopicStage = "day0" | "day3" | "weekly" | "solidified";
export type MonthlyQueueStatus = "pending" | "completed";
export type ReviewStage = "day0" | "day3" | "weekly" | "monthly";
export type SubjectColorKey =
  | "forest"
  | "sienna"
  | "indigo"
  | "ochre"
  | "plum"
  | "teal"
  | "slate"
  | "rose";

export interface TopicPreviousState {
  kind: "topic";
  stage: TopicStage;
  nextDueDate: string | null;
  queuedAt: string;
  day0CompletedAt: string | null;
  day3CompletedAt: string | null;
  weeklyCompletedCount: number;
  lastReviewedAt: string | null;
}

export interface ChapterPreviousState {
  kind: "chapter";
  monthlyQueueItemId: string;
  lastMonthlyReviewedAt: string | null;
  monthlyReviewCount: number;
}

export type ReviewPreviousState = TopicPreviousState | ChapterPreviousState;

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    username: varchar("username", { length: 32 }).notNull(),
    usernameLower: varchar("username_lower", { length: 32 }).notNull(),
    passwordHash: text("password_hash").notNull(),
    monthlyBatchSize: integer("monthly_batch_size").notNull().default(5),
    timezone: varchar("timezone", { length: 64 }).notNull().default("UTC"),
    createdDate: date("created_date", { mode: "string" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("users_username_lower_uidx").on(table.usernameLower)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("sessions_token_hash_uidx").on(table.tokenHash),
    index("sessions_user_id_idx").on(table.userId),
  ],
);

export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 120 }).notNull(),
    color: varchar("color", { length: 24 }).$type<SubjectColorKey>().notNull().default("forest"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("subjects_user_id_idx").on(table.userId)],
);

export const chapters = pgTable(
  "chapters",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 180 }).notNull(),
    notes: text("notes"),
    status: varchar("status", { length: 20 })
      .$type<ChapterStatus>()
      .notNull()
      .default("in_progress"),
    completedDate: date("completed_date", { mode: "string" }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    lastMonthlyReviewedAt: timestamp("last_monthly_reviewed_at", { withTimezone: true }),
    monthlyReviewCount: integer("monthly_review_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("chapters_user_status_idx").on(table.userId, table.status),
    index("chapters_subject_id_idx").on(table.subjectId),
  ],
);

export const topics = pgTable(
  "topics",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    notes: text("notes"),
    learnedDate: date("learned_date", { mode: "string" }).notNull(),
    stage: varchar("stage", { length: 20 }).$type<TopicStage>().notNull().default("day0"),
    nextDueDate: date("next_due_date", { mode: "string" }),
    queuedAt: timestamp("queued_at", { withTimezone: true }).defaultNow().notNull(),
    day0CompletedAt: timestamp("day0_completed_at", { withTimezone: true }),
    day3CompletedAt: timestamp("day3_completed_at", { withTimezone: true }),
    weeklyCompletedCount: integer("weekly_completed_count").notNull().default(0),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("topics_user_stage_due_idx").on(table.userId, table.stage, table.nextDueDate),
    index("topics_chapter_id_idx").on(table.chapterId),
    index("topics_user_learned_idx").on(table.userId, table.learnedDate),
  ],
);

export const monthlyCycles = pgTable(
  "monthly_cycles",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cycleKey: varchar("cycle_key", { length: 7 }).notNull(),
    cycleDate: date("cycle_date", { mode: "string" }).notNull(),
    pulledEarly: boolean("pulled_early").notNull().default(false),
    releasedAt: timestamp("released_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex("monthly_cycles_user_key_uidx").on(table.userId, table.cycleKey)],
);

export const monthlyQueueItems = pgTable(
  "monthly_queue_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    cycleId: uuid("cycle_id")
      .notNull()
      .references(() => monthlyCycles.id, { onDelete: "cascade" }),
    chapterId: uuid("chapter_id")
      .notNull()
      .references(() => chapters.id, { onDelete: "cascade" }),
    cycleKey: varchar("cycle_key", { length: 7 }).notNull(),
    cycleDate: date("cycle_date", { mode: "string" }).notNull(),
    position: integer("position").notNull(),
    status: varchar("status", { length: 20 })
      .$type<MonthlyQueueStatus>()
      .notNull()
      .default("pending"),
    queuedAt: timestamp("queued_at", { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    uniqueIndex("monthly_queue_cycle_chapter_uidx").on(table.cycleId, table.chapterId),
    index("monthly_queue_user_status_idx").on(table.userId, table.status, table.cycleDate),
  ],
);

export const reviewLogs = pgTable(
  "review_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemType: varchar("item_type", { length: 16 }).$type<"topic" | "chapter">().notNull(),
    topicId: uuid("topic_id").references(() => topics.id, { onDelete: "set null" }),
    chapterId: uuid("chapter_id").references(() => chapters.id, { onDelete: "set null" }),
    monthlyQueueItemId: uuid("monthly_queue_item_id").references(() => monthlyQueueItems.id, {
      onDelete: "set null",
    }),
    stage: varchar("stage", { length: 20 }).$type<ReviewStage>().notNull(),
    weeklyNumber: integer("weekly_number"),
    titleSnapshot: text("title_snapshot").notNull(),
    subjectNameSnapshot: varchar("subject_name_snapshot", { length: 120 }).notNull(),
    chapterNameSnapshot: varchar("chapter_name_snapshot", { length: 180 }).notNull(),
    reviewDate: date("review_date", { mode: "string" }).notNull(),
    previousState: jsonb("previous_state").$type<ReviewPreviousState>(),
    undoneAt: timestamp("undone_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("review_logs_user_date_idx").on(table.userId, table.reviewDate),
    index("review_logs_user_completed_idx").on(table.userId, table.completedAt),
  ],
);

export type UserRow = typeof users.$inferSelect;
export type SubjectRow = typeof subjects.$inferSelect;
export type ChapterRow = typeof chapters.$inferSelect;
export type TopicRow = typeof topics.$inferSelect;
export type MonthlyCycleRow = typeof monthlyCycles.$inferSelect;
export type MonthlyQueueItemRow = typeof monthlyQueueItems.$inferSelect;
export type ReviewLogRow = typeof reviewLogs.$inferSelect;
