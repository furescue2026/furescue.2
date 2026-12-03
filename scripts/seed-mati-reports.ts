import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";

/**
 * Seeds 20 realistic resident reports spread across Mati City barangays.
 * Every coordinate has been checked against the OSM Mati City boundary, so
 * all pins sit on land (no Pujada Bay / Davao Gulf water points).
 *
 * Idempotent: a report is skipped when the same reporter already has a report
 * with the same description.
 *
 * Run with: npm run db:seed-mati-reports
 */

type ReportStatus =
  | "submitted"
  | "verified"
  | "assigned"
  | "in_progress"
  | "rescued"
  | "unable_to_locate"
  | "rejected"
  | "closed";

const RESIDENT_PASSWORD = "Resident123!";

const RESIDENTS = [
  {
    firstName: "Angela Mae",
    middleName: "D.",
    lastName: "Dela Cruz",
    email: "angel.delacruz@furescue.demo",
    phoneNumber: "+639187654321",
    addressLine: "Purok 3, Brgy. Dahican, Mati City",
    barangayName: "Dahican",
  },
  {
    firstName: "Ronel",
    middleName: "B.",
    lastName: "Magbanua",
    email: "ronel.magbanua@furescue.demo",
    phoneNumber: "+639187654322",
    addressLine: "Purok 1, Brgy. Badas, Mati City",
    barangayName: "Badas",
  },
  {
    firstName: "Jessa",
    middleName: "M.",
    lastName: "Villanueva",
    email: "jessa.villanueva@furescue.demo",
    phoneNumber: "+639187654323",
    addressLine: "Purok 2, Brgy. Central, Mati City",
    barangayName: "Central (City Proper)",
  },
  {
    firstName: "Mark Anthony",
    middleName: "L.",
    lastName: "Dapitan",
    email: "mark.dapitan@furescue.demo",
    phoneNumber: "+639187654324",
    addressLine: "Purok 5, Brgy. Matiao, Mati City",
    barangayName: "Matiao",
  },
  {
    firstName: "Liza Marie",
    middleName: "C.",
    lastName: "Sambrano",
    email: "liza.sambrano@furescue.demo",
    phoneNumber: "+639187654325",
    addressLine: "Purok 4, Brgy. Sainz, Mati City",
    barangayName: "Sainz",
  },
  {
    firstName: "Kevin",
    middleName: "P.",
    lastName: "Alcantara",
    email: "kevin.alcantara@furescue.demo",
    phoneNumber: "+639187654326",
    addressLine: "Purok 2, Brgy. Don Martin Marundan, Mati City",
    barangayName: "Don Martin Marundan",
  },
  {
    firstName: "Analyn",
    middleName: "R.",
    lastName: "Rosales",
    email: "analyn.rosales@furescue.demo",
    phoneNumber: "+639187654327",
    addressLine: "Purok 1, Brgy. Don Enrique Lopez, Mati City",
    barangayName: "Don Enrique Lopez",
  },
  {
    firstName: "Dindo",
    middleName: "S.",
    lastName: "Cabrera",
    email: "dindo.cabrera@furescue.demo",
    phoneNumber: "+639187654328",
    addressLine: "Purok 3, Brgy. Buso, Mati City",
    barangayName: "Buso",
  },
];

interface ReportSpec {
  reporterEmail: string;
  barangayName: string;
  reportType: "stray" | "injured" | "abandoned";
  species: "dog" | "cat" | "unknown";
  urgencyLevel: "low" | "medium" | "high" | "critical";
  animalCount: number;
  latitude: number;
  longitude: number;
  locationLandmark: string;
  description: string;
  photoUrl: string;
  status: ReportStatus;
  submittedHoursAgo: number;
  rejectionReason?: string;
}

