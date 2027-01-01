import { z } from "zod";
import {
  SUPPORTED_CURRENCIES,
  SUPPORTED_VOICE_LANGS,
  TRANSACTION_CATEGORIES,
  TRANSACTION_SOURCES,
} from "./types.ts";
import { isValidTimezone } from "./summary.ts";

export const GMAIL_EMAIL_REGEX =
  /^[a-z0-9](?:[a-z0-9._%+-]*[a-z0-9])?@gmail\.com$/;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Please enter a valid @gmail.com email address.")
  .refine((val) => GMAIL_EMAIL_REGEX.test(val), {
    message: "Only @gmail.com email addresses are allowed.",
  });

export const mobileSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[^\d+]/g, "").trim())
  .refine(
    (v) => {
      if (!v) return true;
      const digits = v.replace(/\D/g, "");
      return digits.length >= 7 && digits.length <= 15;
    },
    { message: "Please enter a valid mobile number (7-15 digits)." }
  );

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be at most 128 characters.");

export const timezoneSchema = z
  .string()
  .trim()
  .refine((v) => isValidTimezone(v), { message: "Invalid IANA timezone." });

export const categoryBudgetsSchema = z
  .record(
    z.enum(TRANSACTION_CATEGORIES as [string, ...string[]]),
    z.number().finite().min(0).max(1_000_000_000)
  )
  .optional();

export const transactionCreateSchema = z.object({
  id: z.string().uuid("Transaction id must be a valid UUID.").optional(),
  title: z
    .string()
    .trim()
    .min(1, "Title is required.")
    .max(120, "Title must be 120 characters or less."),
  amount: z
    .number()
    .finite()
    .positive("Amount must be greater than zero.")
    .max(1_000_000_000),
  type: z.enum(["INCOME", "EXPENSE"]),
  category: z.enum(TRANSACTION_CATEGORIES as [string, ...string[]]),
  isRecurring: z.boolean().default(false),
  recurringFrequency: z.enum(["monthly", "weekly"]).optional(),
  recurringParentId: z.string().uuid().optional(),
  date: z
    .string()
    .refine((s) => !Number.isNaN(Date.parse(s)), { message: "Invalid date." })
    .optional(),
  source: z
    .enum(TRANSACTION_SOURCES as [string, ...string[]])
    .default("manual"),
});

export const transactionBatchCreateSchema = z.object({
  items: z.array(transactionCreateSchema).min(1).max(500),
});

export const transactionPatchSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    amount: z.number().finite().positive().max(1_000_000_000).optional(),
    type: z.enum(["INCOME", "EXPENSE"]).optional(),
    category: z
      .enum(TRANSACTION_CATEGORIES as [string, ...string[]])
      .optional(),
    isRecurring: z.boolean().optional(),
    recurringFrequency: z.enum(["monthly", "weekly"]).nullable().optional(),
    date: z
      .string()
      .refine((s) => !Number.isNaN(Date.parse(s)), { message: "Invalid date." })
      .optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: "At least one field must be provided to update.",
  });

export const settingsPatchSchema = z
  .object({
    baseMonthlyIncome: z
      .number()
      .finite()
      .min(-1_000_000_000)
      .max(1_000_000_000)
      .optional(),
    monthlyBudgetCap: z.number().finite().min(0).max(1_000_000_000).optional(),
    currencySymbol: z
      .enum(SUPPORTED_CURRENCIES as unknown as [string, ...string[]])
      .optional(),
    convertExisting: z.boolean().optional(),
    conversionRate: z.number().finite().positive().max(100000).optional(),
    voiceReadoutEnabled: z.boolean().optional(),
    timezone: timezoneSchema.optional(),
    voiceLang: z
      .enum(SUPPORTED_VOICE_LANGS as unknown as [string, ...string[]])
      .optional(),
    categoryBudgets: categoryBudgetsSchema,
  })
  .superRefine((data, ctx) => {
    if (data.convertExisting && !data.conversionRate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["conversionRate"],
        message: "conversionRate is required when convertExisting is true.",
      });
    }
  });

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Full name is required.").max(80),
  email: emailSchema,
  mobile: mobileSchema.optional().default(""),
  password: passwordSchema,
  timezone: timezoneSchema.optional().default("Asia/Kolkata"),
  voiceLang: z
    .enum(SUPPORTED_VOICE_LANGS as unknown as [string, ...string[]])
    .optional()
    .default("en-IN"),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required.").max(128),
});

