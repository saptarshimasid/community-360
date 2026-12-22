import { z } from "zod";

export const createRoleSchema = z.object({
  name: z.string().trim().min(2).max(80),
  key: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_]/g, "_")),
  description: z.string().trim().max(240).optional(),
  permissionKeys: z.array(z.string()).min(1, "Select at least one permission"),
});

export const updateRolePermissionsSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(240).optional(),
  permissionKeys: z.array(z.string()).min(1),
});

export const assignUserRoleSchema = z.object({
  userId: z.string().trim().min(1),
  roleId: z.string().trim().min(1),
});