const REPORTS: ReportSpec[] = [
  {
    reporterEmail: "ronel.magbanua@furescue.demo",
    barangayName: "Badas",
    reportType: "injured",
    species: "dog",
    urgencyLevel: "high",
    animalCount: 1,
    latitude: 6.9398,
    longitude: 126.1871,
    locationLandmark:
      "Near the Badas bridge, about 60 m from the barangay hall along the river road",
    description:
      "Brown male aspin with a deep cut on its front left leg. The dog has been limping near the Badas bridge for two days and the wound is already attracting flies. It is gentle and will approach when offered food, but it yelps when the leg is touched.",
    photoUrl:
      "https://images.unsplash.com/photo-1552053831-71594a27632d?w=1200&q=80",
    status: "submitted",
    submittedHoursAgo: 5,
  },
  {
    reporterEmail: "ronel.magbanua@furescue.demo",
    barangayName: "Badas",
    reportType: "stray",
    species: "cat",
    urgencyLevel: "medium",
    animalCount: 4,
    latitude: 6.9342,
    longitude: 126.1815,
    locationLandmark:
      "Under the stilted wooden house beside the Badas elementary school fence",
    description:
      "A mother cat and three kittens are living under our neighbor's stilted house. The mother is very thin and keeps scavenging from our trash. The kittens look about six weeks old. We cannot bring them inside because we already have dogs, but we can keep feeding them until someone can collect them.",
    photoUrl:
      "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=1200&q=80",
    status: "verified",
    submittedHoursAgo: 30,
  },
  {
    reporterEmail: "ronel.magbanua@furescue.demo",
    barangayName: "Badas",
    reportType: "abandoned",
    species: "dog",
    urgencyLevel: "high",
    animalCount: 1,
    latitude: 6.9416,
    longitude: 126.1792,
    locationLandmark:
      "Tied to a mango tree in the vacant lot behind the Badas chapel",
    description:
      "A medium-sized black dog has been tied to a mango tree since the family renting the lot moved out last week. Neighbors take turns giving it rice and water but nobody can take it home. The rope is short and the dog has worn a raw patch around its neck. It barks at strangers but calms down quickly.",
    photoUrl:
      "https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=1200&q=80",
    status: "assigned",
    submittedHoursAgo: 20,
  },
  {
    reporterEmail: "ronel.magbanua@furescue.demo",
    barangayName: "Badas",
    reportType: "injured",
    species: "cat",
    urgencyLevel: "critical",
    animalCount: 1,
    latitude: 6.9309,
    longitude: 126.1898,
    locationLandmark:
      "Beside the waiting shed on the Badas national road, near the purok 4 marker",
    description:
      "A gray tabby cat was hit by a tricycle this morning and is lying beside the waiting shed. It is still breathing but cannot stand on its hind legs and there is blood on its mouth. We covered it with a box to keep it out of the sun while waiting for help.",
    photoUrl:
      "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=1200&q=80",
    status: "in_progress",
    submittedHoursAgo: 2,
  },
  {
    reporterEmail: "jessa.villanueva@furescue.demo",
    barangayName: "Central (City Proper)",
    reportType: "stray",
    species: "dog",
    urgencyLevel: "low",
    animalCount: 1,
    latitude: 6.9589,
    longitude: 126.2093,
    locationLandmark:
      "In front of the Mati City Hall annex, near the flagpole",
    description:
      "A friendly cream-colored aspin has been sleeping in front of the city hall annex for almost a week. It wears no collar, follows people to the canteen, and seems well fed by employees. It is not aggressive and would probably be easy to catch if someone can give it a home.",
    photoUrl:
      "https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=1200&q=80",
    status: "unable_to_locate",
    submittedHoursAgo: 96,
  },
  {
    reporterEmail: "jessa.villanueva@furescue.demo",
    barangayName: "Central (City Proper)",
    reportType: "injured",
    species: "cat",
    urgencyLevel: "medium",
    animalCount: 1,
    latitude: 6.9641,
    longitude: 126.2042,
    locationLandmark:
      "Behind the public market, beside the fish vendor stalls",
    description:
      "Orange cat with a swollen right eye and discharge around the eyelid. It stays behind the fish stalls and is fed scraps by the vendors. The eye has been like this for several days and the cat keeps rubbing it against the wall.",
    photoUrl:
      "https://images.unsplash.com/photo-1495360010541-f48722b34f7d?w=1200&q=80",
    status: "closed",
    submittedHoursAgo: 72,
  },
  {
    reporterEmail: "jessa.villanueva@furescue.demo",
    barangayName: "Central (City Proper)",
    reportType: "abandoned",
    species: "dog",
    urgencyLevel: "high",
    animalCount: 3,
    latitude: 6.9563,
    longitude: 126.2135,
    locationLandmark:
      "At the old bus terminal, inside a cardboard box beside the baggage counter",
    description:
      "Someone left three puppies in a cardboard box at the old bus terminal this morning. They look about two months old and are crying loudly. The terminal staff are keeping them under the counter for now, but they cannot stay there overnight because the terminal closes.",
    photoUrl:
      "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=1200&q=80",
    status: "rescued",
    submittedHoursAgo: 48,
  },
  {
    reporterEmail: "jessa.villanueva@furescue.demo",
    barangayName: "Central (City Proper)",
    reportType: "stray",
    species: "cat",
    urgencyLevel: "low",
    animalCount: 2,
    latitude: 6.9668,
    longitude: 126.2118,
    locationLandmark:
      "At the back of the San Nicolas de Tolentino Cathedral, near the garden",
    description:
      "Two adult cats have been living behind the cathedral garden for months. They are fed by the parish staff and are both ear-tipped already, but the smaller one has a dry patch on its back that looks like a skin problem. Reporting in case they need a checkup.",
    photoUrl:
      "https://images.unsplash.com/photo-1519052537078-e6302a4968d4?w=1200&q=80",
    status: "rejected",
    submittedHoursAgo: 120,
    rejectionReason: "Duplicate of an existing report for the same colony",
  },
  {
    reporterEmail: "liza.sambrano@furescue.demo",
    barangayName: "Sainz",
    reportType: "injured",
    species: "dog",
    urgencyLevel: "critical",
    animalCount: 1,
    latitude: 6.9559,
    longitude: 126.2237,
    locationLandmark:
      "Along the national highway in Sainz, near the purok 2 speed bump",
    description:
      "A white-and-brown dog was hit by a motorcycle along the highway and is dragging itself toward the shoulder. It is conscious but panting heavily and there is a lot of blood on its back leg. Traffic is busy here, so please come with a stretcher or a blanket.",
    photoUrl:
      "https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=1200&q=80",
    status: "in_progress",
    submittedHoursAgo: 1,
  },
  {
    reporterEmail: "liza.sambrano@furescue.demo",
    barangayName: "Sainz",
    reportType: "stray",
    species: "dog",
    urgencyLevel: "medium",
    animalCount: 5,
    latitude: 6.9631,
    longitude: 126.2186,
    locationLandmark:
      "Near the Sainz elementary school gate, along the dirt road after dismissal time",
    description:
      "A pack of five dogs hangs around the school gate every afternoon when classes end. They are not aggressive but they scare the younger children, and one of them looks like it has mange around the ears. Local parents would like them checked and, if possible, relocated.",
    photoUrl:
      "https://images.unsplash.com/photo-1477884213360-7e9d7dcc1e48?w=1200&q=80",
    status: "verified",
    submittedHoursAgo: 40,
  },
  {
    reporterEmail: "mark.dapitan@furescue.demo",
    barangayName: "Matiao",
    reportType: "abandoned",
    species: "dog",
    urgencyLevel: "high",
    animalCount: 1,
    latitude: 6.9428,
    longitude: 126.2318,
    locationLandmark:
      "Inside the fenced vacant lot across from the Matiao barangay hall",
    description:
      "A senior brown dog was left inside a vacant lot after the caretaker stopped coming. It has been barking at the gate for three days and a neighbor has been tossing bread over the fence. The dog looks weak and has trouble standing up, so I am worried it may be sick.",
    photoUrl:
      "https://images.unsplash.com/photo-1518717758536-85ae29035b6d?w=1200&q=80",
    status: "assigned",
    submittedHoursAgo: 16,
  },
  {
    reporterEmail: "mark.dapitan@furescue.demo",
    barangayName: "Matiao",
    reportType: "injured",
    species: "cat",
    urgencyLevel: "medium",
    animalCount: 1,
    latitude: 6.9489,
    longitude: 126.2357,
    locationLandmark:
      "Under the tricycle parked beside the Matiao health center",
    description:
      "Black-and-white cat with a raw wound on its tail. It has been hiding under the parked tricycles near the health center and comes out at night to eat. The tail looks like it was caught in something and part of the skin is missing.",
    photoUrl:
      "https://images.unsplash.com/photo-1533743983669-94fa5c4338ec?w=1200&q=80",
    status: "submitted",
    submittedHoursAgo: 9,
  },
  {
    reporterEmail: "mark.dapitan@furescue.demo",
    barangayName: "Matiao",
    reportType: "stray",
    species: "dog",
    urgencyLevel: "low",
    animalCount: 1,
    latitude: 6.9396,
    longitude: 126.2289,
    locationLandmark:
      "Near the Matiao basketball court, beside the sari-sari store with the blue awning",
    description:
      "A skinny young aspin has been hanging around the basketball court for about two weeks. It is shy but not aggressive, and it sleeps under the bleachers at night. Some players give it leftover food, but nobody has claimed it.",
    photoUrl:
      "https://images.unsplash.com/photo-1561037404-61cd46aa615b?w=1200&q=80",
    status: "verified",
    submittedHoursAgo: 60,
  },
  {
    reporterEmail: "angel.delacruz@furescue.demo",
    barangayName: "Dahican",
    reportType: "injured",
    species: "dog",
    urgencyLevel: "high",
    animalCount: 1,
    latitude: 6.9439,
    longitude: 126.2621,
    locationLandmark:
      "Along the Dahican beach path, near the third surf shack from the entrance",
    description:
      "A tan beach dog has a fishing hook caught in the corner of its mouth. The line is still attached and tangles on the sand when it walks. It is friendly with the surfers but keeps pawing at its mouth and has not eaten since yesterday.",
    photoUrl:
      "https://images.unsplash.com/photo-1558788353-f76d92427f16?w=1200&q=80",
    status: "assigned",
    submittedHoursAgo: 12,
  },
  {
    reporterEmail: "angel.delacruz@furescue.demo",
    barangayName: "Dahican",
    reportType: "stray",
    species: "dog",
    urgencyLevel: "medium",
    animalCount: 2,
    latitude: 6.949,
    longitude: 126.2578,
    locationLandmark:
      "Near the Dahican barangay hall, behind the row of beach cottages",
    description:
      "Two medium dogs have been following tourists along the beach and begging for food. They look healthy but one has a limp. They sleep behind the beach cottages and have no collars. Residents say they appeared after the last habagat.",
    photoUrl:
      "https://images.unsplash.com/photo-1517849845537-4d257902454a?w=1200&q=80",
    status: "closed",
    submittedHoursAgo: 200,
  },
  {
    reporterEmail: "angel.delacruz@furescue.demo",
    barangayName: "Dahican",
    reportType: "abandoned",
    species: "cat",
    urgencyLevel: "medium",
    animalCount: 1,
    latitude: 6.9382,
    longitude: 126.2657,
    locationLandmark:
      "At the back of a closed beach resort, near the coconut grove",
    description:
      "A small white kitten has been crying at the back of the closed resort for two days. The caretaker said the previous guests left it behind. It is weak and very hungry, and it keeps trying to enter the empty kitchen.",
    photoUrl:
      "https://images.unsplash.com/photo-1574158622682-e40e69881006?w=1200&q=80",
    status: "rescued",
    submittedHoursAgo: 26,
  },
  {
    reporterEmail: "kevin.alcantara@furescue.demo",
    barangayName: "Don Martin Marundan",
    reportType: "injured",
    species: "dog",
    urgencyLevel: "high",
    animalCount: 1,
    latitude: 6.9835,
    longitude: 126.2528,
    locationLandmark:
      "Beside the farm shed along the road to Don Martin Marundan proper",
    description:
      "A brown dog with a piece of rope embedded around its neck was seen near the farm shed. The wound is raw and the dog keeps scratching at it. It belongs to a farm worker who has been away for weeks, and the neighbors cannot catch it.",
    photoUrl:
      "https://images.unsplash.com/photo-1537151625747-768eb6cf92b2?w=1200&q=80",
    status: "in_progress",
    submittedHoursAgo: 6,
  },
  {
    reporterEmail: "kevin.alcantara@furescue.demo",
    barangayName: "Don Martin Marundan",
    reportType: "stray",
    species: "dog",
    urgencyLevel: "low",
    animalCount: 1,
    latitude: 6.9782,
    longitude: 126.2589,
    locationLandmark:
      "Along the dirt road before the Don Martin Marundan chapel",
    description:
      "A calm black dog walks with children going to school every morning and waits for them in the afternoon. It has no collar and sleeps under a bamboo shed. The family nearby gives it water but cannot adopt it because they already have two dogs.",
    photoUrl:
      "https://images.unsplash.com/photo-1477884213360-7e9d7dcc1e48?w=1200&q=80",
    status: "verified",
    submittedHoursAgo: 80,
  },
  {
    reporterEmail: "analyn.rosales@furescue.demo",
    barangayName: "Don Enrique Lopez",
    reportType: "injured",
    species: "cat",
    urgencyLevel: "high",
    animalCount: 1,
    latitude: 6.9584,
    longitude: 126.3052,
    locationLandmark:
      "Near the Don Enrique Lopez elementary school, under the covered walkway",
    description:
      "A gray cat with a badly injured front paw has been hiding under the school walkway since Monday. The paw is swollen and it cannot put weight on it. The teachers are keeping the children away, but the cat needs medical attention soon.",
    photoUrl:
      "https://images.unsplash.com/photo-1592194996308-7b43878e84a6?w=1200&q=80",
    status: "submitted",
    submittedHoursAgo: 4,
  },
  {
    reporterEmail: "dindo.cabrera@furescue.demo",
    barangayName: "Buso",
    reportType: "stray",
    species: "dog",
    urgencyLevel: "medium",
    animalCount: 1,
    latitude: 7.0072,
    longitude: 126.2341,
    locationLandmark:
      "Near the Buso waiting shed, along the road to the barangay health station",
    description:
      "A young brown puppy has been sitting under the Buso waiting shed since yesterday. It looks confused and keeps trying to follow passengers onto tricycles. It has no collar and is very thin. We gave it water and a little rice, but it needs a proper home or shelter.",
    photoUrl:
      "https://images.unsplash.com/photo-1591160690555-5debfba289f0?w=1200&q=80",
    status: "submitted",
    submittedHoursAgo: 7,
  },
  // Five fresh submissions tightly clustered around the city proper so the
  // density heatmap has one clearly packed hotspot to show.
  {
    reporterEmail: "jessa.villanueva@furescue.demo",
    barangayName: "Central (City Proper)",
    reportType: "injured",
    species: "dog",
    urgencyLevel: "high",
    animalCount: 1,
    latitude: 6.9589,
    longitude: 126.2093,
    locationLandmark:
      "On the sidewalk in front of the Mati City Hall annex, beside the flagpole",
    description:
      "A brown aspin is lying on the sidewalk in front of the city hall annex with a swollen front paw. It has been there since early morning and cannot put weight on the leg. It lets people come close and drinks water from a bowl the guards placed beside it.",
    photoUrl:
      "https://images.unsplash.com/photo-1552053831-71594a27632d?w=1200&q=80",
    status: "submitted",
    submittedHoursAgo: 1,
  },
  {
    reporterEmail: "jessa.villanueva@furescue.demo",
    barangayName: "Central (City Proper)",
    reportType: "stray",
    species: "cat",
    urgencyLevel: "medium",
    animalCount: 3,
    latitude: 6.9592,
    longitude: 126.2087,
    locationLandmark:
      "Behind the public market, between the fish stalls and the loading bay",
    description:
      "Three young cats are living between the fish stalls and the loading bay behind the public market. They are thin and one has a bald patch on its side. The vendors feed them scraps but nobody can take them home, and the market closes early on Sundays.",
    photoUrl:
      "https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=1200&q=80",
    status: "submitted",
    submittedHoursAgo: 2,
  },
  {
    reporterEmail: "mark.dapitan@furescue.demo",
    barangayName: "Matiao",
    reportType: "abandoned",
    species: "dog",
    urgencyLevel: "high",
    animalCount: 2,
    latitude: 6.9585,
    longitude: 126.2099,
    locationLandmark:
      "At the old bus terminal, inside a box beside the baggage counter",
    description:
      "Two puppies were left in a box beside the baggage counter at the old bus terminal this afternoon. They look about two months old and cry whenever someone walks past. The terminal staff can only watch them until closing time.",
    photoUrl:
      "https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=1200&q=80",
    status: "submitted",
    submittedHoursAgo: 3,
  },
  {
    reporterEmail: "angel.delacruz@furescue.demo",
    barangayName: "Dahican",
    reportType: "injured",
    species: "cat",
    urgencyLevel: "critical",
    animalCount: 1,
    latitude: 6.9588,
    longitude: 126.2084,
    locationLandmark:
      "Near the San Nicolas de Tolentino Cathedral garden, by the side gate",
    description:
      "A gray tabby cat near the cathedral garden has a deep wound on its hind leg and is dragging it when it walks. It hides under the benches and only comes out when the parish staff leave food. The wound looks infected and needs a vet soon.",
    photoUrl:
      "https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=1200&q=80",
    status: "submitted",
    submittedHoursAgo: 4,
  },
  {
    reporterEmail: "ronel.magbanua@furescue.demo",
    barangayName: "Badas",
    reportType: "stray",
    species: "dog",
    urgencyLevel: "low",
    animalCount: 2,
    latitude: 6.9591,
    longitude: 126.2096,
    locationLandmark:
      "Along the city plaza, under the acacia trees near the stage",
    description:
      "Two calm dogs sleep under the acacia trees at the city plaza every afternoon and follow joggers around the stage. They wear no collars and look healthy, but they cross the road when the plaza gets busy. Reporting so the city can check on them.",
    photoUrl:
      "https://images.unsplash.com/photo-1517849845537-4d257902454a?w=1200&q=80",
    status: "submitted",
    submittedHoursAgo: 5,
  },
];

