import { Injectable, signal, computed } from '@angular/core';

export type LayerId =
  | 'conditions'
  | 'currents'
  | 'pfz'
  | 'boundary'
  | 'sst'
  | 'chlorophyll'
  | 'vessels'
  | 'hazards'
  | 'bathymetry'
  | 'basemap';

export type LayerCategory = 'ALL' | 'BASEMAP' | 'OCEANOGRAPHY' | 'SAFETY' | 'FLEET' | 'ENVIRONMENT';
export type LayerType = 'BASEMAP_TILES' | 'VECTOR_POINTS' | 'VECTOR_LINES' | 'VECTOR_POLYGONS' | 'WMS_TILES';
export type LayerAvailability =
  | 'AVAILABLE'
  | 'UNAVAILABLE'
  | 'UNAVAILABLE_CREDENTIALS'
  | 'UNAVAILABLE_NETWORK'
  | 'CACHED_ONLY'
  | 'DEGRADED';
export type LayerFreshness = 'LIVE' | 'CACHED' | 'STALE' | 'DEMO' | 'UNAVAILABLE' | 'NO_DATA';
export type TimeWindow = 'LATEST' | '6H' | '24H' | '48H' | '7D';

export interface LayerLegendItem {
  color: string;
  labelKey: string;
  fallbackLabel: string;
}

export interface MarineLayerDefinition {
  id: LayerId;
  nameKey: string;
  fallbackName: string;
  nameEn: string;
  nameTa: string;
  color: string;
  category: LayerCategory;
  provider: string;
  providerId: string;
  providerName: string;
  datasetId: string;
  layerType: LayerType;
  availability: LayerAvailability;
  freshness: LayerFreshness;
  visible: boolean;
  opacity: number;
  units?: string;
  crs: string;
  updateFrequency: string;
  licensing: string;
  legendItems: LayerLegendItem[];
  attribution: string;
  unavailabilityReasonKey?: string;
  fallbackUnavailabilityReason?: string;
  unavailableReasonEn?: string;
  unavailableReasonTa?: string;
  supportedTimeWindows: TimeWindow[];
}

// Convenient alias for components
export type MarineLayer = MarineLayerDefinition;

export interface CategoryOption {
  id: LayerCategory;
  labelEn: string;
  labelTa: string;
}

export interface TimeWindowOption {
  id: TimeWindow;
  labelEn: string;
  labelTa: string;
}

