export interface PFZFactorBreakdownItem {
  sst_celsius?: number;
  sst_score?: number;
  chlorophyll_mg_m3?: number;
  chlorophyll_score?: number;
  current_velocity_ms?: number;
  current_score?: number;
  bathymetry_depth_m?: number;
  bathymetry_score?: number;
  factors_contributing?: string[];
  factors_missing?: string[];
  weights_applied?: Record<string, number>;
}

export interface PFZCandidateItem {
  id: string;
  evidenceType: 'OFFICIAL_INCOIS_ADVISORY' | 'AAZHI_DERIVED_CANDIDATE';
  sectorEn: string;
  sectorTa: string;
  landingCenterEn: string;
  landingCenterTa: string;
  bearingDeg: number;
  distanceKm: number;
  centerLat: number;
  centerLon: number;
  depthM: number;
  suitabilityScore: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
  safetyStatus?: 'SAFE' | 'WARNING' | 'CRITICAL_HAZARD';
  distanceToImblKm?: number;
  featuresEn: string[];
  featuresTa: string[];
  targetSpeciesEn: string[];
  targetSpeciesTa: string[];
  sstRange: [number, number];
  chlorophyllMgM3: number;
  factorBreakdown?: PFZFactorBreakdownItem;
  advisoryTextEn: string;
  advisoryTextTa: string;
  source: string;
  retrievedAt: string;
  validUntil: string;
  limitations?: string;
  catchProbabilityStatement?: string;
}

export interface MarineConditionItem {
  parameterEn: string;
  parameterTa: string;
  value: string;
  unit: string;
  status: 'OPTIMAL' | 'MODERATE' | 'HAZARDOUS' | 'UNAVAILABLE';
  freshness: string;
  source: string;
}

export interface VesselItem {
  id: string;
  vesselIdMasked: string;
  lat: number;
  lon: number;
  speedKnots: number;
  courseDeg: number;
  dwellTimeMins: number;
  classification: 'FISHING_LIKE' | 'TRANSIT' | 'ANCHORED';
  dataSource: string;
  timestamp: string;
}

export interface HazardItem {
  id: string;
  typeEn: string;
  typeTa: string;
  severity: 'ADVISORY' | 'WATCH' | 'WARNING' | 'EMERGENCY';
  locationEn: string;
  locationTa: string;
  descriptionEn: string;
  descriptionTa: string;
  source: string;
  validUntil: string;
}

export interface AgentStepItem {
  step: number;
  agentName: string;
  actionEn: string;
  actionTa: string;
  status: 'COMPLETED' | 'IN_PROGRESS' | 'PENDING';
  toolUsed?: string;
  timestamp: string;
}

