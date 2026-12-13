import { Injectable, signal, computed } from '@angular/core';

export type SupportedLanguage = 'en' | 'ta';

export interface TranslationDictionary {
  [key: string]: {
    en: string;
    ta: string;
  };
}

export const TRANSLATIONS: TranslationDictionary = {
  // Brand & Shell
  'app.title': { en: 'AAZHI (ஆழி)', ta: 'ஆழி (AAZHI)' },
  'app.subtitle': { en: 'Agentic Marine Intelligence & Safety Platform', ta: 'கடல்சார் நுண்ணறிவு மற்றும் பாதுகாப்பு தளம்' },
  'app.hackathon': { en: 'Smart India Hackathon 2026 — Space Technology', ta: 'ஸ்மார்ட் இந்தியா ஹேக்கத்தான் 2026 — விண்வெளி தொழில்நுட்பம்' },

  // Navigation
  'nav.overview': { en: 'Marine Overview', ta: 'கடல்சார் மேலோட்டம்' },
  'nav.live_map': { en: 'Command Map', ta: 'கட்டளை வரைபடம்' },
  'nav.pfz': { en: 'Fishing Zones (PFZ)', ta: 'சாத்தியமான மீன்பிடி மண்டலங்கள்' },
  'nav.vessel_intel': { en: 'Vessel Behaviour', ta: 'படகு நடத்தை நுண்ணறிவு' },
  'nav.weather': { en: 'Weather & Hazards', ta: 'வானிலை & எச்சரிக்கைகள்' },
  'nav.risk_assessment': { en: 'Risk Assessment', ta: 'ஆபத்து மதிப்பீடு' },
  'nav.boundary': { en: 'Border Intelligence (IMBL)', ta: 'எல்லைக் கண்காணிப்பு (IMBL)' },
  'nav.route_planner': { en: 'Route & Missions', ta: 'பயணத் திட்டம் & வழிகாட்டி' },
  'nav.emergency': { en: 'Distress & SOS', ta: 'அவசர உதவி & SOS' },
  'nav.agent_activity': { en: 'Agent AI Activity', ta: 'செயற்கை நுண்ணறிவு முகவர்கள்' },
  'nav.evidence': { en: 'Evidence & Audit', ta: 'ஆதாரங்கள் & தணிக்கை' },
  'nav.notifications': { en: 'Notifications', ta: 'அறிவிப்புகள்' },
  'nav.data_sources': { en: 'Data Sources', ta: 'தரவு மூலங்கள்' },
  'nav.settings': { en: 'Settings', ta: 'அமைப்புகள்' },

  // System Status
  'status.online': { en: 'Gateway Connected', ta: 'இணைப்பு செயல்பாட்டில் உள்ளது' },
  'status.offline': { en: 'Local Standalone Mode', ta: 'ஆஃப்லைன் சுயாதீன நிலை' },
  'status.stale': { en: 'Stale Data', ta: 'பழைய தரவு' },
  'status.live': { en: 'Telemetry Active', ta: 'நேரலை சமிக்ஞை' },
  'status.freshness': { en: 'Updated', ta: 'புதுப்பிக்கப்பட்டது' },

  // Map Controls & Layers
  'map.layers': { en: 'Marine Layers', ta: 'கடல் வரைபட அடுக்குகள்' },
  'map.layer_sst': { en: 'Sea Surface Temp (SST)', ta: 'கடல் மேற்பரப்பு வெப்பநிலை' },
  'map.layer_chlorophyll': { en: 'Chlorophyll-a Plumes', ta: 'பச்சைய செறிவு (Chlorophyll-a)' },
  'map.layer_vessels': { en: 'Vessel AIS Telemetry', ta: 'படகு நடமாட்ட சமிக்ஞை' },
  'map.layer_pfz': { en: 'PFZ Candidate Zones', ta: 'மீன்பிடி வாய்ப்பு மண்டலங்கள்' },
  'map.layer_boundary': { en: 'IMBL Boundary & Buffers', ta: 'சர்வதேச கடல் எல்லை & இடைவெளி' },
  'map.layer_hazards': { en: 'Marine Hazards & Storms', ta: 'கடல் கொந்தளிப்பு எச்சரிக்கைகள்' },
  'map.legend': { en: 'Map Legend', ta: 'வரைபட விளக்கம்' },
  'map.reset_view': { en: 'Reset View', ta: 'இயல்பு நிலைக்கு மீட்டமை' },
  'map.zoom_in': { en: 'Zoom In', ta: 'பெரிதாக்கு' },
  'map.zoom_out': { en: 'Zoom Out', ta: 'சிறிதாக்கு' },
  'map.coords': { en: 'Coordinates', ta: 'ஆயத்தொலைவுகள்' },
  'map.sample_fixture_note': { 
    en: 'Rendering authoritative boundary and validated marine fixtures. Live satellite stream activates when configured.', 
    ta: 'அங்கீகரிக்கப்பட்ட எல்லை மற்றும் மாதிரி தரவுகள் காட்டப்படுகின்றன. நேரலை செயற்கைக்கோள் இணைப்பு அமைக்கப்பட்டதும் நேரடி தரவு கிடைக்கும்.' 
  },

  // Intelligence Tabs
  'tab.pfz': { en: 'PFZ Candidates', ta: 'மீன்பிடி மண்டலங்கள்' },
  'tab.conditions': { en: 'Ocean Conditions', ta: 'கடல் சூழல்' },
  'tab.vessels': { en: 'Fleet Activity', ta: 'படகுகள் இயக்கம்' },
  'tab.hazards': { en: 'Safety Alerts', ta: 'பாதுகாப்பு எச்சரிக்கைகள்' },
  'tab.agents': { en: 'AI Reasoning', ta: 'முகவர் பகுப்பாய்வு' },
  'tab.evidence': { en: 'Evidence Log', ta: 'சான்றுப் பதிவு' },

  // PFZ Details
  'pfz.score': { en: 'Suitability Score', ta: 'பொருத்தப்பாடு மதிப்பீடு' },
  'pfz.confidence': { en: 'Confidence', ta: 'நம்பகத்தன்மை' },
  'pfz.depth': { en: 'Depth', ta: 'ஆழம்' },
  'pfz.distance': { en: 'Distance from Port', ta: 'துறைமுக தூரம்' },
  'pfz.species': { en: 'Target Species', ta: 'சாத்தியமான மீன் வகைகள்' },
  'pfz.empty': { en: 'No active PFZ advisories available for this sector.', ta: 'இப்பகுதிக்கு தற்போதைய மீன்பிடி அறிவிப்புகள் எதுவும் இல்லை.' },
  'pfz.caveat': { 
    en: 'Score denotes environmental suitability (thermal & chlorophyll gradients), not guaranteed catch volume.', 
    ta: 'இந்த மதிப்பீடு சுற்றுச்சூழல் பொருத்தத்தை குறிக்கிறது, மீன் பிடிப்புக்கான உத்தரவாதம் அல்ல.' 
  },

  // Marine Conditions Details
  'cond.sst': { en: 'Sea Surface Temp', ta: 'மேற்பரப்பு வெப்பநிலை' },
  'cond.chlorophyll': { en: 'Chlorophyll-a', ta: 'பச்சைய செறிவு' },
  'cond.wave_height': { en: 'Wave Height', ta: 'அலை உயரம்' },
  'cond.wind_speed': { en: 'Wind Speed', ta: 'காற்றின் வேகம்' },
  'cond.current': { en: 'Ocean Current', ta: 'கடல் நீரோட்டம்' },
  'cond.unavailable': { en: 'Unavailable / Missing', ta: 'கிடைக்கவில்லை / விடுபட்டுள்ளது' },

  // Vessel Intelligence
  'vessel.dwell_time': { en: 'Mean Dwell Time', ta: 'சராசரி தங்கிய நேரம்' },
  'vessel.speed': { en: 'Speed Profile', ta: 'வேக விவரம்' },
  'vessel.classification': { en: 'Activity Pattern', ta: 'நடத்தை வகைப்பாடு' },
  'vessel.fishing_like': { en: 'Fishing-like Maneuvers', ta: 'மீன்பிடி நகர்வுகள்' },
  'vessel.transit': { en: 'Transiting Channel', ta: 'பயணப் பாதை' },
  'vessel.anchored': { en: 'Stationary / Anchored', ta: 'நங்கூரமிடப்பட்ட நிலை' },
  'vessel.caveat': { 
    en: 'Prolonged stationary behavior alone is never treated as proof of fish abundance.', 
    ta: 'படகு ஒரே இடத்தில் நிற்பது மட்டுமே மீன் வளம் அதிகமாக இருப்பதற்கு சான்றாகாது.' 
  },

  // Safety & IMBL
  'imbl.proximity_title': { en: 'India - Sri Lanka IMBL Clearance', ta: 'இந்தியா - இலங்கை சர்வதேச கடல் எல்லை பாதுகாப்பு' },
  'imbl.safe_status': { en: 'CLEAR OF BOUNDARY', ta: 'பாதுகாப்பான தொலைவில் உள்ளது' },
  'imbl.warning_status': { en: 'APPROACHING WARNING BUFFER (< 5 km)', ta: 'எல்லை எச்சரிக்கை பகுதி (< 5 கி.மீ)' },
  'imbl.danger_status': { en: 'CRITICAL DANGER ZONE (< 2 km)', ta: 'ஆபத்தான எல்லை பகுதி (< 2 கி.மீ)' },
  'imbl.authority_cite': { en: '1974 & 1976 Bilateral Maritime Boundary Agreements', ta: '1974 மற்றும் 1976 இந்திய-இலங்கை இருதரப்பு கடல் எல்லை ஒப்பந்தங்கள்' },

  // Agent Activity
  'agent.empty': { en: 'No agent reasoning runs currently active.', ta: 'தற்போது முகவர் பகுப்பாய்வு எதுவும் இயக்கப்படவில்லை.' },
  'agent.trace_title': { en: '14 Collaborative Agents Execution Graph', ta: '14 முகவர்கள் கூட்டு இயக்க வரைபடம்' },
  'agent.verified_status': { en: 'Deterministic verification enforced', ta: 'திட்டவட்டமான பாதுகாப்பு சரிபார்ப்பு நடைமுறையில் உள்ளது' },

  // General Controls
  'btn.collapse': { en: 'Collapse Panel', ta: 'பலகையை சுருக்கு' },
  'btn.expand': { en: 'Expand Panel', ta: 'பலகையை விரிவாக்கு' },
  'btn.switch_lang': { en: 'தமிழ்', ta: 'English' },
  'btn.refresh': { en: 'Refresh Data', ta: 'புதுப்பி' },
  'btn.details': { en: 'View Evidence Details', ta: 'ஆதார விவரங்களைக் காண்க' },
  'common.close': { en: 'Close', ta: 'மூடு' },

  // Boundary Placeholders & Empty States
  'boundary.title': { en: 'Architectural Boundary Established', ta: 'கட்டமைப்பு எல்லை நிறுவப்பட்டுள்ளது' },
  'boundary.status_badge': { en: 'NOT OPERATIONAL (PHASE 1/2 BOUNDARY)', ta: 'செயல்பாட்டில் இல்லை (கட்டம் 1/2 ஒப்பந்தம்)' },
  'boundary.notice': { 
    en: 'This module is an architectural boundary defined by contract schema. Interactive controls and live integrations activate in subsequent phases.', 
    ta: 'இந்த தொகுதி ஒப்பந்த திட்டத்தால் வரையறுக்கப்பட்ட கட்டடக்கலை எல்லையாகும். ஊடாடும் கட்டுப்பாடுகள் மற்றும் நேரலை இணைப்புகள் அடுத்தடுத்த கட்டங்களில் செயல்படுத்தப்படும்.' 
  },
  'boundary.return_btn': { en: 'Return to Command Center', ta: 'கட்டளை மையத்திற்குத் திரும்பு' },
  'agent.no_runs': { en: 'No agent execution runs recorded by gateway.', ta: 'நுழைவாயிலில் முகவர் இயக்கப் பதிவுகள் எதுவும் பதிவு செய்யப்படவில்லை.' },
  'evidence.empty': { en: 'No verifiable evidence records available for this session.', ta: 'இந்த அமர்வுக்கு சரிபார்க்கக்கூடிய சான்று பதிவுகள் எதுவும் கிடைக்கவில்லை.' },
  'hazards.empty': { en: 'No active adverse marine hazard alerts in this sector.', ta: 'இப்பகுதியில் தீவிர கடல்சார் எச்சரிக்கைகள் எதுவும் பதிவாகவில்லை.' },

  // Authentication & RBAC
  'auth.login': { en: 'Sign In', ta: 'உள்நுழை' },
  'auth.logout': { en: 'Sign Out', ta: 'வெளியேறு' },
  'auth.email': { en: 'Email Address', ta: 'மின்னஞ்சல் முகவரி' },
  'auth.password': { en: 'Password', ta: 'கடவுச்சொல்' },
  'auth.sign_in_btn': { en: 'Authenticate & Enter Command Center', ta: 'அங்கீகரித்து கட்டளை மையத்திற்குள் நுழையவும்' },
  'auth.login_title': { en: 'AAZHI Command Center Authentication', ta: 'ஆழி கட்டளை மைய உள்நுழைவு' },
  'auth.login_desc': { en: 'Select an authorized operational role or enter your credentials.', ta: 'அங்கீகரிக்கப்பட்ட கடல்சார் பொறுப்பை தேர்ந்தெடுக்கவும் அல்லது உங்கள் விவரங்களை உள்ளிடவும்.' },
  'auth.quick_select': { en: 'Authorized Role Presets', ta: 'பொறுப்பு முன்னமைவுகள்' },
  'auth.role_fisherman': { en: 'Fisherman (Mandapam)', ta: 'மீனவர் (மண்டபம்)' },
  'auth.role_researcher': { en: 'Oceanographer', ta: 'கடல்சார் விஞ்ஞானி' },
  'auth.role_authority': { en: 'Coast Guard Authority', ta: 'கடலோர காவல்படை' },
  'auth.role_admin': { en: 'System Administrator', ta: 'அமைப்பு நிர்வாகி' },
  'auth.logged_in_as': { en: 'Active Role', ta: 'செயல்பாட்டு பொறுப்பு' },

  // Phase 4: Marine Data Provenance & Observations
  'map.layer_conditions': { en: 'Marine Conditions (Waves & Currents)', ta: 'கடல் நிலைமைகள் (அலைகள் & நீரோட்டம்)' },
  'map.freshness_live': { en: 'LIVE (Open-Meteo / ECMWF)', ta: 'நேரலை (ஓபன்-மெட்டியோ / இசிஎம்டபிள்யூஎஃப்)' },
  'map.freshness_cached': { en: 'CACHED (INCOIS Advisory Archive)', ta: 'சேமிக்கப்பட்ட மாதிரி (இன்காய்ஸ்)' },
  'map.freshness_demo': { en: 'DEMO / VERIFIED FIXTURE', ta: 'சோதனை மாதிரித் தரவு' },
  'map.data_provenance': { en: 'Data Provenance', ta: 'தரவுத் தோற்றுவாய்' },
  'map.trigger_ingest': { en: 'Sync Live Observations', ta: 'நேரலைத் தரவை புதுப்பி' },
  'map.wave_height': { en: 'Wave Height', ta: 'அலை உயரம்' },
  'map.current_velocity': { en: 'Current Velocity', ta: 'நீரோட்ட வேகம்' },
  'map.provenance_notice': {
    en: 'Real-time wave and current vectors from ECMWF/Copernicus global models via Open-Meteo API. INCOIS PFZ advisory convergence sectors from official advisories.',
    ta: 'ஓபன்-மெட்டியோ மூலம் இசிஎம்டபிள்யூஎஃப்/கோப்பர்நிக்கஸ் அலை மற்றும் நீரோட்ட நேரலைத் தரவு. இன்காய்ஸ் அதிகாரப்பூர்வ அறிவிப்புகள்.'
  },

  // Phase 5: GIS Layer Manager, Time Windows & Maritime Safety HUD
  'layer.conditions': { en: 'Marine Conditions (Waves & Swell)', ta: 'கடல் அலைகள் மற்றும் கொந்தளிப்பு' },
  'layer.currents': { en: 'Ocean Currents & Drift Vectors', ta: 'கடல் நீரோட்டம் & திசை சமிக்ஞை' },
  'layer.pfz': { en: 'Potential Fishing Zones (PFZ)', ta: 'மீன்பிடி வாய்ப்பு மண்டலங்கள் (PFZ)' },
  'layer.boundary': { en: 'India - Sri Lanka IMBL & Buffer', ta: 'இந்தியா - இலங்கை சர்வதேச கடல் எல்லை' },
  'layer.sst': { en: 'Sea Surface Temperature Points', ta: 'மேற்பரப்பு வெப்பநிலை புள்ளிகள் (SST)' },
  'layer.chlorophyll': { en: 'Chlorophyll-a Plumes', ta: 'பச்சைய செறிவு புள்ளிகள்' },
  'layer.vessels': { en: 'Vessel Telemetry & Dwell-Time Grid', ta: 'படகு நடமாட்டம் & தங்கிய நேரம்' },
  'layer.hazards': { en: 'Marine Hazards & Storm Alerts', ta: 'கடல் கொந்தளிப்பு எச்சரிக்கைகள்' },
  'layer.bathymetry': { en: 'Bathymetric Depth Contours', ta: 'கடல் ஆழ எல்லைக் கோடுகள்' },
  'layer.basemap': { en: 'Dark Maritime Basemap', ta: 'இருண்ட கடல் வரைபடம்' },

  'cat.all': { en: 'All Layers', ta: 'அனைத்து அடுக்குகள்' },
  'cat.oceanography': { en: 'Oceanography', ta: 'கடலியல்' },
  'cat.safety': { en: 'Safety & IMBL', ta: 'பாதுகாப்பு & எல்லை' },
  'cat.fleet': { en: 'Fleet & AIS', ta: 'படகுகள் & AIS' },
  'cat.environment': { en: 'Environment & PFZ', ta: 'சுற்றுச்சூழல் & மீன் வளம்' },
  'cat.basemap': { en: 'Basemap Canvas', ta: 'அடிப்படை வரைபடம்' },

  'time.latest': { en: 'Latest / Live', ta: 'சமீபத்திய நேரலை' },
  'time.6h': { en: 'Past 6 Hours', ta: 'கடந்த 6 மணி நேரம்' },
  'time.24h': { en: 'Past 24 Hours', ta: 'கடந்த 24 மணி நேரம்' },
  'time.48h': { en: 'Past 48 Hours', ta: 'கடந்த 48 மணி நேரம்' },
  'time.7d': { en: 'Past 7 Days', ta: 'கடந்த 7 நாட்கள்' },

  'map.fit_bounds': { en: 'Fit Map to Active Data', ta: 'தரவுப் பகுதிக்கு வரைபடத்தை அமை' },
  'map.clear_layers': { en: 'Clear Active Layers', ta: 'அனைத்து அடுக்குகளையும் மறை' },
  'map.restore_defaults': { en: 'Restore Default Layers', ta: 'இயல்புநிலை அடுக்குகளை மீட்டமை' },
  'map.time_window': { en: 'Time Window', ta: 'கால அளவு' },
  'map.category': { en: 'Category', ta: 'வகை' },
  'map.search_layers': { en: 'Search layers...', ta: 'அடுக்குகளைத் தேடு...' },
  'map.active_count': { en: 'Active Layers', ta: 'செயலில் உள்ள அடுக்குகள்' },
  'map.opacity': { en: 'Opacity', ta: 'வெளிப்படைத்தன்மை' },
  'map.imbl_clearance': { en: 'IMBL Geodesic Clearance', ta: 'IMBL எல்லை இடைவெளி' },
  'map.distance_to_imbl': { en: 'Distance to IMBL', ta: 'எல்லைக்கான தூரம்' },
  'map.safe_clearance': { en: 'CLEAR OF BOUNDARY (> 5 km)', ta: 'பாதுகாப்பான தொலைவு (> 5 கி.மீ)' },
  'map.warning_clearance': { en: 'APPROACHING WARNING BUFFER (< 5 km)', ta: 'எல்லை எச்சரிக்கை பகுதி (< 5 கி.மீ)' },
  'map.danger_clearance': { en: 'CRITICAL DANGER ZONE (< 2 km)', ta: 'ஆபத்தான எல்லை பகுதி (< 2 கி.மீ)' },
  'map.legal_disclaimer': { 
    en: 'Illustrative decision-support display. 1974 & 1976 bilateral treaties. Legal navigation requires authorized hydrographic charts.', 
    ta: 'வழிகாட்டுதல் நோக்கத்திற்கு மட்டுமே. 1974 & 1976 இருதரப்பு ஒப்பந்தங்கள். அதிகாரப்பூர்வ கடற்பயணத்திற்கு அங்கீகரிக்கப்பட்ட வரைபடங்களைப் பயன்படுத்தவும்.' 
  },
  'layer.incois_wfs_notice': {
    en: 'Vector WFS restricted to ministry network; official cached advisory bulletins displayed.',
    ta: 'திசையன் WFS அமைச்சக நெட்வொர்க்கிற்கு மட்டுப்படுத்தப்பட்டுள்ளது; அதிகாரப்பூர்வ சேமிக்கப்பட்ட அறிவிப்புகள் காட்டப்படுகின்றன.'
  },
  'layer.mosdac_token_notice': {
    en: 'Live multi-spectral satellite rasters require SAC User Token; displaying validated thermal observations.',
    ta: 'நேரலை செயற்கைக்கோள் தரவுக்கு SAC பயனர் விசை தேவை; சரிபார்க்கப்பட்ட வெப்பநிலை தரவுகள் காட்டப்படுகின்றன.'
  },
  'layer.vedas_notice': {
    en: 'Full Oceansat-3 OCM rasters require SAC User Token; displaying validated upwelling points.',
    ta: 'முழு ஓசன்சாட்-3 தரவுக்கு SAC விசை தேவை; சரிபார்க்கப்பட்ட பச்சைய புள்ளிகள் காட்டப்படுகின்றன.'
  },
  'layer.bathymetry_notice': {
    en: 'Hydrographic bathymetric depth contours active in demonstration mode.',
    ta: 'ஆழக்கடல் எல்லைக் கோடுகள் மாதிரி முறையில் இயங்குகின்றன.'
  },
  'map.nearest_pt': { en: 'Nearest Landmark Pt', ta: 'அருகிலுள்ள எல்லைப் புள்ளி' },
  'map.reset_layers': { en: 'Reset Layers to Default', ta: 'இயல்புநிலை அடுக்குகளை மீட்டமை' },
  'map.fit_data_bounds': { en: 'Fit Bounds to Data', ta: 'தரவு எல்லைக்கு பொருத்து' },
  'map.refreshing_observations': { en: 'Querying Viewport Observations...', ta: 'பார்வைப் பரப்புத் தரவு பெறப்படுகிறது...' },
  'map.layer_currents': { en: 'Ocean Currents & Drift', ta: 'கடல் நீரோட்டம் & நகர்வு' },
  'map.layer_provider': { en: 'Provider / Authority', ta: 'வழங்குநர் / அமைப்பு' },
  'map.layer_dataset': { en: 'Dataset Identifier', ta: 'தரவுத்தொகுப்பு குறியீடு' },
  'map.layer_type': { en: 'Spatial Layer Type', ta: 'இடஞ்சார்ந்த அடுக்கு வகை' },
  'map.layer_availability': { en: 'Operational State', ta: 'செயல்பாட்டு நிலை' },
  'map.update_frequency': { en: 'Refresh Cadence', ta: 'புதுப்பிக்கும் இடைவெளி' },
  'map.coordinate_crs': { en: 'Spatial Reference (CRS)', ta: 'ஆயத்தொலைவு அமைப்பு' },
  'map.data_licensing': { en: 'Licensing & Attribution', ta: 'உரிமம் & அங்கீகாரம்' },
  'map.unavailable_reason': { en: 'Why This Layer Is Unavailable / Degraded', ta: 'இந்த அடுக்கு ஏன் கிடைக்கவில்லை' },
  'map.close': { en: 'Close', ta: 'மூடு' }
};

