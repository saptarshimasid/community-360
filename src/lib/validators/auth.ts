import { z } from "zod";

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s\-()]/g, ""))
  .refine((v) => /^(\+91)?[6-9]\d{9}$/.test(v), {
    message: "Enter a valid 10-digit Indian mobile number",
  })
  .transform((v) => (v.startsWith("+91") ? v : `+91${v}`));

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Email or mobile number is required"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const sendOtpSchema = z.object({
  phone: indianPhoneSchema,
  purpose: z.enum(["LOGIN", "REGISTER", "PASSWORD_RESET"]).default("LOGIN"),
});

export const verifyOtpSchema = z.object({
  phone: indianPhoneSchema,
  otp: z.string().trim().regex(/^\d{6}$/, "OTP must be 6 digits"),
  purpose: z.enum(["LOGIN", "REGISTER", "PASSWORD_RESET"]).default("LOGIN"),
});

export const registerResidentSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Enter a valid email address").toLowerCase(),
  phone: indianPhoneSchema,
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/\d/, "Include at least one number"),
  societyId: z.string().trim().min(1, "Select a society"),
  flatId: z.string().trim().min(1, "Select your flat"),
  membershipType: z.enum(["OWNER", "TENANT"]).default("OWNER"),
  moveInDate: z.string().optional(),
  dpdpConsent: z.literal(true, {
    errorMap: () => ({ message: "Privacy consent is required to register" }),
  }),
});

export const forgotPasswordSchema = z.object({
  identifier: z.string().trim().min(3, "Enter your registered email or mobile number"),
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, "Invalid reset token"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Za-z]/, "Include at least one letter")
    .regex(/\d/, "Include at least one number"),
});

export const switchSocietySchema = z.object({
  societyId: z.string().trim().min(1),
});
