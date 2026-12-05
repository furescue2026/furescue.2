import type { Barangay } from "@/domain/auth";

/**
 * Official barangays of Mati City, Davao Oriental (26). Mirrors
 * `prisma/seed.ts` so barangay pickers still work when the API is offline.
 * IDs follow the seed's autoincrement insertion order.
 */
export const MATI_BARANGAYS: Barangay[] = [
  { id: 1, name: "Badas" },
  { id: 2, name: "Bobon" },
  { id: 3, name: "Buso" },
  { id: 4, name: "Cabuaya" },
  { id: 5, name: "Central (City Proper)" },
  { id: 6, name: "Culian" },
  { id: 7, name: "Dahican" },
  { id: 8, name: "Danao" },
  { id: 9, name: "Dawan" },
  { id: 10, name: "Don Enrique Lopez" },
  { id: 11, name: "Don Martin Marundan" },
  { id: 12, name: "Don Salvador Lopez, Sr." },
  { id: 13, name: "Langka" },
  { id: 14, name: "Lawigan" },
  { id: 15, name: "Libudon" },
  { id: 16, name: "Luban" },
  { id: 17, name: "Macambol" },
  { id: 18, name: "Mamali" },
  { id: 19, name: "Matiao" },
  { id: 20, name: "Mayo" },
  { id: 21, name: "Sainz" },
  { id: 22, name: "Sanghay" },
  { id: 23, name: "Tagabakid" },
  { id: 24, name: "Tagbinonga" },
  { id: 25, name: "Taguibo" },
  { id: 26, name: "Tamisan" },
];