@Injectable({
  providedIn: 'root'
})
export class I18nService {
  private readonly storageKey = 'aazhi_language_preference';

  // State managed via Angular Signal
  readonly currentLanguage = signal<SupportedLanguage>(this.getInitialLanguage());

  readonly isTamil = computed(() => this.currentLanguage() === 'ta');

  private getInitialLanguage(): SupportedLanguage {
    try {
      const saved = localStorage.getItem(this.storageKey);
      if (saved === 'en' || saved === 'ta') {
        return saved;
      }
    } catch {
      // LocalStorage unavailable fallback
    }
    return 'ta'; // Default to Tamil as primary coastal community language
  }

  setLanguage(lang: SupportedLanguage): void {
    this.currentLanguage.set(lang);
    try {
      localStorage.setItem(this.storageKey, lang);
    } catch {
      // Ignore storage errors
    }
  }

  toggleLanguage(): void {
    const nextLang: SupportedLanguage = this.currentLanguage() === 'ta' ? 'en' : 'ta';
    this.setLanguage(nextLang);
  }

  translate(key: string): string {
    const lang = this.currentLanguage();
    const entry = TRANSLATIONS[key];
    if (!entry) {
      return key;
    }
    return entry[lang] || entry['en'] || key;
  }

  // Shorthand method for templates
  t(key: string): string {
    return this.translate(key);
  }
}
