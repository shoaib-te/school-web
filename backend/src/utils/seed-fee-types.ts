import "dotenv/config";
import { connectDatabase, db } from "../config/prisma.js";

const defaultFeeTypes = [
  {
    name: "Fall 2026 Tuition",
    description: "Tuition fees for the Fall 2026 term.",
  },
  {
    name: "Monthly Tuition Fee",
    description: "Monthly student tuition fee.",
  },
  {
    name: "Library Late Fee",
    description: "Fee for overdue library materials.",
  },
  {
    name: "Laboratory Material Fee",
    description: "Fee for laboratory materials and supplies.",
  },
  {
    name: "Graduation Fee",
    description: "Fee for graduation-related expenses.",
  },
];

async function seedFeeTypes() {
  await connectDatabase();
  let created = 0;
  for (const feeType of defaultFeeTypes) {
    const existing = await db.feeType.findFirst({
      where: { name: feeType.name },
      select: { id: true },
    });
    if (existing) continue;

    await db.feeType.create({ data: feeType });
    created += 1;
  }
  console.log(`Default fee types ready. Created ${created}; already present ${defaultFeeTypes.length - created}.`);
}

seedFeeTypes()
  .catch((error: unknown) => {
    console.error("Fee type seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
