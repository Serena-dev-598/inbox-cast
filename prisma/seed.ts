import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const username = "demo";
  const password = "demo1234";
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { username },
    update: { passwordHash },
    create: {
      username,
      email: "demo@inboxcast.app",
      name: "Demo User",
      passwordHash,
    },
  });

  console.log("Seeded demo user:");
  console.log(`  username: ${user.username}`);
  console.log(`  password: ${password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
