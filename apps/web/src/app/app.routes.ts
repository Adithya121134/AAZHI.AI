import { Routes } from '@angular/router';
import { CommandCenterComponent } from './features/command-center/command-center.component';
import { BoundaryPlaceholderComponent } from './shared/components/boundary-placeholder/boundary-placeholder.component';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  {
    path: 'dashboard',
    component: CommandCenterComponent
  },
  {
    path: 'marine-map',
    component: CommandCenterComponent
  },
  {
    path: 'fishing-zones',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Potential Fishing Zones (PFZ)',
      subtitle: 'Autonomous environmental suitability engine & INCOIS advisory fusion',
      contractSchema: 'PFZCandidate.json',
      moduleKey: 'pfz'
    }
  },
  {
    path: 'vessel-behaviour',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Vessel Behaviour Intelligence',
      subtitle: 'Dwell time, trajectory analysis, and fishing-pattern classification',
      contractSchema: 'VesselActivityObservation.json',
      moduleKey: 'vessel_intel'
    }
  },
  {
    path: 'ocean-intel',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Weather and Ocean Conditions',
      subtitle: 'SST thermal fronts, chlorophyll concentration, and upwelling zones',
      contractSchema: 'MarineObservation.json',
      moduleKey: 'weather'
    }
  },
  {
    path: 'weather-hazards',
    redirectTo: 'ocean-intel',
    pathMatch: 'full'
  },
  {
    path: 'risk-assessment',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Marine Risk Assessment',
      subtitle: 'Multi-factor collision, border encroachment, and weather hazard risk calculation',
      contractSchema: 'HazardAlert.json',
      moduleKey: 'risk_assessment'
    }
  },
  {
    path: 'border-intelligence',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Maritime Boundary Alerts',
      subtitle: 'Authoritative India-Sri Lanka IMBL geofencing and proximity alerts',
      contractSchema: 'BoundaryProximityAlert.json',
      moduleKey: 'boundary'
    }
  },
  {
    path: 'route-planner',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Route and Mission Planning',
      subtitle: 'Waypoint routing, distance, fuel estimation, and hazard avoidance',
      contractSchema: 'RoutePlan.json',
      moduleKey: 'route_planner'
    }
  },
  {
    path: 'missions',
    redirectTo: 'route-planner',
    pathMatch: 'full'
  },
  {
    path: 'emergency',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Emergency and Distress',
      subtitle: 'SOS broadcasting, incident coordination, and search-and-rescue assistance',
      contractSchema: 'SMSMessage.json',
      moduleKey: 'emergency'
    }
  },
  {
    path: 'agent-activity',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Agent Activity',
      subtitle: 'LangGraph multi-agent execution steps, tool invocations, and reasoning',
      contractSchema: 'AgentRun.json',
      moduleKey: 'agent_activity'
    }
  },
  {
    path: 'evidence-explanations',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Evidence and Explainability',
      subtitle: 'Transparent rationale, data provenance, and confidence levels',
      contractSchema: 'AgentRun.json',
      moduleKey: 'evidence'
    }
  },
  {
    path: 'notifications',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Notifications & Bidirectional SMS',
      subtitle: 'Gateway dispatch and inbound SMS command receiver',
      contractSchema: 'SMSMessage.json',
      moduleKey: 'notifications'
    }
  },
  {
    path: 'alerts-sms',
    redirectTo: 'notifications',
    pathMatch: 'full'
  },
  {
    path: 'data-sources',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Data Sources & Ingestion Pipelines',
      subtitle: 'ISRO Oceansat-3, VEDAS, INCOIS PFZ, and AIS telemetry adapters',
      contractSchema: 'MarineObservation.json',
      moduleKey: 'data_sources'
    }
  },
  {
    path: 'offline',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Offline Mode & Local Storage',
      subtitle: 'IndexedDB caching and progressive background synchronization',
      contractSchema: 'aazhi-openapi-v1.json',
      moduleKey: 'offline'
    }
  },
  {
    path: 'research-admin',
    redirectTo: 'data-sources',
    pathMatch: 'full'
  },
  {
    path: 'settings',
    component: BoundaryPlaceholderComponent,
    data: {
      title: 'Settings & System Preferences',
      subtitle: 'Bilingual preference (தமிழ் / English), audio alarms, and threshold customization',
      contractSchema: 'aazhi-openapi-v1.json',
      moduleKey: 'settings'
    }
  },
  { path: '**', redirectTo: 'dashboard' }
];
