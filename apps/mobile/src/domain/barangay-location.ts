import type { Barangay } from "./auth";

/**
 * Approximate Mati City barangay centers (mirrors `prisma/seed.ts`), used to
 * infer a report's barangay from its GPS pin without any network call.
 */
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

function distanceKm(
  from: { latitude: number; longitude: number },
  to: { latitude: number; longitude: number },
): number {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(to.latitude - from.latitude);
  const dLon = toRadians(to.longitude - from.longitude);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
}

/** Published center for a barangay, used when the user picks one manually. */
export function barangayCenter(name: string): { latitude: number; longitude: number } | null {
  const center = BARANGAY_CENTERS[name];
  return center ? { ...center } : null;
}

/** Picks the barangay whose published center is closest to the GPS pin. */
export function inferBarangay(
  latitude: number,
  longitude: number,
  barangays: Barangay[],
): Barangay | null {
  let nearest: Barangay | null = null;
  let nearestDistance = Number.POSITIVE_INFINITY;

  for (const barangay of barangays) {
    const center = BARANGAY_CENTERS[barangay.name];
    if (!center) continue;
    const distance = distanceKm({ latitude, longitude }, center);
    if (distance < nearestDistance) {
      nearest = barangay;
      nearestDistance = distance;
    }
  }

  return nearest;
}
