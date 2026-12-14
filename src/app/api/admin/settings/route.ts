import { z } from "zod";
import { api, errors, ok, readJson } from "@/lib/server/errors";
import { requireAdmin } from "@/lib/server/auth";
import { getSettings, saveSettings } from "@/lib/server/config";
import { I18nRaw, ImageSchema, cleanI18n } from "@/lib/server/admin";

const text = (max: number) => z.string().trim().max(max);
const money = z.number().int().min(0).max(1_000_000_000);

const SettingsPatch = z
  .object({
    storeName: text(60).min(1, "storeNameRequired"),
    tagline: text(120),
    about: text(2000),
    logo: ImageSchema.nullable(),
    accent: z.string().regex(/^(mono|telegram|#[0-9a-fA-F]{6})$/),
    phone: text(40),
    supportUsername: text(40),
    instagram: text(120),
    address: text(300),
    workingHours: text(120),
    mapUrl: z.union([z.literal(""), z.string().trim().url().max(500)]),
    courierEnabled: z.boolean(),
    deliveryFee: money,
    freeDeliveryFrom: money,
    deliveryNote: text(300),
    pickupEnabled: z.boolean(),
    pickupAddress: text(300),
    pickupNote: text(300),
    cards: z
      .array(
        z.object({
          number: z
            .string()
            .trim()
            .transform((s) => s.replace(/\D/g, ""))
            .refine((s) => s.length >= 16 && s.length <= 19, "cardNumberInvalid"),
          holder: text(80),
          bank: text(60),
        }),
      )
      .max(4),
    paymentNote: text(500),
    paymentTimeoutHours: z.number().int().min(0).max(24 * 14),
    minOrder: money,
    sizeGuide: text(3000),
    lowStockThreshold: z.number().int().min(0).max(100),
    i18n: I18nRaw,
  })
  .partial();

export const GET = api(async (req) => {
  await requireAdmin(req);
  return ok({ settings: await getSettings(true) });
});

export const PUT = api(async (req) => {
  await requireAdmin(req);
  const parsed = SettingsPatch.safeParse(await readJson(req));
  if (!parsed.success) throw errors.fromZod(parsed.error);
  const patch = parsed.data;
  if (patch.courierEnabled === false && patch.pickupEnabled === false)
    throw errors.bad("deliveryMethodRequired");
  if (patch.i18n)
    patch.i18n = cleanI18n(
      patch.i18n,
      ["tagline", "about", "deliveryNote", "pickupNote", "paymentNote", "sizeGuide", "address", "workingHours"] as const,
      3000,
    );
  if (patch.supportUsername) patch.supportUsername = patch.supportUsername.replace(/^@/, "").replace(/^https?:\/\/t\.me\//, "");
  return ok({ settings: await saveSettings(patch) });
});