const STATUS_CHAIN: Record<ReportStatus, ReportStatus[]> = {
  submitted: ["submitted"],
  verified: ["submitted", "verified"],
  assigned: ["submitted", "verified", "assigned"],
  in_progress: ["submitted", "verified", "assigned", "in_progress"],
  rescued: ["submitted", "verified", "assigned", "in_progress", "rescued"],
  unable_to_locate: ["submitted", "verified", "assigned", "unable_to_locate"],
  rejected: ["submitted", "rejected"],
  closed: [
    "submitted",
    "verified",
    "assigned",
    "in_progress",
    "rescued",
    "closed",
  ],
};

const STATUS_REMARKS: Record<ReportStatus, string> = {
  submitted: "Report submitted",
  verified: "Verified by the City Vet office",
  assigned: "Assigned to a rescue team",
  in_progress: "Rescuer is on site",
  rescued: "Animal rescued and taken in for care",
  unable_to_locate: "Rescuer could not locate the animal on site",
  rejected: "Report rejected",
  closed: "Case closed after follow-up",
};

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!SUPABASE_URL || !SERVICE_KEY) {
  throw new Error(
    "NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required",
  );
}

const REST_HEADERS: Record<string, string> = {
  apikey: SERVICE_KEY,
  Authorization: `Bearer ${SERVICE_KEY}`,
  "Content-Type": "application/json",
};

