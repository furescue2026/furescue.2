import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../packages/core/src/generated/prisma/client.ts";

/**
 * Seeds reference data only (roles + Mati City barangays). Idempotent.
 * Run with: npm run db:seed
 */
const adapter = new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const ROLES = [
  {
    roleName: "community_user" as const,
    description: "Residents who report animals, adopt, and submit adoption posts",
  },
  {
    roleName: "rescuer" as const,
    description: "Field staff and partner volunteers handling assigned cases",
  },
  {
    roleName: "admin" as const,
    description: "City Vet / animal welfare office with full system access",
  },
];

/** Official barangays of Mati City, Davao Oriental (26). */
const BARANGAYS = [
  "Badas",
  "Bobon",
  "Buso",
  "Cabuaya",
  "Central (City Proper)",
  "Culian",
  "Dahican",
  "Danao",
  "Dawan",
  "Don Enrique Lopez",
  "Don Martin Marundan",
  "Don Salvador Lopez, Sr.",
  "Langka",
  "Lawigan",
  "Libudon",
  "Luban",
  "Macambol",
  "Mamali",
  "Matiao",
  "Mayo",
  "Sainz",
  "Sanghay",
  "Tagabakid",
  "Tagbinonga",
  "Taguibo",
  "Tamisan",
];

/** Approximate barangay centers, used to infer the barangay from GPS pins. */
const BARANGAY_CENTERS: Record<string, { latitude: number; longitude: number }> = {
  Badas: { latitude: 6.9356, longitude: 126.1826 },
  Bobon: { latitude: 6.8667, longitude: 126.3251 },
  Buso: { latitude: 7.0078, longitude: 126.235 },
  Cabuaya: { latitude: 6.5185, longitude: 126.2153 },
  "Central (City Proper)": { latitude: 6.9577, longitude: 126.2071 },
  Culian: { latitude: 6.9713, longitude: 126.171 },
  Dahican: { latitude: 6.9363, longitude: 126.2742 },
  Danao: { latitude: 6.9204, longitude: 126.128 },
  Dawan: { latitude: 6.9148, longitude: 126.1569 },
  "Don Enrique Lopez": { latitude: 6.9695, longitude: 126.3047 },
  "Don Martin Marundan": { latitude: 6.9865, longitude: 126.2537 },
  "Don Salvador Lopez, Sr.": { latitude: 7.008, longitude: 126.2853 },
  Langka: { latitude: 6.355, longitude: 126.1988 },
  Lawigan: { latitude: 6.8022, longitude: 126.3311 },
  Libudon: { latitude: 6.9433, longitude: 126.1339 },
  Luban: { latitude: 6.4319, longitude: 126.2206 },
  Macambol: { latitude: 6.8332, longitude: 126.1963 },
  Mamali: { latitude: 6.8779, longitude: 126.1703 },
  Matiao: { latitude: 6.9448, longitude: 126.2326 },
  Mayo: { latitude: 7.0097, longitude: 126.3196 },
  Sainz: { latitude: 6.9602, longitude: 126.2201 },
  Sanghay: { latitude: 6.9744, longitude: 126.1378 },
  Tagabakid: { latitude: 7.0103, longitude: 126.3556 },
  Tagbinonga: { latitude: 7.0341, longitude: 126.2328 },
  Taguibo: { latitude: 7.0334, longitude: 126.2071 },
  Tamisan: { latitude: 6.8448, longitude: 126.2961 },
};

async function main() {
  for (const role of ROLES) {
    await prisma.role.upsert({
      where: { roleName: role.roleName },
      update: { description: role.description },
      create: role,
    });
  }

  for (const name of BARANGAYS) {
    const center = BARANGAY_CENTERS[name];
    await prisma.barangay.upsert({
      where: { name },
      update: center
        ? {
            centerLatitude: center.latitude,
            centerLongitude: center.longitude,
          }
        : {},
      create: {
        name,
        ...(center
          ? {
              centerLatitude: center.latitude,
              centerLongitude: center.longitude,
            }
          : {}),
      },
    });
  }

  const [roles, barangays] = await Promise.all([
    prisma.role.count(),
    prisma.barangay.count(),
  ]);
  console.log(`Seed complete: ${roles} roles, ${barangays} barangays.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