const DEFAULT_LAYERS: MarineLayerDefinition[] = [
  {
    id: 'conditions',
    nameKey: 'layer.conditions',
    fallbackName: 'Marine Conditions (Waves & Swell)',
    nameEn: 'Marine Conditions (Waves & Swell)',
    nameTa: 'கடல் சூழல் (அலைகள் & எழுச்சி)',
    color: '#00f2fe',
    category: 'OCEANOGRAPHY',
    provider: 'Open-Meteo Marine / ECMWF WAM',
    providerId: 'OPEN_METEO_MARINE',
    providerName: 'Open-Meteo Marine / ECMWF WAM',
    datasetId: 'marine_live_point',
    layerType: 'VECTOR_POINTS',
    availability: 'AVAILABLE',
    freshness: 'LIVE',
    visible: true,
    opacity: 1.0,
    units: 'm',
    crs: 'EPSG:4326 (WGS 84)',
    updateFrequency: 'Hourly (ECMWF 0.25° run)',
    licensing: 'CC-BY 4.0 Open Data License',
    legendItems: [
      { color: '#00f2fe', labelKey: 'legend.waves_calm', fallbackLabel: 'Wave Height < 1.0m (Calm)' },
      { color: '#ffa502', labelKey: 'legend.waves_moderate', fallbackLabel: 'Wave Height 1.0-2.0m (Moderate)' },
      { color: '#ff4757', labelKey: 'legend.waves_rough', fallbackLabel: 'Wave Height > 2.0m (Rough)' }
    ],
    attribution: 'ECMWF WAM & Copernicus Marine via Open-Meteo API (CC-BY 4.0)',
    supportedTimeWindows: ['LATEST', '6H', '24H', '48H', '7D']
  },
  {
    id: 'currents',
    nameKey: 'layer.currents',
    fallbackName: 'Ocean Currents & Drift Vectors',
    nameEn: 'Ocean Currents & Drift Vectors',
    nameTa: 'கடல் நீரோட்ட வெக்டர்கள்',
    color: '#00cec9',
    category: 'OCEANOGRAPHY',
    provider: 'Copernicus Marine / Open-Meteo',
    providerId: 'OPEN_METEO_MARINE',
    providerName: 'Open-Meteo Marine / Copernicus Marine',
    datasetId: 'ocean_currents_physics',
    layerType: 'VECTOR_POINTS',
    availability: 'AVAILABLE',
    freshness: 'LIVE',
    visible: true,
    opacity: 1.0,
    units: 'm/s',
    crs: 'EPSG:4326 (WGS 84)',
    updateFrequency: 'Hourly (Copernicus 0.083°)',
    licensing: 'CC-BY 4.0 Open Data License',
    legendItems: [
      { color: '#00f2fe', labelKey: 'legend.current_light', fallbackLabel: 'Current < 0.2 m/s (Light drift)' },
      { color: '#ffa502', labelKey: 'legend.current_moderate', fallbackLabel: 'Current 0.2-0.5 m/s (Moderate)' },
      { color: '#ff4757', labelKey: 'legend.current_strong', fallbackLabel: 'Current > 0.5 m/s (Strong drift)' }
    ],
    attribution: 'Copernicus Marine Physics Model via Open-Meteo API (CC-BY 4.0)',
    supportedTimeWindows: ['LATEST', '6H', '24H', '48H', '7D']
  },
  {
    id: 'pfz',
    nameKey: 'layer.pfz',
    fallbackName: 'Potential Fishing Zones (PFZ)',
    nameEn: 'Potential Fishing Zones (PFZ)',
    nameTa: 'சாத்தியமான மீன்பிடி மண்டலங்கள்',
    color: '#00f2fe',
    category: 'ENVIRONMENT',
    provider: 'INCOIS (Ministry of Earth Sciences)',
    providerId: 'INCOIS_PFZ',
    providerName: 'INCOIS Ocean Information Services',
    datasetId: 'pfz_advisory_bulletin',
    layerType: 'VECTOR_POLYGONS',
    availability: 'CACHED_ONLY',
    freshness: 'CACHED',
    visible: true,
    opacity: 0.85,
    units: 'Suitability [0-1]',
    crs: 'EPSG:4326 (WGS 84)',
    updateFrequency: 'Daily bulletins (06:00 UTC)',
    licensing: 'National Open Government Data License (OGDL)',
    legendItems: [
      { color: '#00f2fe', labelKey: 'legend.pfz_high', fallbackLabel: 'Suitability Score >= 0.80' },
      { color: '#ffa502', labelKey: 'legend.pfz_medium', fallbackLabel: 'Suitability Score 0.60 - 0.79' }
    ],
    attribution: 'INCOIS Ministry of Earth Sciences (Open Government Data License)',
    unavailabilityReasonKey: 'layer.incois_wfs_notice',
    fallbackUnavailabilityReason: 'Vector WFS restricted to ministry network; official cached advisory bulletins displayed.',
    unavailableReasonEn: 'Official daily bulletin cache active. Vector WFS restricted to internal networks.',
    unavailableReasonTa: 'அதிகாரப்பூர்வ தினசரி அறிவிப்பு கேச் இயங்குகிறது. நேரலை WFS கட்டுப்படுத்தப்பட்டுள்ளது.',
    supportedTimeWindows: ['LATEST', '24H', '48H', '7D']
  },
  {
    id: 'boundary',
    nameKey: 'layer.boundary',
    fallbackName: 'India - Sri Lanka IMBL & Buffer',
    nameEn: 'India - Sri Lanka IMBL & 5km Buffer',
    nameTa: 'இந்தியா-இலங்கை சர்வதேச எல்லை & 5 கி.மீ தாங்கல்',
    color: '#ff4757',
    category: 'SAFETY',
    provider: 'Ministry of External Affairs / UNCLOS',
    providerId: 'MEA_INDIA',
    providerName: 'Ministry of External Affairs / UNCLOS',
    datasetId: 'imbl_1974_1976_treaties',
    layerType: 'VECTOR_LINES',
    availability: 'AVAILABLE',
    freshness: 'LIVE',
    visible: true,
    opacity: 1.0,
    units: 'km buffer',
    crs: 'EPSG:4326 (WGS 84)',
    updateFrequency: 'Permanent treaty delimitation',
    licensing: 'Authoritative Bilateral Treaty Delimitation',
    legendItems: [
      { color: '#ff4757', labelKey: 'legend.imbl_treaty', fallbackLabel: '1974 & 1976 IMBL Treaty Line' },
      { color: '#ffa502', labelKey: 'legend.imbl_buffer', fallbackLabel: '5 km Safety Warning Buffer' }
    ],
    attribution: '1974 & 1976 Bilateral Agreements (Indian Naval Hydrographic Office)',
    supportedTimeWindows: ['LATEST']
  },
  {
    id: 'sst',
    nameKey: 'layer.sst',
    fallbackName: 'Sea Surface Temperature Points',
    nameEn: 'Sea Surface Temperature Stations',
    nameTa: 'கடல் மேற்பரப்பு வெப்பநிலை நிலையங்கள்',
    color: '#ff7675',
    category: 'OCEANOGRAPHY',
    provider: 'ISRO MOSDAC / NOAA CRW',
    providerId: 'ISRO_MOSDAC',
    providerName: 'ISRO MOSDAC / NOAA CRW',
    datasetId: 'sst_insitu_thermal_gradient',
    layerType: 'VECTOR_POINTS',
    availability: 'CACHED_ONLY',
    freshness: 'CACHED',
    visible: true,
    opacity: 0.8,
    units: '°C',
    crs: 'EPSG:4326 (WGS 84)',
    updateFrequency: 'Daily 0.05° grid',
    licensing: 'Scientific Open Access',
    legendItems: [
      { color: '#ff7675', labelKey: 'legend.sst_gradient', fallbackLabel: 'SST 27.5°C - 29.5°C (Validated point samples)' }
    ],
    attribution: 'ISRO MOSDAC & NOAA Coral Reef Watch (Validated In-Situ Baseline)',
    unavailabilityReasonKey: 'layer.mosdac_token_notice',
    fallbackUnavailabilityReason: 'Live multi-spectral satellite rasters require SAC User Token; displaying validated thermal observations.',
    unavailableReasonEn: 'Live satellite raster requires ISRO SAC token; displaying validated in-situ station observations.',
    unavailableReasonTa: 'நேரலை செயற்கைக்கோள் படங்களுக்கு இஸ்ரோ அனுமதி தேவை; சரிபார்க்கப்பட்ட வெப்பநிலை காட்டப்படுகிறது.',
    supportedTimeWindows: ['LATEST', '24H', '48H', '7D']
  },
  {
    id: 'chlorophyll',
    nameKey: 'layer.chlorophyll',
    fallbackName: 'Chlorophyll-a Plumes',
    nameEn: 'Chlorophyll-a Bloom Observations',
    nameTa: 'பச்சைய செறிவு அவதானிப்புகள்',
    color: '#55efc4',
    category: 'ENVIRONMENT',
    provider: 'ISRO VEDAS / Oceansat-3 OCM-3',
    providerId: 'ISRO_VEDAS',
    providerName: 'ISRO VEDAS / Oceansat-3 OCM-3',
    datasetId: 'ocm3_chlorophyll_bloom',
    layerType: 'VECTOR_POINTS',
    availability: 'CACHED_ONLY',
    freshness: 'CACHED',
    visible: true,
    opacity: 0.8,
    units: 'mg/m³',
    crs: 'EPSG:4326 (WGS 84)',
    updateFrequency: 'Daily 1 km bloom analysis',
    licensing: 'ISRO VEDAS Research Data',
    legendItems: [
      { color: '#55efc4', labelKey: 'legend.chl_bloom', fallbackLabel: 'Chl-a 1.0 - 2.5 mg/m³ (Upwelling points)' }
    ],
    attribution: 'ISRO VEDAS (Visualisation of Earth observation Data and Archival System)',
    unavailabilityReasonKey: 'layer.vedas_notice',
    fallbackUnavailabilityReason: 'Full Oceansat-3 OCM rasters require SAC User Token; displaying validated upwelling points.',
    unavailableReasonEn: 'Full Oceansat-3 rasters require SAC user token; displaying validated upwelling stations.',
    unavailableReasonTa: 'முழு ஓசன்சாட்-3 படங்களுக்கு டோக்கன் தேவை; உறுதிப்படுத்தப்பட்ட பச்சைய புள்ளிகள் காட்டப்படுகின்றன.',
    supportedTimeWindows: ['LATEST', '24H', '48H', '7D']
  },
  {
    id: 'vessels',
    nameKey: 'layer.vessels',
    fallbackName: 'Vessel Telemetry & Dwell-Time Grid',
    nameEn: 'Vessel Telemetry & Activity Grid',
    nameTa: 'படகு டெலிமெட்ரி & இயக்க வலைப்பின்னல்',
    color: '#2ed573',
    category: 'FLEET',
    provider: 'National AIS Coastal Network',
    providerId: 'AIS_FLEET',
    providerName: 'Maritime AIS Fleet Telemetry',
    datasetId: 'coastal_ais_masked_telemetry',
    layerType: 'VECTOR_POINTS',
    availability: 'AVAILABLE',
    freshness: 'LIVE',
    visible: true,
    opacity: 1.0,
    units: 'knots, mins',
    crs: 'EPSG:4326 (WGS 84)',
    updateFrequency: '3-minute coastal receiver bursts',
    licensing: 'DGLL Marine Safety Telemetry (Masked MMSI)',
    legendItems: [
      { color: '#2ed573', labelKey: 'legend.vessel_fishing', fallbackLabel: 'Fishing-like Activity Pattern' },
      { color: '#4facfe', labelKey: 'legend.vessel_transit', fallbackLabel: 'Navigational Transit Channel' },
      { color: '#ffa502', labelKey: 'legend.vessel_anchored', fallbackLabel: 'Stationary / Anchored Vessel' }
    ],
    attribution: 'Anonymized Coastal AIS Telemetry (Masked MMSI Identifiers)',
    supportedTimeWindows: ['LATEST', '6H', '24H']
  },
  {
    id: 'hazards',
    nameKey: 'layer.hazards',
    fallbackName: 'Marine Hazards & Storm Alerts',
    nameEn: 'Marine Hazards & Early Warnings',
    nameTa: 'கடல் அபாயங்கள் & முன்கூட்டிய எச்சரிக்கைகள்',
    color: '#ffa502',
    category: 'SAFETY',
    provider: 'IMD Coastal Met & INCOIS Warning Centre',
    providerId: 'IMD_INCOIS',
    providerName: 'IMD Marine Met & INCOIS Alerts',
    datasetId: 'incois_hazard_bulletins',
    layerType: 'VECTOR_POLYGONS',
    availability: 'AVAILABLE',
    freshness: 'LIVE',
    visible: true,
    opacity: 0.85,
    crs: 'EPSG:4326 (WGS 84)',
    updateFrequency: 'Event-driven 3-hourly bulletins',
    licensing: 'Official Marine Warning Service',
    legendItems: [
      { color: '#ff4757', labelKey: 'legend.hazard_warning', fallbackLabel: 'Severe Weather Warning' },
      { color: '#ffa502', labelKey: 'legend.hazard_advisory', fallbackLabel: 'Coastal Squall Advisory' }
    ],
    attribution: 'India Meteorological Department & INCOIS Ocean Early Warning Centre',
    supportedTimeWindows: ['LATEST', '24H', '48H']
  },
  {
    id: 'bathymetry',
    nameKey: 'layer.bathymetry',
    fallbackName: 'Bathymetric Depth Contours',
    nameEn: 'Bathymetric Depth Contours',
    nameTa: 'ஆழ்கடல் சமதளக் கோடுகள்',
    color: '#0984e3',
    category: 'ENVIRONMENT',
    provider: 'GEBCO 2024 / NHO Hydrographic Survey',
    providerId: 'GEBCO_HYDRO',
    providerName: 'GEBCO Global Ocean Depth Contours',
    datasetId: 'gebco_grid_isobaths',
    layerType: 'VECTOR_LINES',
    availability: 'AVAILABLE',
    freshness: 'DEMO',
    visible: true,
    opacity: 0.7,
    units: 'm',
    crs: 'EPSG:4326 (WGS 84)',
    updateFrequency: 'Annual authoritative bathymetric update',
    licensing: 'GEBCO Open Data License',
    legendItems: [
      { color: '#0984e3', labelKey: 'legend.depth_shallow', fallbackLabel: '10m - 100m Depth Contours' }
    ],
    attribution: 'GEBCO 2024 Grid (General Bathymetric Chart of the Oceans)',
    unavailabilityReasonKey: 'layer.bathymetry_notice',
    fallbackUnavailabilityReason: 'Hydrographic bathymetric contours active in regional demonstration mode.',
    unavailableReasonEn: 'Hydrographic depth contours active for Palk Strait & Gulf of Mannar shelf.',
    unavailableReasonTa: 'மன்னார் வளைகுடா மற்றும் பாக் ஜலசந்திக்கான ஆழக் கோடுகள் இயக்கத்தில் உள்ளன.',
    supportedTimeWindows: ['LATEST']
  },
  {
    id: 'basemap',
    nameKey: 'layer.basemap',
    fallbackName: 'Dark Maritime Basemap',
    nameEn: 'Dark Maritime Basemap Canvas',
    nameTa: 'அடர் கடல் வரைபடத் தளம்',
    color: '#050b14',
    category: 'BASEMAP',
    provider: 'Esri World Dark Gray Canvas',
    providerId: 'ESRI_CANVAS',
    providerName: 'Esri World Dark Gray Canvas',
    datasetId: 'esri_dark_gray_canvas_tiles',
    layerType: 'BASEMAP_TILES',
    availability: 'AVAILABLE',
    freshness: 'LIVE',
    visible: true,
    opacity: 1.0,
    crs: 'EPSG:3857 (Web Mercator)',
    updateFrequency: 'Continuous tile CDN',
    licensing: 'Esri Master License Agreement',
    legendItems: [
      { color: '#050b14', labelKey: 'legend.basemap_dark', fallbackLabel: 'Esri Dark Nautical Canvas' }
    ],
    attribution: 'Tiles (c) Esri, DeLorme, NAVTEQ',
    supportedTimeWindows: ['LATEST']
  }
];