async function rest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${SUPABASE_URL}/rest/v1${path}`, {
    ...init,
    headers: { ...REST_HEADERS, ...(init.headers as Record<string, string>) },
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`${response.status} ${path}: ${detail}`);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

interface ResidentRecord {
  id: string;
  barangayId: number;
  name: string;
}

async function main() {
  const roles = await rest<Array<{ id: number }>>(
    `/roles?select=id&role_name=eq.community_user&limit=1`,
  );
  const communityRole = roles[0];
  if (!communityRole) throw new Error('Role "community_user" is not seeded');

  const barangayRows = await rest<
    Array<{ id: number; barangay_name: string }>
  >(`/barangays?select=id,barangay_name`);
  const barangayIds = new Map(
    barangayRows.map((row) => [row.barangay_name, row.id]),
  );

  const passwordHash = await hash(RESIDENT_PASSWORD, 12);
  const residents = new Map<string, ResidentRecord>();

  for (const resident of RESIDENTS) {
    const barangayId = barangayIds.get(resident.barangayName);
    if (!barangayId) {
      throw new Error(
        `Barangay "${resident.barangayName}" is not seeded. Run npm run db:seed first.`,
      );
    }

    const existing = await rest<Array<{ id: string }>>(
      `/users?select=id&email=eq.${encodeURIComponent(resident.email)}&limit=1`,
    );

    const payload = {
      role_id: communityRole.id,
      barangay_id: barangayId,
      first_name: resident.firstName,
      middle_name: resident.middleName,
      last_name: resident.lastName,
      email: resident.email,
      phone_number: resident.phoneNumber,
      address_line: resident.addressLine,
      password_hash: passwordHash,
      account_status: "active",
      deleted_at: null,
      updated_at: new Date().toISOString(),
    };

    let userId: string;
    if (existing[0]) {
      const updated = await rest<Array<{ id: string }>>(
        `/users?id=eq.${existing[0].id}`,
        {
          method: "PATCH",
          headers: { Prefer: "return=representation" },
          body: JSON.stringify(payload),
        },
      );
      userId = updated[0].id;
    } else {
      const created = await rest<Array<{ id: string }>>(`/users`, {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({
          id: randomUUID(),
          created_at: new Date().toISOString(),
          ...payload,
        }),
      });
      userId = created[0].id;
    }

    residents.set(resident.email, {
      id: userId,
      barangayId,
      name: `${resident.firstName} ${resident.lastName}`,
    });
  }

  const year = new Date().getFullYear();
  const codeRows = await rest<Array<{ report_code: string }>>(
    `/reports?select=report_code&report_code=like.RPT-${year}-9*`,
  );
  let nextNumber = 90001;
  for (const row of codeRows) {
    const value = Number(row.report_code.split("-")[2]);
    if (Number.isFinite(value) && value >= nextNumber) nextNumber = value + 1;
  }

  let created = 0;
  let skipped = 0;
  const statusCounts: Partial<Record<ReportStatus, number>> = {};

  for (const report of REPORTS) {
    const reporter = residents.get(report.reporterEmail);
    if (!reporter) {
      throw new Error(`Missing resident for ${report.reporterEmail}`);
    }

    const existingReports = await rest<
      Array<{ report_code: string; description: string }>
    >(
      `/reports?select=report_code,description&reporter_user_id=eq.${reporter.id}&deleted_at=is.null`,
    );
    const existing = existingReports.find(
      (row) => row.description === report.description,
    );
    if (existing) {
      skipped += 1;
      console.log(`  skipped ${existing.report_code} - already seeded`);
      continue;
    }

    const reportCode = `RPT-${year}-${String(nextNumber).padStart(5, "0")}`;
    nextNumber += 1;

    const submittedAt = new Date(
      Date.now() - report.submittedHoursAgo * 60 * 60 * 1000,
    );
    const chain = STATUS_CHAIN[report.status];
    const span = Date.now() - submittedAt.getTime();
    const step = chain.length > 1 ? span / (chain.length - 1) : 0;

    const history = chain.map((status, index) => {
      const changedAt =
        index === 0
          ? submittedAt
          : new Date(submittedAt.getTime() + step * index);
      return {
        old_status: index === 0 ? null : chain[index - 1],
        new_status: status,
        changed_by: null,
        remarks:
          status === "rejected" && report.rejectionReason
            ? `Rejected: ${report.rejectionReason}`
            : STATUS_REMARKS[status],
        changed_at: changedAt.toISOString(),
      };
    });

    const verifiedAt = chain.includes("verified")
      ? history[chain.indexOf("verified")]?.changed_at ?? null
      : null;

    const createdRows = await rest<
      Array<{ id: string; report_code: string; status: ReportStatus }>
    >(`/reports`, {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        id: randomUUID(),
        report_code: reportCode,
        reporter_user_id: reporter.id,
        report_type: report.reportType,
        species: report.species,
        description: report.description,
        urgency_level: report.urgencyLevel,
        animal_count: report.animalCount,
        latitude: report.latitude,
        longitude: report.longitude,
        barangay_id: reporter.barangayId,
        location_landmark: report.locationLandmark,
        status: report.status,
        rejection_reason: report.rejectionReason ?? null,
        verified_at: verifiedAt,
        submitted_at: submittedAt.toISOString(),
        synced_at: submittedAt.toISOString(),
        created_at: submittedAt.toISOString(),
        updated_at: new Date().toISOString(),
      }),
    });

    const record = createdRows[0];

    await rest(`/report_media`, {
      method: "POST",
      body: JSON.stringify({
        id: randomUUID(),
        report_id: record.id,
        media_type: "photo",
        file_url: report.photoUrl,
        file_size_kb: 180 + Math.floor(Math.random() * 160),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }),
    });

    await rest(`/report_status_history`, {
      method: "POST",
      body: JSON.stringify(
        history.map((entry) => ({
          id: randomUUID(),
          ...entry,
          report_id: record.id,
          created_at: entry.changed_at,
          updated_at: entry.changed_at,
        })),
      ),
    });

    created += 1;
    statusCounts[report.status] = (statusCounts[report.status] ?? 0) + 1;
    console.log(
      `  created ${record.report_code} - ${report.status} - ${reporter.name} (${report.barangayName})`,
    );
  }

  console.log("");
  console.log(`Mati reports seeded: ${created} created, ${skipped} skipped.`);
  for (const [status, count] of Object.entries(statusCounts)) {
    console.log(`  ${status}: ${count}`);
  }
  console.log(`Resident logins (password: ${RESIDENT_PASSWORD}):`);
  for (const resident of RESIDENTS) {
    console.log(`  ${resident.email}`);
  }
}

main().catch((error) => {
  console.error("FAILED:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});


