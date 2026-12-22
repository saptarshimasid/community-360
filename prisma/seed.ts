import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/crypto";
import {
  PERMISSIONS,
  SYSTEM_ROLE_DEFINITIONS,
} from "../src/lib/auth/permissions";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding Community360 database...");

  // 1. Permissions (idempotent)
  const permissionMap = new Map<string, string>();
  for (const perm of PERMISSIONS) {
    const record = await prisma.permission.upsert({
      where: { key: perm.key },
      update: {
        module: perm.module,
        action: perm.action,
        description: perm.description,
      },
      create: {
        key: perm.key,
        module: perm.module,
        action: perm.action,
        description: perm.description,
      },
    });
    permissionMap.set(perm.key, record.id);
  }

  // 2. System Roles & Role-Permission mappings
  const roleMap = new Map<string, string>();
  for (const def of SYSTEM_ROLE_DEFINITIONS) {
    let role = await prisma.role.findFirst({
      where: { societyId: null, key: def.key },
    });
    if (!role) {
      role = await prisma.role.create({
        data: {
          societyId: null,
          key: def.key,
          name: def.name,
          description: def.description,
          isSystem: true,
        },
      });
    } else {
      role = await prisma.role.update({
        where: { id: role.id },
        data: { name: def.name, description: def.description },
      });
    }
    roleMap.set(def.key, role.id);

    for (const permKey of def.permissions) {
      const permId = permissionMap.get(permKey);
      if (!permId) continue;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: permId } },
        update: {},
        create: { roleId: role.id, permissionId: permId },
      });
    }
  }

  // 3. Societies (2 isolated Indian communities)
  const greenwood = await prisma.society.upsert({
    where: { code: "GWH-BLR" },
    update: {},
    create: {
      code: "GWH-BLR",
      name: "Greenwood Heights",
      slug: "greenwood-heights",
      registrationNumber: "KA-BLR-RWA-2019-4481",
      addressLine1: "Plot 42, Outer Ring Road, Bellandur",
      addressLine2: "Near EcoSpace Business Park",
      city: "Bengaluru",
      state: "Karnataka",
      pincode: "560103",
      phone: "+918041239800",
      email: "office@greenwoodheights.in",
      timezone: "Asia/Kolkata",
      currency: "INR",
      settings: {
        create: {
          defaultLanguage: "en",
          maintenanceDueDay: 10,
          gracePeriodDays: 5,
          lateFeePercent: 1.5,
          gstRegistered: true,
          gstNumber: "29AABCG1234F1Z5",
          requireVisitorPhoto: false,
          allowResidentDirectory: true,
          requireTenantApproval: true,
          bankAccountName: "Greenwood Heights Apartment Owners Association",
          bankName: "HDFC Bank",
          bankAccountMasked: "XXXX XXXX 4821",
          bankIfsc: "HDFC0001234",
          upiId: "greenwoodrwa@hdfcbank",
        },
      },
    },
  });

  const shantiniketan = await prisma.society.upsert({
    where: { code: "SNR-KOL" },
    update: {},
    create: {
      code: "SNR-KOL",
      name: "Shantiniketan Residency",
      slug: "shantiniketan-residency",
      registrationNumber: "WB-KOL-CHS-2021-1920",
      addressLine1: "14, Action Area II, New Town",
      addressLine2: "Rajarhat Main Road",
      city: "Kolkata",
      state: "West Bengal",
      pincode: "700156",
      phone: "+913340017722",
      email: "committee@shantiniketanresidency.in",
      timezone: "Asia/Kolkata",
      currency: "INR",
      settings: {
        create: {
          defaultLanguage: "en",
          supportedLanguages: ["en", "bn", "hi"],
          maintenanceDueDay: 7,
          gracePeriodDays: 5,
          lateFeePercent: 1.0,
          bankAccountName: "Shantiniketan Co-operative Housing Society",
          bankName: "State Bank of India",
          bankAccountMasked: "XXXX XXXX 9104",
          bankIfsc: "SBIN0004321",
          upiId: "shantiniketan@sbi",
        },
      },
    },
  });

  // 4. Gates
  const gwhMainGate = await prisma.gate.upsert({
    where: { societyId_code: { societyId: greenwood.id, code: "MAIN" } },
    update: {},
    create: { societyId: greenwood.id, name: "Main Entrance Gate", code: "MAIN", gateType: "MAIN" },
  });
  await prisma.gate.upsert({
    where: { societyId_code: { societyId: greenwood.id, code: "SERVICE" } },
    update: {},
    create: { societyId: greenwood.id, name: "Service & Delivery Gate", code: "SERVICE", gateType: "SERVICE" },
  });
  await prisma.gate.upsert({
    where: { societyId_code: { societyId: shantiniketan.id, code: "MAIN" } },
    update: {},
    create: { societyId: shantiniketan.id, name: "North Main Gate", code: "MAIN", gateType: "MAIN" },
  });

  // 5. Towers, Floors, Flats for Greenwood Heights
  const gwhTowers = [
    { name: "Tower A (Banyan)", code: "A", totalFloors: 4, flatsPerFloor: 3 },
    { name: "Tower B (Gulmohar)", code: "B", totalFloors: 4, flatsPerFloor: 3 },
    { name: "Tower C (Neem)", code: "C", totalFloors: 3, flatsPerFloor: 2 },
  ];

  const gwhFlats: Array<{ id: string; flatNumber: string; towerCode: string }> = [];
  for (const t of gwhTowers) {
    const tower = await prisma.tower.upsert({
      where: { societyId_code: { societyId: greenwood.id, code: t.code } },
      update: {},
      create: {
        societyId: greenwood.id,
        name: t.name,
        code: t.code,
        totalFloors: t.totalFloors,
      },
    });
    for (let fl = 1; fl <= t.totalFloors; fl++) {
      const floor = await prisma.floor.upsert({
        where: { towerId_floorNumber: { towerId: tower.id, floorNumber: fl } },
        update: {},
        create: {
          societyId: greenwood.id,
          towerId: tower.id,
          floorNumber: fl,
          label: `Floor ${fl}`,
        },
      });
      for (let unit = 1; unit <= t.flatsPerFloor; unit++) {
        const flatNumber = `${t.code}-${fl}0${unit}`;
        const flatType =
          unit === 3 ? "BHK_3" : unit === 2 ? "BHK_2" : fl === t.totalFloors && t.code === "C" ? "PENTHOUSE" : "BHK_3";
        const areaSqFt = flatType === "PENTHOUSE" ? 2850 : flatType === "BHK_3" ? 1680 : 1240;
        const occ =
          flatNumber === "C-302" || flatNumber === "B-403" || flatNumber === "A-402"
            ? "VACANT"
            : flatNumber === "A-202" || flatNumber === "B-201"
              ? "TENANT_OCCUPIED"
              : "OWNER_OCCUPIED";

        const flat = await prisma.flat.upsert({
          where: { societyId_flatNumber: { societyId: greenwood.id, flatNumber } },
          update: {},
          create: {
            societyId: greenwood.id,
            towerId: tower.id,
            floorId: floor.id,
            flatNumber,
            flatType,
            areaSqFt,
            occupancyStatus: occ,
            intercomExt: `${t.code === "A" ? "1" : t.code === "B" ? "2" : "3"}${fl}0${unit}`,
          },
        });
        gwhFlats.push({ id: flat.id, flatNumber: flat.flatNumber, towerCode: t.code });
      }
    }
  }

  // Towers & Flats for Shantiniketan Residency (isolated second society)
  const snrTower = await prisma.tower.upsert({
    where: { societyId_code: { societyId: shantiniketan.id, code: "R" } },
    update: {},
    create: {
      societyId: shantiniketan.id,
      name: "Rabindra Block",
      code: "R",
      totalFloors: 3,
    },
  });
  const snrFlats: Array<{ id: string; flatNumber: string }> = [];
  for (let fl = 1; fl <= 3; fl++) {
    const floor = await prisma.floor.upsert({
      where: { towerId_floorNumber: { towerId: snrTower.id, floorNumber: fl } },
      update: {},
      create: {
        societyId: shantiniketan.id,
        towerId: snrTower.id,
        floorNumber: fl,
        label: `Floor ${fl}`,
      },
    });
    for (let u = 1; u <= 2; u++) {
      const flatNumber = `R-${fl}0${u}`;
      const flat = await prisma.flat.upsert({
        where: { societyId_flatNumber: { societyId: shantiniketan.id, flatNumber } },
        update: {},
        create: {
          societyId: shantiniketan.id,
          towerId: snrTower.id,
          floorId: floor.id,
          flatNumber,
          flatType: u === 1 ? "BHK_3" : "BHK_2",
          areaSqFt: u === 1 ? 1520 : 1150,
          occupancyStatus: fl === 3 && u === 2 ? "VACANT" : "OWNER_OCCUPIED",
        },
      });
      snrFlats.push({ id: flat.id, flatNumber: flat.flatNumber });
    }
  }

  // 6. Demo Users (Password for all dev seed users: Demo@12345)
  const devPasswordHash = hashPassword("Demo@12345");

  async function ensureUser(params: {
    email: string;
    phone: string;
    fullName: string;
    isSuperAdmin?: boolean;
    roleKey: string;
    societyId: string | null;
  }) {
    const user = await prisma.user.upsert({
      where: { email: params.email },
      update: {},
      create: {
        email: params.email,
        phone: params.phone,
        fullName: params.fullName,
        passwordHash: devPasswordHash,
        isEmailVerified: true,
        isPhoneVerified: true,
        isSuperAdmin: params.isSuperAdmin ?? false,
        dpdpConsentAt: new Date(),
      },
    });

    const roleId = roleMap.get(params.roleKey);
    if (roleId) {
      const existing = await prisma.userRole.findFirst({
        where: { userId: user.id, roleId, societyId: params.societyId },
      });
      if (!existing) {
        await prisma.userRole.create({
          data: { userId: user.id, roleId, societyId: params.societyId },
        });
      }
    }
    return user;
  }

  const superAdmin = await ensureUser({
    email: "superadmin@community360.in",
    phone: "+919800000001",
    fullName: "Arjun Kulkarni",
    isSuperAdmin: true,
    roleKey: "SUPER_ADMIN",
    societyId: null,
  });

  const gwhAdmin = await ensureUser({
    email: "admin@greenwoodheights.in",
    phone: "+919845011101",
    fullName: "Meera Nair",
    roleKey: "SOCIETY_ADMIN",
    societyId: greenwood.id,
  });

  const gwhPresident = await ensureUser({
    email: "president@greenwoodheights.in",
    phone: "+919845011102",
    fullName: "Rajesh Menon",
    roleKey: "PRESIDENT_SECRETARY",
    societyId: greenwood.id,
  });

  const gwhTreasurer = await ensureUser({
    email: "treasurer@greenwoodheights.in",
    phone: "+919845011103",
    fullName: "Kavita Deshmukh",
    roleKey: "TREASURER_ACCOUNTANT",
    societyId: greenwood.id,
  });

  const gwhGuard = await ensureUser({
    email: "guard@greenwoodheights.in",
    phone: "+919845011104",
    fullName: "Ramesh Yadav",
    roleKey: "SECURITY_GUARD",
    societyId: greenwood.id,
  });

  const gwhResidentOwner = await ensureUser({
    email: "resident@greenwoodheights.in",
    phone: "+919845011105",
    fullName: "Ananya Chatterjee",
    roleKey: "RESIDENT_OWNER",
    societyId: greenwood.id,
  });

  const gwhTenant = await ensureUser({
    email: "tenant@greenwoodheights.in",
    phone: "+919845011106",
    fullName: "Vikramaditya Rao",
    roleKey: "TENANT",
    societyId: greenwood.id,
  });

  const gwhPendingUser = await ensureUser({
    email: "priya.sharma@example.com",
    phone: "+919845011107",
    fullName: "Priya Sharma",
    roleKey: "RESIDENT_OWNER",
    societyId: greenwood.id,
  });

  const gwhPendingTenant = await ensureUser({
    email: "rohan.verma@example.com",
    phone: "+919845011108",
    fullName: "Rohan Verma",
    roleKey: "TENANT",
    societyId: greenwood.id,
  });

  const snrAdmin = await ensureUser({
    email: "admin@shantiniketan.in",
    phone: "+919830022201",
    fullName: "Subhankar Banerjee",
    roleKey: "SOCIETY_ADMIN",
    societyId: shantiniketan.id,
  });

  const snrResident = await ensureUser({
    email: "resident@shantiniketan.in",
    phone: "+919830022202",
    fullName: "Moumita Ghosh",
    roleKey: "RESIDENT_OWNER",
    societyId: shantiniketan.id,
  });

  // 7. Residents, Memberships, Ownership, Tenant, Family Members
  const findFlat = (num: string) => gwhFlats.find((f) => f.flatNumber === num)!;

  async function seedResident(params: {
    userId: string;
    societyId: string;
    flatId: string;
    membershipType: "OWNER" | "TENANT";
    status: "APPROVED" | "PENDING";
    profession?: string;
    bloodGroup?: string;
    idType?: string;
    idNumberMasked?: string;
    hidePhone?: boolean;
  }) {
    const resident = await prisma.resident.upsert({
      where: { userId: params.userId },
      update: {},
      create: {
        userId: params.userId,
        societyId: params.societyId,
        profession: params.profession,
        bloodGroup: params.bloodGroup,
        idType: params.idType,
        idNumberMasked: params.idNumberMasked,
        hidePhoneFromDir: params.hidePhone ?? false,
        hideEmailFromDir: true,
        status: params.status,
        isActive: true,
      },
    });

    await prisma.residentFlatMembership.upsert({
      where: {
        residentId_flatId_membershipType: {
          residentId: resident.id,
          flatId: params.flatId,
          membershipType: params.membershipType,
        },
      },
      update: {},
      create: {
        societyId: params.societyId,
        residentId: resident.id,
        flatId: params.flatId,
        membershipType: params.membershipType,
        moveInDate: new Date("2024-04-01"),
        approvalStatus: params.status,
        approvedById: params.status === "APPROVED" ? gwhAdmin.id : null,
        approvedAt: params.status === "APPROVED" ? new Date("2024-04-02") : null,
        isActive: true,
      },
    });

    if (params.membershipType === "OWNER" && params.status === "APPROVED") {
      const existingOwn = await prisma.ownershipRecord.findFirst({
        where: { flatId: params.flatId, residentId: resident.id },
      });
      if (!existingOwn) {
        await prisma.ownershipRecord.create({
          data: {
            societyId: params.societyId,
            flatId: params.flatId,
            residentId: resident.id,
            ownershipPercent: 100,
            startDate: new Date("2022-01-15"),
            isCurrent: true,
          },
        });
      }
    }

    if (params.membershipType === "TENANT" && params.status === "APPROVED") {
      const existingLease = await prisma.tenantRecord.findFirst({
        where: { flatId: params.flatId, residentId: resident.id },
      });
      if (!existingLease) {
        await prisma.tenantRecord.create({
          data: {
            societyId: params.societyId,
            flatId: params.flatId,
            residentId: resident.id,
            leaseStartDate: new Date("2026-01-01"),
            leaseEndDate: new Date("2026-12-31"),
            monthlyRent: 42000,
            securityDeposit: 150000,
            policeVerification: true,
            status: "APPROVED",
            isCurrent: true,
          },
        });
      }
    }

    return resident;
  }

  const ananyaRes = await seedResident({
    userId: gwhResidentOwner.id,
    societyId: greenwood.id,
    flatId: findFlat("A-101").id,
    membershipType: "OWNER",
    status: "APPROVED",
    profession: "Software Architect",
    bloodGroup: "O+",
    idType: "AADHAAR",
    idNumberMasked: "XXXXXXXX4512",
  });

  await seedResident({
    userId: gwhPresident.id,
    societyId: greenwood.id,
    flatId: findFlat("A-301").id,
    membershipType: "OWNER",
    status: "APPROVED",
    profession: "VP Operations",
    bloodGroup: "B+",
    idType: "PAN",
    idNumberMasked: "XXXXXX882K",
  });

  await seedResident({
    userId: gwhTreasurer.id,
    societyId: greenwood.id,
    flatId: findFlat("B-101").id,
    membershipType: "OWNER",
    status: "APPROVED",
    profession: "Chartered Accountant",
    bloodGroup: "A+",
    idType: "AADHAAR",
    idNumberMasked: "XXXXXXXX9920",
  });

  await seedResident({
    userId: gwhTenant.id,
    societyId: greenwood.id,
    flatId: findFlat("A-202").id,
    membershipType: "TENANT",
    status: "APPROVED",
    profession: "Product Manager",
    bloodGroup: "AB+",
    idType: "AADHAAR",
    idNumberMasked: "XXXXXXXX3310",
    hidePhone: true,
  });

  // Pending registrations awaiting Admin approval
  await seedResident({
    userId: gwhPendingUser.id,
    societyId: greenwood.id,
    flatId: findFlat("B-403").id,
    membershipType: "OWNER",
    status: "PENDING",
    profession: "Doctor",
    idType: "AADHAAR",
    idNumberMasked: "XXXXXXXX7731",
  });

  await seedResident({
    userId: gwhPendingTenant.id,
    societyId: greenwood.id,
    flatId: findFlat("C-302").id,
    membershipType: "TENANT",
    status: "PENDING",
    profession: "Data Scientist",
    idType: "PASSPORT",
    idNumberMasked: "XXXXX904",
  });

  // Second society resident
  await seedResident({
    userId: snrResident.id,
    societyId: shantiniketan.id,
    flatId: snrFlats[0]!.id,
    membershipType: "OWNER",
    status: "APPROVED",
    profession: "University Professor",
    bloodGroup: "O+",
  });

  // Family members for Ananya
  const existingFamCount = await prisma.familyMember.count({
    where: { residentId: ananyaRes.id },
  });
  if (existingFamCount === 0) {
    await prisma.familyMember.createMany({
      data: [
        {
          societyId: greenwood.id,
          residentId: ananyaRes.id,
          flatId: findFlat("A-101").id,
          fullName: "Siddharth Chatterjee",
          relationship: "Spouse",
          phone: "+919845011190",
          isMinor: false,
        },
        {
          societyId: greenwood.id,
          residentId: ananyaRes.id,
          flatId: findFlat("A-101").id,
          fullName: "Aarav Chatterjee",
          relationship: "Son",
          isMinor: true,
        },
      ],
    });
  }

  // 8. Financial Seed Data (Real Monthly Invoices, Payments, Expenses for Dashboard Charts)
  const existingInvoices = await prisma.invoice.count({
    where: { societyId: greenwood.id },
  });
  if (existingInvoices === 0) {
    const months = ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"];
    const sampleFlats = gwhFlats.slice(0, 6);
    let invSeq = 1;
    for (const m of months) {
      const [yy, mm] = m.split("-").map(Number);
      for (const fl of sampleFlats) {
        const amt = fl.towerCode === "A" ? 5500 : 4800;
        const isCurrent = m === "2026-12";
        const status =
          isCurrent && invSeq % 3 === 0
            ? "PENDING"
            : isCurrent && invSeq % 5 === 0
              ? "OVERDUE"
              : "PAID";
        const paidAmt = status === "PAID" ? amt : 0;

        const inv = await prisma.invoice.create({
          data: {
            societyId: greenwood.id,
            flatId: fl.id,
            invoiceNumber: `INV-GWH-${m.replace("-", "")}-${String(invSeq).padStart(3, "0")}`,
            billingMonth: m,
            issueDate: new Date(yy!, mm! - 1, 1),
            dueDate: new Date(yy!, mm! - 1, 10),
            subTotal: amt,
            totalAmount: amt,
            paidAmount: paidAmt,
            status,
            items: {
              create: [
                {
                  description: `Monthly Maintenance (${m})`,
                  quantity: 1,
                  unitPrice: amt - 800,
                  amount: amt - 800,
                },
                {
                  description: "Sinking Fund Contribution",
                  quantity: 1,
                  unitPrice: 800,
                  amount: 800,
                },
              ],
            },
          },
        });

        if (status === "PAID") {
          const payment = await prisma.payment.create({
            data: {
              societyId: greenwood.id,
              invoiceId: inv.id,
              amount: amt,
              mode: invSeq % 2 === 0 ? "UPI" : "NET_BANKING",
              status: "VERIFIED",
              referenceNumber: `UTR${yy}${mm}${String(invSeq).padStart(5, "0")}`,
              paidAt: new Date(yy!, mm! - 1, 5),
              verifiedByUserId: gwhTreasurer.id,
              verifiedAt: new Date(yy!, mm! - 1, 5),
            },
          });
          await prisma.receipt.create({
            data: {
              societyId: greenwood.id,
              paymentId: payment.id,
              receiptNumber: `RCP-GWH-${String(invSeq).padStart(4, "0")}`,
              amount: amt,
            },
          });
        }
        invSeq++;
      }
    }
  }

  // Expenses
  const existingExpenses = await prisma.expense.count({
    where: { societyId: greenwood.id },
  });
  if (existingExpenses === 0) {
    const expenseSeeds = [
      { voucher: "EXP-2026-001", category: "Security", desc: "Security Agency Monthly Retainer", amt: 145000, date: "2026-12-03" },
      { voucher: "EXP-2026-002", category: "Electricity", desc: "Common Area BESCOM Bill", amt: 68500, date: "2026-12-05" },
      { voucher: "EXP-2026-003", category: "Lift Maintenance", desc: "OTIS Quarterly AMC", amt: 42000, date: "2026-11-18" },
      { voucher: "EXP-2026-004", category: "Housekeeping", desc: "Housekeeping & Waste Staff", amt: 54000, date: "2026-11-02" },
      { voucher: "EXP-2026-005", category: "Water", desc: "BWSSB Tanker & STP Chemicals", amt: 31500, date: "2026-10-20" },
      { voucher: "EXP-2026-006", category: "Generator", desc: "DG Diesel Refill (400L)", amt: 38200, date: "2026-09-14" },
      { voucher: "EXP-2026-007", category: "Gardening", desc: "Landscaping & Seasonal Plants", amt: 18500, date: "2026-08-10" },
      { voucher: "EXP-2026-008", category: "Security", desc: "Security Agency Retainer (Jul)", amt: 142000, date: "2026-07-04" },
    ];
    for (const e of expenseSeeds) {
      await prisma.expense.create({
        data: {
          societyId: greenwood.id,
          createdById: gwhTreasurer.id,
          voucherNumber: e.voucher,
          category: e.category,
          description: e.desc,
          amount: e.amt,
          expenseDate: new Date(e.date),
          status: "PAID",
          paidAt: new Date(e.date),
        },
      });
    }
  }

  // 9. Visitors, Complaints, Announcements, Amenities, Staff, Notifications, Audit Logs
  if ((await prisma.visitorLog.count({ where: { societyId: greenwood.id } })) === 0) {
    await prisma.visitorLog.createMany({
      data: [
        {
          societyId: greenwood.id,
          flatId: findFlat("A-101").id,
          gateId: gwhMainGate.id,
          visitorName: "Swiggy Delivery — Kiran",
          visitorPhone: "+919900112233",
          category: "FOOD_DELIVERY",
          companyName: "Swiggy",
          status: "CHECKED_IN",
          checkedInAt: new Date(),
          guardUserId: gwhGuard.id,
        },
        {
          societyId: greenwood.id,
          flatId: findFlat("A-202").id,
          gateId: gwhMainGate.id,
          visitorName: "Suresh Kumar",
          visitorPhone: "+919900112244",
          category: "GUEST",
          vehicleNumber: "KA01MQ4421",
          status: "CHECKED_IN",
          checkedInAt: new Date(),
          guardUserId: gwhGuard.id,
        },
      ],
    });
  }

  if ((await prisma.complaint.count({ where: { societyId: greenwood.id } })) === 0) {
    await prisma.complaint.createMany({
      data: [
        {
          societyId: greenwood.id,
          flatId: findFlat("A-101").id,
          ticketNumber: "CMP-2026-101",
          reporterId: gwhResidentOwner.id,
          category: "LIFT",
          priority: "HIGH",
          title: "Tower A lift door sensor flickering",
          description: "Passenger lift #2 door reopens twice on floor 1 before closing.",
          status: "IN_PROGRESS",
        },
        {
          societyId: greenwood.id,
          flatId: findFlat("B-101").id,
          ticketNumber: "CMP-2026-102",
          reporterId: gwhTreasurer.id,
          category: "PLUMBING",
          priority: "MEDIUM",
          title: "Minor seepage near basement pillar B4",
          description: "Slow water drip noticed near parking slot B4.",
          status: "SUBMITTED",
        },
        {
          societyId: greenwood.id,
          flatId: findFlat("A-202").id,
          ticketNumber: "CMP-2026-103",
          reporterId: gwhTenant.id,
          category: "HOUSEKEEPING",
          priority: "LOW",
          title: "Lobby glass cleaning pending",
          description: "Tower A ground floor lobby glass needs wiping.",
          status: "RESOLVED",
          resolvedAt: new Date(),
        },
      ],
    });
  }

  if ((await prisma.announcement.count({ where: { societyId: greenwood.id } })) === 0) {
    await prisma.announcement.createMany({
      data: [
        {
          societyId: greenwood.id,
          authorId: gwhAdmin.id,
          type: "MEETING",
          title: "Annual General Meeting (AGM) — January 2027",
          body: "All flat owners are invited to the AGM at the Clubhouse Multipurpose Hall on Sunday, 10 Jan 2027 at 10:30 AM IST. Financial audit report for FY 2025-26 will be tabled.",
          isPinned: true,
        },
        {
          societyId: greenwood.id,
          authorId: gwhAdmin.id,
          type: "MAINTENANCE",
          title: "Overhead Tank Cleaning Schedule",
          body: "Tower A & B overhead water tanks will be cleaned on Saturday from 10:00 AM to 2:00 PM. Please store water in advance.",
          isPinned: false,
        },
      ],
    });
  }

  if ((await prisma.amenity.count({ where: { societyId: greenwood.id } })) === 0) {
    await prisma.amenity.createMany({
      data: [
        {
          societyId: greenwood.id,
          name: "Community Hall (Clubhouse)",
          capacity: 120,
          hourlyRate: 2500,
          depositAmount: 10000,
          requiresApproval: true,
        },
        {
          societyId: greenwood.id,
          name: "Badminton Court 1",
          capacity: 4,
          hourlyRate: 200,
          depositAmount: 0,
          requiresApproval: false,
        },
        {
          societyId: greenwood.id,
          name: "Guest Suite (Tower C)",
          capacity: 3,
          hourlyRate: 1800,
          depositAmount: 3000,
          requiresApproval: true,
        },
      ],
    });
  }

  if ((await prisma.notification.count({ where: { userId: gwhAdmin.id } })) === 0) {
    await prisma.notification.createMany({
      data: [
        {
          societyId: greenwood.id,
          userId: gwhAdmin.id,
          category: "RESIDENT_APPROVAL",
          title: "New Resident Registration Pending",
          body: "Priya Sharma requested owner registration for Flat B-403.",
          linkUrl: "/admin/residents?tab=approvals",
        },
        {
          societyId: greenwood.id,
          userId: gwhAdmin.id,
          category: "RESIDENT_APPROVAL",
          title: "Tenant Onboarding Request",
          body: "Rohan Verma submitted a tenant onboarding request for Flat C-302.",
          linkUrl: "/admin/residents?tab=approvals",
        },
        {
          societyId: greenwood.id,
          userId: gwhResidentOwner.id,
          category: "ANNOUNCEMENT",
          title: "AGM Notice Published",
          body: "Annual General Meeting scheduled for 10 Jan 2027 at 10:30 AM.",
          linkUrl: "/resident/dashboard",
        },
      ],
    });
  }

  if ((await prisma.auditLog.count({ where: { societyId: greenwood.id } })) === 0) {
    await prisma.auditLog.createMany({
      data: [
        {
          societyId: greenwood.id,
          actorId: superAdmin.id,
          action: "SOCIETY_INITIALIZED",
          entityType: "Society",
          entityId: greenwood.id,
          metadata: { code: greenwood.code },
        },
        {
          societyId: greenwood.id,
          actorId: gwhAdmin.id,
          action: "RESIDENT_APPROVED",
          entityType: "Resident",
          entityId: ananyaRes.id,
          metadata: { flatNumber: "A-101" },
        },
        {
          societyId: greenwood.id,
          actorId: gwhTreasurer.id,
          action: "INVOICE_BATCH_GENERATED",
          entityType: "Invoice",
          metadata: { billingMonth: "2026-12", count: 6 },
        },
      ],
    });
  }

  console.log("✅ Community360 seed completed successfully!");
  console.log("   Dev seed password for all demo accounts: Demo@12345");
  console.log("   - Super Admin : superadmin@community360.in");
  console.log("   - Society Admin (Greenwood) : admin@greenwoodheights.in");
  console.log("   - Treasurer (Greenwood) : treasurer@greenwoodheights.in");
  console.log("   - Resident Owner (Greenwood) : resident@greenwoodheights.in");
  console.log("   - Security Guard (Greenwood) : guard@greenwoodheights.in");
  console.log("   - Society Admin (Shantiniketan) : admin@shantiniketan.in");
  console.log(`   - Seeded ${snrAdmin.email} & ${snrResident.email}`);
}

main()
  .catch((err) => {
    console.error("❌ Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
