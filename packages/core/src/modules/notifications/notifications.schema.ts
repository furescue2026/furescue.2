import { z } from "zod";

export const registerDeviceTokenSchema = z.object({
  expoPushToken: z
    .string()
    .trim()
    .regex(/^(ExponentPushToken|ExpoPushToken)\[.+\]$/, "Invalid push token")
    .max(255),
  platform: z.enum(["ios", "android"]),
  deviceId: z.string().trim().max(128).optional(),
});

export const unregisterDeviceTokenSchema = z.object({
  expoPushToken: z.string().trim().min(1).max(255),
});

export type RegisterDeviceTokenBody = z.infer<typeof registerDeviceTokenSchema>;
export type UnregisterDeviceTokenBody = z.infer<typeof unregisterDeviceTokenSchema>;
