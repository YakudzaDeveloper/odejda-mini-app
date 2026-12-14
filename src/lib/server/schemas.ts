import "server-only";
import { z } from "zod";
import { ImageSchema } from "./admin";

export const BannerSchema = z.object({
  image: ImageSchema,
  title: z.string().trim().max(60).default(""),
  subtitle: z.string().trim().max(120).default(""),
  link: z
    .string()
    .trim()
    .max(300)
    .regex(/^(category:\d+|product:\d+|https:\/\/.+)$/)
    .nullable()
    .default(null),
  isActive: z.boolean().default(true),
});

export const PromoSchema = z.object({
  code: z
    .string()
    .trim()
    .min(3, "Kod kamida 3 belgidan iborat boʻlsin.")
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Kodda faqat lotin harflari, raqamlar, «-» va «_» boʻlishi mumkin."),
  kind: z.enum(["percent", "fixed"]),
  value: z.number().int().positive("Chegirma miqdorini kiriting."),
  minTotal: z.number().int().min(0).default(0),
  maxUses: z.number().int().positive().nullable().default(null),
  perUserLimit: z.number().int().min(0).max(100).default(1),
  expiresAt: z.string().datetime({ offset: true }).nullable().default(null),
  isActive: z.boolean().default(true),
});

