import "dotenv/config";
import { PrismaClient, UserRole } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL wajib diisi");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_SEED !== "true") {
    throw new Error("Seed demo ditolak di production. Set ALLOW_DEMO_SEED=true hanya jika benar-benar disengaja.");
  }
  const demoPasswordHash = await bcrypt.hash("DemoPassword123!", 12);
  const demoTeacherPinHash = await bcrypt.hash("123456", 12);
  const admin = await prisma.user.upsert({
    where: { username: "admin" }, update: { passwordHash: demoPasswordHash },
    create: {
      name: "Admin Demo", username: "admin", email: "admin.demo@sunar.test",
      passwordHash: demoPasswordHash, role: UserRole.ADMIN,
    },
  });
  const teacherUser = await prisma.user.upsert({
    where: { email: "pengajar.demo@sunar.test" }, update: { passwordHash: demoTeacherPinHash },
    create: {
      name: "Pengajar Demo", email: "pengajar.demo@sunar.test",
      passwordHash: demoTeacherPinHash, role: UserRole.PENGAJAR,
    },
  });
  const teacher = await prisma.teacher.upsert({
    where: { userId: teacherUser.id }, update: { teacherCode: "PGJ-DEMO" },
    create: { userId: teacherUser.id, teacherCode: "PGJ-DEMO", whatsapp: "6281234567890" },
  });
  const instrument = await prisma.instrument.upsert({
    where: { name: "Piano" }, update: {}, create: { name: "Piano" },
  });
  await prisma.teacherInstrument.upsert({
    where: { teacherId_instrumentId: { teacherId: teacher.id, instrumentId: instrument.id } },
    update: {}, create: { teacherId: teacher.id, instrumentId: instrument.id },
  });
  const branch = await prisma.branch.upsert({
    where: { name: "Cabang Utama" }, update: { address: "Alamat Cabang Demo" },
    create: { name: "Cabang Utama", address: "Alamat Cabang Demo" },
  });
  const studio = await prisma.studio.upsert({
    where: { name: "Studio Utama" }, update: {},
    create: { branchId: branch.id, name: "Studio Utama", address: "Alamat Studio Demo", maxCapacity: 6 },
  });
  await prisma.teacherStudio.upsert({
    where: { teacherId_studioId: { teacherId: teacher.id, studioId: studio.id } },
    update: {}, create: { teacherId: teacher.id, studioId: studio.id },
  });
  const students = [];
  for (let index = 1; index <= 7; index += 1) {
    const guardian = await prisma.guardian.upsert({
      where: { whatsapp: `62812000000${index}` },
      update: { name: `Wali Demo ${index}` },
      create: { name: `Wali Demo ${index}`, whatsapp: `62812000000${index}` },
    });
    const existingStudent = await prisma.student.findFirst({
      where: { name: `Murid Demo ${index}`, guardianId: guardian.id },
    });
    const student = existingStudent ?? await prisma.student.create({
      data: { name: `Murid Demo ${index}`, guardianId: guardian.id },
    });
    await prisma.studentInstrument.upsert({
      where: { studentId_instrumentId: { studentId: student.id, instrumentId: instrument.id } },
      update: { isPrimary: true }, create: { studentId: student.id, instrumentId: instrument.id, isPrimary: true },
    });
    students.push(student);
  }
  console.log({ adminId: admin.id, teacherId: teacher.id, instrumentId: instrument.id, studioId: studio.id, studentIds: students.map((s) => s.id) });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
}).finally(() => prisma.$disconnect());