@Injectable({
  providedIn: 'root'
})
export class LayerManagerService {
  private readonly storageKey = 'aazhi_layer_manager_prefs_v1';

  // Categories list
  readonly categories: CategoryOption[] = [
    { id: 'ALL', labelEn: 'All Layers', labelTa: 'அனைத்து அடுக்குகள்' },
    { id: 'OCEANOGRAPHY', labelEn: 'Oceanography', labelTa: 'கடலியல்' },
    { id: 'SAFETY', labelEn: 'Maritime Safety', labelTa: 'கடல்சார் பாதுகாப்பு' },
    { id: 'FLEET', labelEn: 'Fleet Tracking', labelTa: 'கப்பற்படை' },
    { id: 'ENVIRONMENT', labelEn: 'Marine Environment', labelTa: 'சுற்றுச்சூழல்' }
  ];

  // Time windows list
  readonly timeWindows: TimeWindowOption[] = [
    { id: 'LATEST', labelEn: 'Latest', labelTa: 'நேரலை' },
    { id: '6H', labelEn: 'Last 6 Hours', labelTa: 'கடந்த 6 மணி' },
    { id: '24H', labelEn: 'Last 24 Hours', labelTa: 'கடந்த 24 மணி' },
    { id: '48H', labelEn: 'Last 48 Hours', labelTa: 'கடந்த 48 மணி' },
    { id: '7D', labelEn: 'Last 7 Days', labelTa: 'கடந்த 7 நாட்கள்' }
  ];