export const SAMPLE_PFZ_CANDIDATES: PFZCandidateItem[] = [
  {
    id: 'PFZ-TN-01',
    evidenceType: 'OFFICIAL_INCOIS_ADVISORY',
    sectorEn: 'Mandapam South-East',
    sectorTa: 'மண்டபம் தென்கிழக்கு',
    landingCenterEn: 'Mandapam Fish Landing Centre',
    landingCenterTa: 'மண்டபம் மீன்பிடி தளம்',
    bearingDeg: 145,
    distanceKm: 18.5,
    centerLat: 9.125,
    centerLon: 79.280,
    depthM: 22.0,
    suitabilityScore: 0.88,
    confidence: 'HIGH',
    safetyStatus: 'SAFE',
    distanceToImblKm: 16.4,
    featuresEn: ['Official INCOIS Bulletin', 'Thermal Front', 'Chlorophyll Upwelling'],
    featuresTa: ['அதிகாரப்பூர்வ இன்கோயிஸ் அறிவிப்பு', 'வெப்பநிலை முகப்பு', 'பச்சைய செறிவு நீர் சுழற்சி'],
    targetSpeciesEn: ['Sardines', 'Mackerel', 'Tuna', 'Carangids'],
    targetSpeciesTa: ['மத்தி', 'கானாங்கெளுத்தி', 'சூரை', 'காரை'],
    sstRange: [28.2, 28.9],
    chlorophyllMgM3: 1.45,
    factorBreakdown: {
      sst_celsius: 28.5,
      sst_score: 0.92,
      chlorophyll_mg_m3: 1.45,
      chlorophyll_score: 0.88,
      current_velocity_ms: 0.22,
      current_score: 0.85,
      bathymetry_depth_m: 22.0,
      bathymetry_score: 0.90,
      factors_contributing: ['Official INCOIS Advisory Match', 'Sea Surface Temperature', 'Chlorophyll-a Plume'],
      weights_applied: { sst: 0.35, chlorophyll: 0.35, currents: 0.15, bathymetry: 0.15 }
    },
    advisoryTextEn: 'Official Advisory: Thermal gradient of 0.7°C combined with 1.45 mg/m³ ocean colour bloom indicates pelagic aggregation.',
    advisoryTextTa: 'அதிகாரப்பூர்வ அறிக்கை: 0.7°C வெப்பநிலை மாற்றமும் 1.45 mg/m³ பச்சைய செறிவும் மீன் கூட்டங்கள் உள்ளதைக் காட்டுகிறது.',
    source: 'INCOIS PFZ Advisory Bulletin',
    retrievedAt: '2026-10-18T06:00:00Z',
    validUntil: '2026-10-19T18:00:00Z',
    limitations: 'Official advisory issued by INCOIS based on thermal and optical satellite passes. Biomass presence may vary with diurnal fish movements.',
    catchProbabilityStatement: 'UNAVAILABLE: Calibrated catch probability models require independent dockside catch-per-unit-effort (CPUE) survey linkage.'
  },
  {
    id: 'PFZ-TN-02',
    evidenceType: 'AAZHI_DERIVED_CANDIDATE',
    sectorEn: 'Thoothukudi Offshore',
    sectorTa: 'தூத்துக்குடி ஆழ்கடல்',
    landingCenterEn: 'Thoothukudi New Fishing Harbour',
    landingCenterTa: 'தூத்துக்குடி புதிய மீன்பிடி துறைமுகம்',
    bearingDeg: 110,
    distanceKm: 28.0,
    centerLat: 8.710,
    centerLon: 78.420,
    depthM: 45.0,
    suitabilityScore: 0.82,
    confidence: 'HIGH',
    safetyStatus: 'SAFE',
    distanceToImblKm: 38.1,
    featuresEn: ['AAZHI Derived Candidate', 'Shelf-Edge Upwelling', 'Cyclonic Eddy Periphery'],
    featuresTa: ['ஆழி மாதிரிப் பகுதி', 'கண்டத்திட்டு ஏற்றம்', 'கடல் சுழல் வெளிவட்டம்'],
    targetSpeciesEn: ['Seer Fish', 'Ribbon Fish', 'Yellowfin Tuna'],
    targetSpeciesTa: ['வஞ்சிரம்', 'வாளை', 'மஞ்சள் துடுப்பு சூரை'],
    sstRange: [27.8, 28.4],
    chlorophyllMgM3: 2.10,
    factorBreakdown: {
      sst_celsius: 28.2,
      sst_score: 0.95,
      chlorophyll_mg_m3: 1.85,
      chlorophyll_score: 0.95,
      current_velocity_ms: 0.25,
      current_score: 0.90,
      bathymetry_depth_m: 38.0,
      bathymetry_score: 0.95,
      factors_contributing: ['Sea Surface Temperature Front', 'Chlorophyll-a Plume', 'Ocean Currents Drift', 'Continental Shelf Bathymetry'],
      weights_applied: { sst: 0.35, chlorophyll: 0.35, currents: 0.15, bathymetry: 0.15 }
    },
    advisoryTextEn: 'AAZHI Derived Candidate: Cyclonic eddy periphery showing nutrient enrichment along the 45m depth contour.',
    advisoryTextTa: 'ஆழி மாதிரிப் பகுதி: 45 மீ ஆழக் கோட்டில் ஊட்டச்சத்து செறிந்த சுழல் பகுதி பதிவாகியுள்ளது.',
    source: 'AAZHI Multi-Criteria Oceanographic Engine (Copernicus + MOSDAC Baseline)',
    retrievedAt: '2026-10-18T06:00:00Z',
    validUntil: '2026-10-19T18:00:00Z',
    limitations: 'Score denotes multi-criteria environmental suitability index, NOT guaranteed catch volume or biomass presence.',
    catchProbabilityStatement: 'UNAVAILABLE: Calibrated catch probability models require independent dockside catch-per-unit-effort (CPUE) survey linkage.'
  },
  {
    id: 'PFZ-TN-03',
    evidenceType: 'AAZHI_DERIVED_CANDIDATE',
    sectorEn: 'Nagapattinam Shelf',
    sectorTa: 'நாகப்பட்டினம் கண்டத்திட்டு',
    landingCenterEn: 'Nagapattinam Port Jetty',
    landingCenterTa: 'நாகப்பட்டினம் துறைமுக தளம்',
    bearingDeg: 85,
    distanceKm: 22.0,
    centerLat: 10.760,
    centerLon: 80.050,
    depthM: 35.0,
    suitabilityScore: 0.74,
    confidence: 'MEDIUM',
    safetyStatus: 'SAFE',
    distanceToImblKm: 26.5,
    featuresEn: ['AAZHI Derived Candidate', 'Chlorophyll Front Plume'],
    featuresTa: ['ஆழி மாதிரிப் பகுதி', 'பச்சைய செறிவு முகப்பு'],
    targetSpeciesEn: ['Pomfret', 'Hilsa', 'Snapper'],
    targetSpeciesTa: ['வவ்வால்', 'இலிஷா', 'சங்கரா'],
    sstRange: [28.5, 29.1],
    chlorophyllMgM3: 1.80,
    factorBreakdown: {
      sst_celsius: 28.7,
      sst_score: 0.80,
      chlorophyll_mg_m3: 1.60,
      chlorophyll_score: 0.82,
      current_velocity_ms: 0.18,
      current_score: 0.70,
      bathymetry_depth_m: 35.0,
      bathymetry_score: 0.80,
      factors_contributing: ['Chlorophyll Front Plume', 'Sea Surface Temperature'],
      weights_applied: { sst: 0.40, chlorophyll: 0.40, currents: 0.10, bathymetry: 0.10 }
    },
    advisoryTextEn: 'Riverine nutrient plume meeting coastal current off Nagapattinam shelf.',
    advisoryTextTa: 'நாகப்பட்டினம் கடல் பகுதியில் ஆற்றுநீர் ஊட்டச்சத்து கலக்கும் பகுதி.',
    source: 'AAZHI Multi-Criteria Oceanographic Engine (Copernicus + MOSDAC Baseline)',
    retrievedAt: '2026-10-18T06:00:00Z',
    validUntil: '2026-10-19T18:00:00Z',
    limitations: 'Score denotes multi-criteria environmental suitability index, NOT guaranteed catch volume or biomass presence.',
    catchProbabilityStatement: 'UNAVAILABLE: Calibrated catch probability models require independent dockside catch-per-unit-effort (CPUE) survey linkage.'
  }
];

