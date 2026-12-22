import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/crypto";
import { getAdminDashboardMetrics } from "@/server/services/dashboard";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("PostgreSQL Integration — Multi-Society & Workflow A", () => {
  it("isolates dashboard metrics between Greenwood Heights and Shantiniketan Residency", async () => {
    const gwh = await prisma.society.findUniqueOrThrow({ where: { code: "GWH-BLR" } });
    const snr = await prisma.society.findUniqueOrThrow({ where: { code: "SNR-KOL" } });

    const [gwhMetrics, snrMetrics] = await Promise.all([
      getAdminDashboardMetrics(gwh.id, "month"),
      getAdminDashboardMetrics(snr.id, "month"),
    ]);

    expect(gwhMetrics.summary.totalFlats).toBeGreaterThan(snrMetrics.summary.totalFlats);
    expect(gwhMetrics.summary.totalFlats).toBe(30);
    expect(snrMetrics.summary.totalFlats).toBe(6);
    expect(gwhMetrics.summary.pendingApprovals).toBe(2);
    expect(snrMetrics.summary.pendingApprovals).toBe(0);
    expect(gwhMetrics.summary.collected).toBeGreaterThan(0);
    expect(snrMetrics.summary.collected).toBe(0);
  });

  it("completes Workflow A: create flat → register owner → approve → add family → cleanup", async () => {
    const society = await prisma.society.findUniqueOrThrow({ where: { code: "SNR-KOL" } });
    const tower = await prisma.tower.findFirstOrThrow({ where: { societyId: society.id } });
    const floor = await prisma.floor.findFirstOrThrow({ where: { towerId: tower.id } });
    const testFlatNum = `TST-${Date.now().toString().slice(-4)}`;
    const testEmail = `wf-a-${Date.now()}@example.com`;
    const testPhone = `+9199${String(Date.now()).slice(-8)}`;

    let createdFlatId: string | null = null;
    let createdUserId: string | null = null;

    try {
      // 1. Admin creates flat
      const flat = await prisma.flat.create({
        data: {
          societyId: society.id,
          towerId: tower.id,
          floorId: floor.id,
          flatNumber: testFlatNum,
          flatType: "BHK_2",
          areaSqFt: 1180,
          occupancyStatus: "VACANT",
        },
      });
      createdFlatId = flat.id;

      // 2. Owner registers (PENDING)
      const user = await prisma.user.create({
        data: {
          fullName: "Workflow A Owner",
          email: testEmail,
          phone: testPhone,
          passwordHash: hashPassword("TestPass@123"),
          dpdpConsentAt: new Date(),
        },
      });
      createdUserId = user.id;

      const resident = await prisma.resident.create({
        data: { userId: user.id, societyId: society.id, status: "PENDING" },
      });

      const membership = await prisma.residentFlatMembership.create({
        data: {
          societyId: society.id,
          residentId: resident.id,
          flatId: flat.id,
          membershipType: "OWNER",
          approvalStatus: "PENDING",
        },
      });
      expect(membership.approvalStatus).toBe("PENDING");

      // 3. Admin approves -> flat becomes OWNER_OCCUPIED
      await prisma.$transaction([
        prisma.residentFlatMembership.update({
          where: { id: membership.id },
          data: { approvalStatus: "APPROVED", approvedAt: new Date() },
        }),
        prisma.resident.update({
          where: { id: resident.id },
          data: { status: "APPROVED" },
        }),
        prisma.flat.update({
          where: { id: flat.id },
          data: { occupancyStatus: "OWNER_OCCUPIED" },
        }),
      ]);

      const updatedFlat = await prisma.flat.findUniqueOrThrow({ where: { id: flat.id } });
      expect(updatedFlat.occupancyStatus).toBe("OWNER_OCCUPIED");

      // 4. Resident adds family member
      const fam = await prisma.familyMember.create({
        data: {
          societyId: society.id,
          residentId: resident.id,
          flatId: flat.id,
          fullName: "Workflow A Spouse",
          relationship: "Spouse",
        },
      });
      expect(fam.id).toBeTruthy();
    } finally {
      // Cleanup test records cleanly
      if (createdUserId) {
        await prisma.user.deleteMany({ where: { id: createdUserId } });
      }
      if (createdFlatId) {
        await prisma.flat.deleteMany({ where: { id: createdFlatId } });
      }
    }
  });
});
