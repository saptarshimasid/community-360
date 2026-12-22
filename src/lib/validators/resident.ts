import { z } from "zod";
import { indianPhoneSchema } from "./auth";

export const createResidentSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().toLowerCase(),
  phone: indianPhoneSchema,
  flatId: z.string().trim().min(1),
  membershipType: z.enum(["OWNER", "CO_OWNER", "TENANT", "FAMILY_MEMBER"]),
  moveInDate: z.string().optional(),
  moveOutDate: z.string().optional(),
  idType: z.enum(["AADHAAR", "PAN", "PASSPORT", "DRIVING_LICENSE", "VOTER_ID"]).optional(),
  idNumber: z.string().trim().max(30).optional(),
  profession: z.string().trim().max(80).optional(),
  bloodGroup: z.string().trim().max(10).optional(),
  emergencyContact: z.string().trim().max(100).optional(),
  emergencyPhone: z.string().trim().max(20).optional(),
  leaseStartDate: z.string().optional(),
  leaseEndDate: z.string().optional(),
  monthlyRent: z.coerce.number().nonnegative().optional(),
  securityDeposit: z.coerce.number().nonnegative().optional(),
  policeVerification: z.boolean().optional(),
  hidePhoneFromDir: z.boolean().optional(),
  hideEmailFromDir: z.boolean().optional(),
});

export const approvalDecisionSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED", "SUSPENDED"]),
  rejectionReason: z.string().trim().max(300).optional(),
});

export const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  alternatePhone: z.string().trim().max(20).optional(),
  emergencyContact: z.string().trim().max(100).optional(),
  emergencyPhone: z.string().trim().max(20).optional(),
  bloodGroup: z.string().trim().max(10).optional(),
  profession: z.string().trim().max(80).optional(),
  preferredLang: z.enum(["en", "hi", "bn"]).optional(),
  hidePhoneFromDir: z.boolean().optional(),
  hideEmailFromDir: z.boolean().optional(),
});

export const familyMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  relationship: z.string().trim().min(2).max(40),
  phone: z.string().trim().max(20).optional(),
  email: z.string().trim().email().optional().or(z.literal("")),
  dateOfBirth: z.string().optional(),
  isMinor: z.boolean().default(false),
  flatId: z.string().trim().optional(),
});