export const SAMPLE_MARINE_CONDITIONS: MarineConditionItem[] = [
  { parameterEn: 'Sea Surface Temp', parameterTa: 'கடல் மேற்பரப்பு வெப்பநிலை', value: '28.4', unit: '°C', status: 'OPTIMAL', freshness: '2h ago', source: 'ISRO Oceansat-3 / NOAA' },
  { parameterEn: 'Chlorophyll-a', parameterTa: 'பச்சைய செறிவு', value: '1.45', unit: 'mg/m³', status: 'OPTIMAL', freshness: '4h ago', source: 'ISRO VEDAS Ocean Colour' },
  { parameterEn: 'Significant Wave Height', parameterTa: 'அலை உயரம்', value: '1.2', unit: 'm', status: 'OPTIMAL', freshness: '30m ago', source: 'INCOIS Wave Model' },
  { parameterEn: 'Surface Wind Speed', parameterTa: 'காற்றின் வேகம்', value: '14.2', unit: 'kts (ESE)', status: 'MODERATE', freshness: '30m ago', source: 'IMD Coastal Marine' },
  { parameterEn: 'Ocean Surface Current', parameterTa: 'கடல் நீரோட்டம்', value: '0.38', unit: 'm/s (NNE)', status: 'OPTIMAL', freshness: '1h ago', source: 'INCOIS Ocean Forecast' },
  { parameterEn: 'Cloud Cover Obstruction', parameterTa: 'மேகமூட்ட அடைப்பு', value: '8.5', unit: '%', status: 'OPTIMAL', freshness: '2h ago', source: 'INSAT-3DR Satellite' },
  { parameterEn: 'Thermocline Depth', parameterTa: 'வெப்பமண்டல ஆழ எல்லை', value: 'Unavailable', unit: '', status: 'UNAVAILABLE', freshness: 'Stale / Missing', source: 'ARGO Float (Out of range)' }
];

export const SAMPLE_VESSELS: VesselItem[] = [
  { id: 'V-01', vesselIdMasked: 'IND-TN-07-****', lat: 9.15, lon: 79.22, speedKnots: 2.8, courseDeg: 140, dwellTimeMins: 145, classification: 'FISHING_LIKE', dataSource: 'AIS Class B', timestamp: '2026-10-18T10:30:00Z' },
  { id: 'V-02', vesselIdMasked: 'IND-TN-12-****', lat: 9.11, lon: 79.29, speedKnots: 3.1, courseDeg: 210, dwellTimeMins: 110, classification: 'FISHING_LIKE', dataSource: 'AIS Class B', timestamp: '2026-10-18T10:32:00Z' },
  { id: 'V-03', vesselIdMasked: 'IND-TN-04-****', lat: 9.28, lon: 79.35, speedKnots: 9.4, courseDeg: 80, dwellTimeMins: 15, classification: 'TRANSIT', dataSource: 'AIS Class A', timestamp: '2026-10-18T10:28:00Z' },
  { id: 'V-04', vesselIdMasked: 'IND-TN-09-****', lat: 8.74, lon: 78.43, speedKnots: 0.2, courseDeg: 0, dwellTimeMins: 380, classification: 'ANCHORED', dataSource: 'Participating GPS', timestamp: '2026-10-18T10:35:00Z' }
];