  // Reactive state signals
  readonly layers = signal<MarineLayerDefinition[]>(this.loadInitialLayers());
  readonly activeTimeWindow = signal<TimeWindow>('LATEST');
  readonly selectedCategory = signal<LayerCategory>('ALL');
  readonly searchQuery = signal<string>('');

  // Computed views
  readonly activeCount = computed(() => this.layers().filter(l => l.visible).length);
  readonly activeLayerCount = this.activeCount;

  readonly visibleLayerIds = computed(() =>
    new Set(this.layers().filter(l => l.visible).map(l => l.id))
  );

  readonly filteredLayers = computed(() => {
    const list = this.layers();
    const cat = this.selectedCategory();
    const query = this.searchQuery().toLowerCase().trim();

    return list.filter(l => {
      const matchCat = cat === 'ALL' || l.category === cat;
      const matchQuery =
        !query ||
        l.nameEn.toLowerCase().includes(query) ||
        l.nameTa.toLowerCase().includes(query) ||
        l.fallbackName.toLowerCase().includes(query) ||
        l.providerName.toLowerCase().includes(query) ||
        l.category.toLowerCase().includes(query);
      return matchCat && matchQuery;
    });
  });

  private loadInitialLayers(): MarineLayerDefinition[] {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(this.storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) {
            return DEFAULT_LAYERS.map(dl => {
              const match = parsed.find((p: any) => p.id === dl.id);
              if (match) {
                return {
                  ...dl,
                  visible: typeof match.visible === 'boolean' ? match.visible : dl.visible,
                  opacity: typeof match.opacity === 'number' ? match.opacity : dl.opacity
                };
              }
              return dl;
            });
          }
        }
      }
    } catch {
      // LocalStorage access fallback
    }
    return DEFAULT_LAYERS;
  }

  private persistPreferences(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const prefs = this.layers().map(l => ({
          id: l.id,
          visible: l.visible,
          opacity: l.opacity
        }));
        localStorage.setItem(this.storageKey, JSON.stringify(prefs));
      }
    } catch {
      // Ignore storage errors
    }
  }

  toggleLayer(layerId: LayerId | string): void {
    this.layers.update(current =>
      current.map(l => {
        if (l.id === layerId) {
          if ((l.availability === 'UNAVAILABLE' || l.availability === 'UNAVAILABLE_CREDENTIALS') && !l.visible) {
            return l;
          }
          return { ...l, visible: !l.visible };
        }
        return l;
      })
    );
    this.persistPreferences();
  }

  setLayerOpacity(layerId: LayerId | string, opacity: number): void {
    const clamped = Math.max(0.1, Math.min(1.0, opacity));
    this.layers.update(current =>
      current.map(l => (l.id === layerId ? { ...l, opacity: clamped } : l))
    );
    this.persistPreferences();
  }

  setOpacity(layerId: LayerId | string, opacity: number): void {
    this.setLayerOpacity(layerId, opacity);
  }

  setTimeWindow(tw: TimeWindow): void {
    this.activeTimeWindow.set(tw);
  }

  setCategory(cat: LayerCategory): void {
    this.selectedCategory.set(cat);
  }

  setCategoryFilter(cat: LayerCategory | string): void {
    this.selectedCategory.set(cat as LayerCategory);
  }

  setSearchQuery(query: string): void {
    this.searchQuery.set(query);
  }

  showAllOperational(): void {
    this.layers.update(current =>
      current.map(l => ({
        ...l,
        visible: l.availability !== 'UNAVAILABLE' && l.availability !== 'UNAVAILABLE_CREDENTIALS'
      }))
    );
    this.persistPreferences();
  }

  clearAll(): void {
    this.layers.update(current =>
      current.map(l => ({ ...l, visible: l.id === 'basemap' }))
    );
    this.persistPreferences();
  }

  restoreDefaults(): void {
    this.layers.set(DEFAULT_LAYERS);
    this.activeTimeWindow.set('LATEST');
    this.selectedCategory.set('ALL');
    this.searchQuery.set('');
    this.persistPreferences();
  }

  resetToDefaults(): void {
    this.restoreDefaults();
  }

  isLayerVisible(layerId: LayerId | string): boolean {
    return this.visibleLayerIds().has(layerId as LayerId);
  }

  getLayer(layerId: LayerId | string): MarineLayerDefinition | undefined {
    return this.layers().find(l => l.id === layerId);
  }
}
