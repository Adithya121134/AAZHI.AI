import { IMBL_COORDINATES } from '../fixtures/marine-fixtures';

export interface ImblProximityResult {
  distanceKm: number;
  status: 'SAFE' | 'WARNING' | 'DANGER';
  statusColor: string;
  statusLabelEn: string;
  statusLabelTa: string;
  closestTurningPointIndex: number;
  nearestPointName: string;
  legalDisclaimer: string;
}

const EARTH_RADIUS_KM = 6371.0;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Computes great-circle distance between two geographical points via Haversine formula.
 */
export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

/**
 * Computes minimum geodesic distance from point P to line segment AB.
 * Interpolates segment into fine sub-segments to preserve curvature fidelity.
 */
export function distanceToSegmentKm(
  pLat: number,
  pLon: number,
  aLat: number,
  aLon: number,
  bLat: number,
  bLon: number,
  steps = 10
): number {
  let minDistance = Math.min(
    haversineDistanceKm(pLat, pLon, aLat, aLon),
    haversineDistanceKm(pLat, pLon, bLat, bLon)
  );

  for (let i = 1; i < steps; i++) {
    const fraction = i / steps;
    const interpLat = aLat + (bLat - aLat) * fraction;
    const interpLon = aLon + (bLon - aLon) * fraction;
    const d = haversineDistanceKm(pLat, pLon, interpLat, interpLon);
    if (d < minDistance) {
      minDistance = d;
    }
  }

  return minDistance;
}

/**
 * Evaluates geodesic clearance and proximity safety level to the India-Sri Lanka IMBL boundary.
 */
export function calculateImblProximity(lat: number, lon: number): ImblProximityResult {
  let minDistance = Infinity;
  let closestIndex = 0;

  for (let i = 0; i < IMBL_COORDINATES.length - 1; i++) {
    const [aLat, aLon] = IMBL_COORDINATES[i];
    const [bLat, bLon] = IMBL_COORDINATES[i + 1];

    const segDist = distanceToSegmentKm(lat, lon, aLat, aLon, bLat, bLon);
    if (segDist < minDistance) {
      minDistance = segDist;
      closestIndex = i;
    }
  }

  const roundedDistance = Math.round(minDistance * 10) / 10;

  let status: 'SAFE' | 'WARNING' | 'DANGER' = 'SAFE';
  let statusColor = '#2ed573';
  let statusLabelEn = 'CLEAR OF BOUNDARY';
  let statusLabelTa = 'பாதுகாப்பான தொலைவில் உள்ளது';

  if (roundedDistance < 2.0) {
    status = 'DANGER';
    statusColor = '#ff4757';
    statusLabelEn = 'CRITICAL DANGER ZONE (< 2 km)';
    statusLabelTa = 'ஆபத்தான எல்லை பகுதி (< 2 கி.மீ)';
  } else if (roundedDistance <= 5.0) {
    status = 'WARNING';
    statusColor = '#ffa502';
    statusLabelEn = 'APPROACHING WARNING BUFFER (< 5 km)';
    statusLabelTa = 'எல்லை எச்சரிக்கை பகுதி (< 5 கி.மீ)';
  }

  return {
    distanceKm: roundedDistance,
    status,
    statusColor,
    statusLabelEn,
    statusLabelTa,
    closestTurningPointIndex: closestIndex,
    nearestPointName: `IMBL Pt ${closestIndex + 1} (${IMBL_COORDINATES[closestIndex][0].toFixed(2)}°N, ${IMBL_COORDINATES[closestIndex][1].toFixed(2)}°E)`,
    legalDisclaimer:
      '1974 & 1976 India-Sri Lanka Bilateral Maritime Boundary Agreements. Decision-support reference only; official navigation requires authorized hydrographic charts.',
  };
}