export const SAMPLE_HAZARDS: HazardItem[] = [
  {
    id: 'HAZ-01',
    typeEn: 'High Swell Wave Alert',
    typeTa: 'உயர் அலை எச்சரிக்கை',
    severity: 'WATCH',
    locationEn: 'Gulf of Mannar & Comorin Area',
    locationTa: 'மன்னார் வளைகுடா & குமரிக்கடல் பகுதி',
    descriptionEn: 'Swell waves of 1.8m to 2.2m expected during high tide. Small fishing craft advised caution near reef channels.',
    descriptionTa: '1.8 முதல் 2.2 மீட்டர் உயர அலைகள் எழக்கூடும். பவளப்பாறை வழிகளில் நாட்டுப்படகுகள் எச்சரிக்கையுடன் செல்லவும்.',
    source: 'INCOIS High Wave Bulletin',
    validUntil: '2026-10-19T12:00:00Z'
  },
  {
    id: 'HAZ-02',
    typeEn: 'IMBL Proximity Buffer Advisory',
    typeTa: 'சர்வதேச எல்லை பாதுகாப்பு எச்சரிக்கை',
    severity: 'ADVISORY',
    locationEn: 'Palk Bay — Arichal Munai to Katchatheevu Sector',
    locationTa: 'பாக் ஜலசந்தி — அரிச்சல் முனை முதல் கச்சத்தீவு வரை',
    descriptionEn: 'Strict adherence to 5km buffer west of the 1974/1976 IMBL line. Sri Lankan Navy coastal patrols active.',
    descriptionTa: '1974/1976 எல்லைக் கோட்டிற்கு மேற்கே 5 கி.மீ இடைவெளியை கடைபிடிக்கவும். இலங்கை கடற்படை ரோந்து இயக்கம்.',
    source: 'Authoritative Treaty Coordinates (UNCLOS)',
    validUntil: 'PERMANENT'
  }
];

export const SAMPLE_AGENT_EXECUTION: AgentStepItem[] = [
  { step: 1, agentName: 'Orchestrator Agent', actionEn: 'Analyzed user query for Mandapam South PFZ and initialized 14-agent execution graph', actionTa: 'பயனர் கோரிக்கையை ஆய்வு செய்து 14 முகவர்கள் இயக்கத்தை தொடங்கியது', status: 'COMPLETED', timestamp: '10:45:01' },
  { step: 2, agentName: 'Marine Data Discovery Agent', actionEn: 'Fetched latest Oceansat-3 SST grid and INCOIS advisory bulletins for sector', actionTa: 'சமீபத்திய ஓசன்சாட்-3 மற்றும் இன்கோயிஸ் அறிவிப்புகளை மீட்டெடுத்தது', status: 'COMPLETED', toolUsed: 'fetch_incois_advisories', timestamp: '10:45:03' },
  { step: 3, agentName: 'Geospatial & Geofence Agent', actionEn: 'Calculated geodesic clearance to India-Sri Lanka IMBL (14.2 km west - Safe)', actionTa: 'இந்திய-இலங்கை எல்லை தூரத்தை துல்லியமாக கணக்கிட்டது (14.2 கி.மீ மேற்கு - பாதுகாப்பானது)', status: 'COMPLETED', toolUsed: 'calculate_distance_to_imbl', timestamp: '10:45:04' },
  { step: 4, agentName: 'Evidence Verification Agent', actionEn: 'Validated 0.7°C SST front and 1.45 mg/m³ chlorophyll bloom; verified no cloud mask', actionTa: 'வெப்பநிலை முகப்பு மற்றும் பச்சைய செறிவை உறுதி செய்தது; மேகமூட்டம் இல்லை', status: 'COMPLETED', toolUsed: 'verify_evidence_bundle', timestamp: '10:45:06' },
  { step: 5, agentName: 'Explanation Agent', actionEn: 'Generated bilingual explainable advisory card with 0.88 suitability score and safety notice', actionTa: '0.88 பொருத்தப்பாடு மதிப்பீட்டுடன் இருமொழி விளக்கத்தை உருவாக்கியது', status: 'COMPLETED', timestamp: '10:45:07' }
];

export const IMBL_COORDINATES: [number, number][] = [
  [10.0833, 79.8667],
  [10.0500, 79.9167],
  [9.6833, 80.0500],
  [9.4833, 79.8833],
  [9.3667, 79.5333],
  [9.2167, 79.4667],
  [9.1000, 79.5167],
  [9.0000, 79.3667],
  [8.8667, 79.1333],
  [8.6500, 78.9167],
  [8.4333, 78.7500],
  [8.0000, 78.6167],
  [7.5833, 78.4333]
];
