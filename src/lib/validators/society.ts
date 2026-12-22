import { z } from "zod";

export const createSocietySchema = z.object({
  name: z.string().trim().min(3).max(160),
  code: z
    .string()
    .trim()
    .min(2)
    .max(20)
    .transform((v) => v.toUpperCase().replace(/[^A-Z0-9_-]/g, "")),
  registrationNumber: z.string().trim().max(80).optional(),
  addressLine1: z.string().trim().min(4).max(200),
  addressLine2: z.string().trim().max(200).optional(),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, "Enter a valid 6-digit Indian pincode"),
  phone: z.string().trim().max(20).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
});

export const updateSocietySettingsSchema = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  addressLine1: z.string().trim().min(4).max(200).optional(),
  city: z.string().trim().min(2).max(80).optional(),
  state: z.string().trim().min(2).max(80).optional(),
  pincode: z.string().trim().regex(/^\d{6}$/).optional(),
  phone: z.string().trim().max(20).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  defaultLanguage: z.enum(["en", "hi", "bn"]).optional(),
  maintenanceDueDay: z.coerce.number().int().min(1).max(28).optional(),
  gracePeriodDays: z.coerce.number().int().min(0).max(30).optional(),
  lateFeePercent: z.coerce.number().min(0).max(24).optional(),
  gstRegistered: z.boolean().optional(),
  gstNumber: z.string().trim().max(20).optional(),
  requireVisitorPhoto: z.boolean().optional(),
  allowResidentDirectory: z.boolean().optional(),
  requireTenantApproval: z.boolean().optional(),
  bankAccountName: z.string().trim().max(120).optional(),
  bankName: z.string().trim().max(120).optional(),
  bankAccountMasked: z.string().trim().max(40).optional(),
  bankIfsc: z.string().trim().max(15).optional(),
  upiId: z.string().trim().max(80).optional(),
});

export const createTowerSchema = z.object({
  name: z.string().trim().min(1).max(80),
  code: z
    .string()
    .trim()
    .min(1)
    .max(12)
    .transform((v) => v.toUpperCase()),
  totalFloors: z.coerce.number().int().min(1).max(100),
  description: z.string().trim().max(200).optional(),
});

export const createFlatSchema = z.object({
  towerId: z.string().trim().min(1),
  floorNumber: z.coerce.number().int().min(0).max(100),
  flatNumber: z.string().trim().min(1).max(24).transform((v) => v.toUpperCase()),
  flatType: z.enum([
    "STUDIO",
    "BHK_1",
    "BHK_2",
    "BHK_3",
    "BHK_4",
    "PENTHOUSE",
    "DUPLEX",
    "SHOP",
    "OFFICE",
  ]),
  areaSqFt: z.coerce.number().positive().max(50000),
  occupancyStatus: z
    .enum(["VACANT", "OWNER_OCCUPIED", "TENANT_OCCUPIED", "UNDER_RENOVATION"])
    .default("VACANT"),
  intercomExt: z.string().trim().max(20).optional(),
  electricityMeter: z.string().trim().max(40).optional(),
  waterMeter: z.string().trim().max(40).optional(),
});

export const updateFlatSchema = createFlatSchema.partial();
