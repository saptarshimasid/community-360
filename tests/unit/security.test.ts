import { describe, expect, it } from "vitest";
import {
  generateOtp,
  hashPassword,
  safeCompare,
  sha256,
  verifyPassword,
} from "@/lib/auth/crypto";
import { signSessionToken, verifySessionToken } from "@/lib/auth/jwt";
import {
  hasPermission,
  resolveHomeRoute,
  SYSTEM_ROLE_DEFINITIONS,
} from "@/lib/auth/permissions";
import {
  escapeCsvCell,
  formatINR,
  maskEmail,
  maskIdNumber,
  maskPhone,
  toCsv,
} from "@/lib/format";
import {
  indianPhoneSchema,
  registerResidentSchema,
} from "@/lib/validators/auth";
import { isValidUploadFile } from "@/lib/storage";

describe("Security & Crypto Utilities", () => {
  it("hashes and verifies passwords with per-user scrypt salt", () => {
    const hash1 = hashPassword("StrongPass@123");
    const hash2 = hashPassword("StrongPass@123");
    expect(hash1).not.toBe(hash2);
    expect(verifyPassword("StrongPass@123", hash1)).toBe(true);
    expect(verifyPassword("WrongPass@123", hash1)).toBe(false);
  });

  it("generates 6-digit numeric OTPs", () => {
    for (let i = 0; i < 20; i++) {
      expect(generateOtp(6)).toMatch(/^\d{6}$/);
    }
  });

  it("compares digests safely", () => {
    const a = sha256("hello");
    const b = sha256("hello");
    const c = sha256("world");
    expect(safeCompare(a, b)).toBe(true);
    expect(safeCompare(a, c)).toBe(false);
  });

  it("signs and verifies JWT session tokens", async () => {
    const token = await signSessionToken({
      sid: "sess_1",
      uid: "user_1",
      roles: ["SOCIETY_ADMIN"],
      isSuperAdmin: false,
      activeSocietyId: "soc_1",
    });
    const decoded = await verifySessionToken(token);
    expect(decoded).toMatchObject({
      sid: "sess_1",
      uid: "user_1",
      roles: ["SOCIETY_ADMIN"],
      activeSocietyId: "soc_1",
    });
    expect(await verifySessionToken("tampered.token.value")).toBeNull();
  });
});

describe("RBAC & Routing", () => {
  it("grants all permissions to Super Admin", () => {
    expect(hasPermission([], "societies:manage", true)).toBe(true);
    expect(hasPermission(["flats:read"], "societies:manage", false)).toBe(false);
    expect(hasPermission(["flats:read"], "flats:read", false)).toBe(true);
  });

  it("routes each role to its dedicated portal", () => {
    expect(resolveHomeRoute(["SUPER_ADMIN"], true)).toBe("/admin/dashboard");
    expect(resolveHomeRoute(["SOCIETY_ADMIN"])).toBe("/admin/dashboard");
    expect(resolveHomeRoute(["TREASURER_ACCOUNTANT"])).toBe("/admin/dashboard");
    expect(resolveHomeRoute(["SECURITY_GUARD"])).toBe("/guard/dashboard");
    expect(resolveHomeRoute(["RESIDENT_OWNER"])).toBe("/resident/dashboard");
    expect(resolveHomeRoute(["TENANT"])).toBe("/resident/dashboard");
  });

  it("defines all 9 required built-in roles", () => {
    const keys = SYSTEM_ROLE_DEFINITIONS.map((r) => r.key);
    expect(keys).toContain("SUPER_ADMIN");
    expect(keys).toContain("SOCIETY_ADMIN");
    expect(keys).toContain("PRESIDENT_SECRETARY");
    expect(keys).toContain("TREASURER_ACCOUNTANT");
    expect(keys).toContain("RESIDENT_OWNER");
    expect(keys).toContain("TENANT");
    expect(keys).toContain("SECURITY_GUARD");
    expect(keys).toContain("FACILITY_MANAGER");
    expect(keys).toContain("AUDITOR");
  });
});

describe("India Formatters, DPDP Masking & CSV Safety", () => {
  it("formats INR with Indian lakh grouping", () => {
    expect(formatINR(145000)).toBe("₹1,45,000");
    expect(formatINR(5500.5, true)).toBe("₹5,500.50");
    expect(formatINR(null)).toBe("₹0");
  });

  it("masks personal phone, email, and ID numbers", () => {
    expect(maskPhone("+919845011105")).toBe("+91••••105");
    expect(maskEmail("ananya.chatterjee@example.com")).toBe("an••••@example.com");
    expect(maskIdNumber("123456789012")).toBe("XXXXXXXX9012");
  });

  it("neutralizes CSV formula injection payloads", () => {
    expect(escapeCsvCell("=CMD|' /C calc'!A0")).toBe(`"'=CMD|' /C calc'!A0"`);
    const csv = toCsv(["Flat", "Note"], [["A-101", "+SUM(A1:A2)"]]);
    expect(csv).toContain(`"'+SUM(A1:A2)"`);
  });
});

describe("Validators & Upload Security", () => {
  it("normalizes Indian mobile numbers to +91 format", () => {
    expect(indianPhoneSchema.parse("98450 11105")).toBe("+919845011105");
    expect(indianPhoneSchema.parse("+919845011105")).toBe("+919845011105");
    expect(() => indianPhoneSchema.parse("12345")).toThrow();
  });

  it("requires DPDP privacy consent for resident registration", () => {
    const base = {
      fullName: "Priya Sharma",
      email: "priya@example.com",
      phone: "9876543210",
      password: "Password1",
      societyId: "soc_1",
      flatId: "flat_1",
      membershipType: "OWNER" as const,
    };
    expect(registerResidentSchema.safeParse({ ...base, dpdpConsent: false }).success).toBe(false);
    expect(registerResidentSchema.safeParse({ ...base, dpdpConsent: true }).success).toBe(true);
  });

  it("restricts file uploads by MIME type and 5MB size cap", () => {
    expect(isValidUploadFile("application/pdf", 1024)).toBe(true);
    expect(isValidUploadFile("image/jpeg", 500_000)).toBe(true);
    expect(isValidUploadFile("application/x-sh", 100)).toBe(false);
    expect(isValidUploadFile("image/png", 10 * 1024 * 1024)).toBe(false);
  });
});