export const forgotPasswordRequestSchema = z.object({
  email: emailSchema,
});

export const forgotPasswordCompleteSchema = z.object({
  token: z.string().min(16, "Invalid reset token.").max(256),
  newPassword: passwordSchema,
});

export const adminClaimSchema = z.object({
  name: z.string().trim().min(1).max(80).default("Administrator"),
  email: emailSchema,
  mobile: mobileSchema.optional().default(""),
  password: passwordSchema,
  setupToken: z.string().optional(),
});

export const adminCreateClientSchema = z.object({
  name: z.string().trim().min(1, "Client full name is required.").max(80),
  email: emailSchema,
  mobile: mobileSchema.optional().default(""),
  password: passwordSchema,
  baseMonthlyIncome: z.number().finite().min(0).max(1_000_000_000).default(0),
  monthlyBudgetCap: z.number().finite().min(0).max(1_000_000_000).default(0),
  currencySymbol: z
    .enum(SUPPORTED_CURRENCIES as unknown as [string, ...string[]])
    .default("₹"),
  timezone: timezoneSchema.optional().default("Asia/Kolkata"),
});

export const adminUpdateClientSchema = z.object({
  user: z
    .object({
      name: z.string().trim().min(1).max(80).optional(),
      email: emailSchema.optional(),
      mobile: mobileSchema.optional(),
      newPassword: passwordSchema.optional(),
      timezone: timezoneSchema.optional(),
    })
    .optional(),
  settings: settingsPatchSchema.optional(),
  transactions: z.array(transactionCreateSchema).max(500).optional(),
});

export const adminUpdateProfileSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  email: emailSchema.optional(),
  mobile: mobileSchema.optional(),
  newPassword: passwordSchema.optional(),
});

export const adminResetScopeSchema = z.object({
  scope: z.enum(["spending", "budget_cap", "income", "all"]),
});

export const aiVoiceCommandInputSchema = z.object({
  transcript: z.string().trim().min(1, "Transcript is required.").max(1000),
  nowIso: z
    .string()
    .refine((s) => !Number.isNaN(Date.parse(s)))
    .optional(),
  monthKey: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
});

export const aiInsightsInputSchema = z.object({
  monthKey: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional(),
  forceRefresh: z.boolean().optional().default(false),
});

export const aiVoiceOutputSchema = z.object({
  intent: z.enum(["LOG_TRANSACTION", "QUERY_ANALYTICS"]),
  transactions: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        amount: z.number().finite().positive().max(1_000_000_000),
        type: z.enum(["INCOME", "EXPENSE"]),
        category: z.enum(TRANSACTION_CATEGORIES as [string, ...string[]]),
        isRecurring: z.boolean(),
        date: z.string().refine((s) => !Number.isNaN(Date.parse(s))),
      })
    )
    .max(25),
  answer: z.string().trim().min(1).max(800),
});

export const aiInsightsOutputSchema = z.object({
  recurringDetected: z.array(
    z.object({
      title: z.string().trim().min(1).max(120),
      amount: z.number().finite().nonnegative(),
      category: z.string().trim().min(1).max(40),
      cadence: z.string().trim().min(1).max(40),
      reason: z.string().trim().min(1).max(200),
    })
  ),
  overspendingCategories: z.array(
    z.object({
      category: z.string().trim().min(1).max(40),
      spent: z.number().finite().nonnegative(),
      sharePercent: z.number().finite().min(0).max(100),
      flagReason: z.string().trim().min(1).max(240),
    })
  ),
  recommendations: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(120),
        action: z.string().trim().min(1).max(350),
        potentialSavings: z.string().trim().min(1).max(80),
      })
    )
    .max(5),
});
