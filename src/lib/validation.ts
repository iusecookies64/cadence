import { z } from "zod";
import { isValidDateString, isValidTimezone } from "./schedule";

export const subjectColorSchema = z.enum([
  "forest",
  "sienna",
  "indigo",
  "ochre",
  "plum",
  "teal",
  "slate",
  "rose",
]);

export const dateStringSchema = z
  .string()
  .trim()
  .refine(isValidDateString, "Expected a valid YYYY-MM-DD date.");

export const timezoneSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isValidTimezone, "Expected a valid IANA timezone.");

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "Username must be at least 3 characters.")
  .max(32, "Username must be at most 32 characters.")
  .regex(/^[a-zA-Z0-9_-]+$/, "Username may only contain letters, numbers, hyphens, and underscores.");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.");

export const signUpSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
  timezone: z.string().trim().optional(),
});

export const signInSchema = z.object({
  username: z.string().trim().min(1, "Username is required.").max(64),
  password: z.string().min(1, "Password is required.").max(128),
});

export const createSubjectSchema = z.object({
  name: z.string().trim().min(1, "Subject name is required.").max(120),
  color: subjectColorSchema.optional().default("forest"),
});

export const updateSubjectSchema = z.object({
  name: z.string().trim().min(1, "Subject name is required.").max(120).optional(),
  color: subjectColorSchema.optional(),
});

export const createChapterSchema = z.object({
  subjectId: z.string().uuid("Select a valid subject."),
  name: z.string().trim().min(1, "Chapter name is required.").max(180),
  notes: z.string().trim().max(2000).nullable().optional(),
});

export const updateChapterSchema = z.object({
  name: z.string().trim().min(1, "Chapter name is required.").max(180).optional(),
  notes: z.string().trim().max(2000).nullable().optional(),
  status: z.enum(["in_progress", "completed", "retired"]).optional(),
});

export const createTopicSchema = z.object({
  chapterId: z.string().uuid("Select a valid chapter."),
  title: z.string().trim().min(1, "Topic text is required.").max(500),
  notes: z.string().trim().max(3000).nullable().optional(),
  learnedDate: dateStringSchema.optional(),
});

export const updateTopicSchema = z.object({
  title: z.string().trim().min(1, "Topic text is required.").max(500).optional(),
  notes: z.string().trim().max(3000).nullable().optional(),
  chapterId: z.string().uuid().optional(),
  action: z.enum(["reset"]).optional(),
});

export const updateSettingsSchema = z.object({
  monthlyBatchSize: z.coerce.number().int().min(1).max(25).optional(),
  timezone: timezoneSchema.optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required."),
  newPassword: passwordSchema,
});
