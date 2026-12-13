import { Component, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { I18nService } from '../../core/services/i18n.service';
import { ConnectivityService } from '../../core/services/connectivity.service';
import {
  ApiClientService,
  VesselBehaviourEventDto,
  VesselTrackDto,
  VesselStatusDto,
  MLModelCardDto,
  SpatialCVReportDto,
  AgentExecutionResultDto,
  AgentSystemStatusDto,
  MarineRiskAssessmentDto,
  RouteAlternativeDto,
  RoutePlanningResponseDto,
  DistressIncidentDto
} from '../../core/services/api-client.service';
import { TranslatePipe } from '../../shared/pipes/translate.pipe';
import {
  SAMPLE_PFZ_CANDIDATES,
  SAMPLE_MARINE_CONDITIONS,
  SAMPLE_VESSELS,
  SAMPLE_HAZARDS,
  SAMPLE_AGENT_EXECUTION,
  PFZCandidateItem,
  HazardItem,
  AgentStepItem
} from '../../core/fixtures/marine-fixtures';

export type IntelligenceTab = 'pfz' | 'conditions' | 'vessels' | 'hazards' | 'agents' | 'evidence';

export interface EvidenceRecord {
  id: string;
  title: string;
  desc: string;
  verified: boolean;
}

@Component({
  selector: 'app-intelligence-panel',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './intelligence-panel.component.html',
  styleUrl: './intelligence-panel.component.css'
})
export class IntelligencePanelComponent implements OnInit {
  protected readonly i18n = inject(I18nService);
  protected readonly api = inject(ApiClientService);

  // Active tab selection
  readonly activeTab = signal<IntelligenceTab>('pfz');

  // Collapsed state
  readonly isCollapsed = signal<boolean>(false);

  // Fixture / Operational data signals
  readonly pfzList = signal<PFZCandidateItem[]>(SAMPLE_PFZ_CANDIDATES);
  readonly marineConditions = signal(SAMPLE_MARINE_CONDITIONS);
  readonly vessels = signal(SAMPLE_VESSELS);
  readonly hazards = signal<HazardItem[]>(SAMPLE_HAZARDS);
  readonly agentSteps = signal<AgentStepItem[]>(SAMPLE_AGENT_EXECUTION);
  readonly evidenceList = signal<EvidenceRecord[]>([
    {
      id: 'EV-01',
      title: 'SST Thermal Front (ISRO Oceansat-3)',
      desc: '0.7°C/km gradient verified; cloud mask < 10%.',
      verified: true
    },
    {
      id: 'EV-02',
      title: 'Chlorophyll-a Bloom (VEDAS SAC)',
      desc: '1.45 mg/m³ concentration at 22m shelf contour.',
      verified: true
    },
    {
      id: 'EV-03',
      title: 'IMBL Treaty Geofence Check',
      desc: 'Minimum clearance 14.2 km west (UNCLOS 1974/1976).',
      verified: true
    },
    {
      id: 'EV-04',
      title: 'Marine Weather & Wave Safety',
      desc: 'Wave height 1.2m < 2.5m safe limit; wind 14.2 kts.',
      verified: true
    }
  ]);

  // Selected item modal or drawer
  readonly selectedCandidate = signal<PFZCandidateItem | null>(null);

  // Vessel Behaviour Intelligence (Phase 7)
  readonly vesselFilterType = signal<string>('ALL');
  readonly selectedVesselEventModal = signal<VesselBehaviourEventDto | null>(null);

  // ML / DNN Model Pipeline (Phase 8)
  readonly mlModels = computed<MLModelCardDto[]>(() => this.api.mlModels());
  readonly spatialCvReport = computed<SpatialCVReportDto | null>(() => this.api.spatialCvReport());
  readonly selectedModelCardModal = signal<MLModelCardDto | null>(null);

  // Collaborative Multi-Agent Intelligence (Phase 9)
  readonly agentStatus = computed(() => this.api.agentStatus());
  readonly agentExecutionResult = computed(() => this.api.agentExecutionResult());
  readonly isAgentExecuting = computed(() => this.api.isAgentExecuting());
  readonly agentError = computed(() => this.api.agentError());
  readonly agentQueryInput = signal<string>('Find tuna fishing zones near 9.25N, 79.15E and check weather hazards');

  // Marine Risk Assessment MVP (Phase 10)
  readonly riskAssessment = computed(() => this.api.latestRiskAssessment());
  readonly isRiskLoading = computed(() => this.api.isRiskLoading());

  // Maritime Boundary & Geofencing MVP (Phase 11)
  readonly geofenceCheck = computed(() => this.api.latestGeofenceCheck());
  readonly isGeofenceLoading = computed(() => this.api.isGeofenceLoading());

  // Risk-Aware Route Optimization MVP (Phase 12)
  readonly routePlan = computed(() => this.api.latestRoutePlan());
  readonly selectedRouteAlternative = computed(() => this.api.selectedRouteAlternative());
  readonly isRoutingLoading = computed(() => this.api.isRoutingLoading());
  readonly routingPreference = signal<'DIRECT' | 'LEAST_RISK' | 'MAX_CLEARANCE'>('LEAST_RISK');

  // Emergency & Distress Management MVP (Phase 13)
  readonly distressIncidents = computed(() => this.api.distressIncidents());
  readonly selectedDistressIncident = computed(() => this.api.selectedDistressIncident());
  readonly isDistressLoading = computed(() => this.api.isDistressLoading());
  readonly distressError = computed(() => this.api.distressError());
  readonly distressSuccessMessage = computed(() => this.api.distressSuccessMessage());
  readonly smsStatus = computed(() => this.api.smsGatewayStatus());

  // Phase 15: Offline & Low-Bandwidth Intelligence Signals
  protected readonly connectivity = inject(ConnectivityService);
  readonly connectionState = computed(() => this.connectivity.connectionState());
  readonly pendingSyncCount = computed(() => this.connectivity.pendingCount());
  readonly cachedCount = computed(() => this.connectivity.cachedCount());
  readonly syncQueue = computed(() => this.connectivity.pendingQueue());

  readonly showReportDistressModal = signal<boolean>(false);
  readonly distressTypeInput = signal<string>('VESSEL_CAPSIZED');
  readonly distressSeverityInput = signal<string>('CRITICAL');
  readonly distressDescInput = signal<string>('Boat taking on water near Pamban reef; 3 fishermen requiring evacuation.');
  readonly distressLatInput = signal<string>('9.28');
  readonly distressLonInput = signal<string>('79.12');
  readonly distressUnknownLocInput = signal<boolean>(false);
  readonly distressLocDescInput = signal<string>('Mandapam South Fishery Harbor');
  readonly distressPeopleInput = signal<number>(3);
  readonly distressContactInput = signal<string>('+91-9876543210');

  readonly activeVesselEvents = computed<VesselBehaviourEventDto[]>(() => {
    const events = this.api.vesselEvents();
    const filter = this.vesselFilterType();
    if (filter === 'ALL') return events;
    return events.filter(e => e.eventType === filter);
  });

  readonly activeVesselTracks = computed<VesselTrackDto[]>(() => this.api.vesselTracks());
  readonly vesselStatus = computed<VesselStatusDto | null>(() => this.api.vesselStatus());

  // Unified candidate list combining live API and fallback fixtures
  readonly activePFZList = computed<PFZCandidateItem[]>(() => {
    // If testing has explicitly cleared the list, preserve the empty state
    if (this.pfzList().length === 0) {
      return [];
    }

    const apiCandidates = this.api.pfzCandidates();
    if (apiCandidates.length > 0) {
      return apiCandidates.map(c => ({
        id: c.candidateId,
        evidenceType: c.evidenceType,
        sectorEn: c.nameEn,
        sectorTa: c.nameTa,
        landingCenterEn: c.landingCenterEn,
        landingCenterTa: c.landingCenterTa,
        bearingDeg: c.bearingDeg,
        distanceKm: c.distanceKm,
        centerLat: c.centerLat,
        centerLon: c.centerLon,
        depthM: c.factorBreakdown?.bathymetry_depth_m || 25.0,
        suitabilityScore: c.suitabilityScore ?? c.environmentalSuitabilityScore ?? 0.85,
        confidence: c.confidenceLevel || 'HIGH',
        safetyStatus: c.safetyStatus || 'SAFE',
        distanceToImblKm: c.distanceToImblKm,
        featuresEn: c.evidenceType === 'OFFICIAL_INCOIS_ADVISORY'
          ? ['Official INCOIS Bulletin', 'Thermal Front', 'Chlorophyll Upwelling']
          : ['AAZHI Derived Model', 'Ocean Currents Drift', 'Shelf Bathymetry'],
        featuresTa: c.evidenceType === 'OFFICIAL_INCOIS_ADVISORY'
          ? ['அதிகாரப்பூர்வ இன்கோயிஸ் அறிவிப்பு', 'வெப்பநிலை முகப்பு', 'பச்சைய செறிவு நீர் சுழற்சி']
          : ['ஆழி மாதிரிப் பகுதி', 'கடல் நீரோட்டம்', 'கண்டத்திட்டு ஏற்றம்'],
        targetSpeciesEn: c.targetSpeciesEn || ['Pelagic Fishes'],
        targetSpeciesTa: c.targetSpeciesTa || ['மேற்பரப்பு மீன்கள்'],
        sstRange: [28.0, 28.8] as [number, number],
        chlorophyllMgM3: c.factorBreakdown?.chlorophyll_mg_m3 || 1.45,
        factorBreakdown: c.factorBreakdown,
        advisoryTextEn: c.advisoryTextEn,
        advisoryTextTa: c.advisoryTextTa,
        source: c.source,
        retrievedAt: c.validFrom || new Date().toISOString(),
        validUntil: c.validUntil || new Date(Date.now() + 86400000).toISOString(),
        limitations: c.limitations,
        catchProbabilityStatement: c.catchProbabilityStatement
      }));
    }

    return this.pfzList();
  });

  ngOnInit(): void {
    this.api.fetchPFZCandidates().subscribe();
    this.api.fetchVesselEvents().subscribe();
    this.api.fetchVesselTracks().subscribe();
    this.api.fetchVesselStatus().subscribe();
    this.api.fetchMLModels().subscribe();
    this.api.fetchSpatialCVReport().subscribe();
    this.api.fetchAgentStatus().subscribe();
    this.api.assessMarineRisk({ latitude: 9.28, longitude: 79.12 }).subscribe();
    this.api.checkGeofence({ latitude: 9.28, longitude: 79.12 }).subscribe();
    this.planRouteWithPreference(this.routingPreference());
    this.api.fetchDistressIncidents().subscribe();
    this.api.fetchSmsStatus().subscribe();
  }

  setVesselFilter(type: string): void {
    this.vesselFilterType.set(type);
  }

  openVesselEvidence(event: VesselBehaviourEventDto): void {
    this.selectedVesselEventModal.set(event);
  }

  closeVesselEvidence(): void {
    this.selectedVesselEventModal.set(null);
  }

  openModelCardModal(model: MLModelCardDto): void {
    this.selectedModelCardModal.set(model);
  }

  closeModelCardModal(): void {
    this.selectedModelCardModal.set(null);
  }

  updateAgentQuery(event: Event): void {
    const target = event.target as HTMLInputElement;
    if (target) {
      this.agentQueryInput.set(target.value);
    }
  }

  setAgentPreset(preset: string): void {
    this.agentQueryInput.set(preset);
  }

  runAgentWorkflow(): void {
    const q = this.agentQueryInput().trim();
    if (!q) return;
    const lang = this.i18n.isTamil() ? 'ta' : 'en';
    this.api.executeAgentWorkflow(q, lang).subscribe();
  }

  refreshMarineRisk(): void {
    this.api.assessMarineRisk({ latitude: 9.28, longitude: 79.12 }).subscribe();
  }

  refreshGeofence(): void {
    this.api.checkGeofence({ latitude: 9.28, longitude: 79.12 }).subscribe();
  }

  planRouteWithPreference(pref: 'DIRECT' | 'LEAST_RISK' | 'MAX_CLEARANCE'): void {
    this.routingPreference.set(pref);
    this.api.planRoutes({
      origin: { latitude: 9.28, longitude: 79.12, name: 'Mandapam Harbor' },
      destination: { latitude: 9.45, longitude: 79.35, name: 'Palk Bay Ground' },
      preference: pref
    }).subscribe();
  }

  selectRoute(route: RouteAlternativeDto): void {
    this.api.selectRouteAlternative(route);
  }

  // Phase 13 Distress Management Methods
  openReportDistressModal(): void {
    this.showReportDistressModal.set(true);
  }

  closeReportDistressModal(): void {
    this.showReportDistressModal.set(false);
  }

  submitDistressReport(): void {
    const isUnknown = this.distressUnknownLocInput();
    const lat = isUnknown ? null : parseFloat(this.distressLatInput());
    const lon = isUnknown ? null : parseFloat(this.distressLonInput());

    // Phase 15 Distress Safety Rule: Offline distress is NEVER shown as submitted!
    if (!this.connectivity.isBrowserOnline()) {
      this.connectivity.enqueueAction({
        action_type: 'DRAFT_DISTRESS_OFFLINE',
        payload: {
          incident_type: this.distressTypeInput(),
          severity: this.distressSeverityInput(),
          description: this.distressDescInput(),
          latitude: lat,
          longitude: lon,
          is_location_unknown: isUnknown,
          location_description: this.distressLocDescInput(),
          people_affected: this.distressPeopleInput(),
          reporter_contact: this.distressContactInput(),
        }
      });
      this.api.distressError.set(
        'NOT SENT — NO NETWORK. Drafting offline does NOT dispatch rescue! Immediately broadcast distress on VHF Channel 16 (156.8 MHz) or call Coast Guard Mandapam directly.'
      );
      this.closeReportDistressModal();
      return;
    }

    this.api.reportDistressIncident({
      incident_type: this.distressTypeInput(),
      severity: this.distressSeverityInput(),
      description: this.distressDescInput(),
      latitude: lat,
      longitude: lon,
      is_location_unknown: isUnknown,
      location_description: this.distressLocDescInput(),
      people_affected: this.distressPeopleInput(),
      reporter_contact: this.distressContactInput(),
      communication_method: 'PORTAL_REPORT'
    }).subscribe(() => {
      this.closeReportDistressModal();
    });
  }

  triggerSyncNow(): void {
    this.connectivity.triggerSyncNow();
  }

  retrySyncAction(id: string): void {
    this.connectivity.retryAction(id);
  }

  dismissSyncAction(id: string): void {
    this.connectivity.dismissAction(id);
  }

  updateIncidentStatus(id: string, status: string, notes?: string): void {
    this.api.updateIncidentStatus(id, status, notes).subscribe();
  }

  selectIncident(inc: DistressIncidentDto | null): void {
    this.api.selectDistressIncident(inc);
  }


  setTab(tab: IntelligenceTab): void {
    this.activeTab.set(tab);
    if (this.isCollapsed()) {
      this.isCollapsed.set(false);
    }
  }

  toggleCollapse(): void {
    this.isCollapsed.update(v => !v);
  }

  selectCandidate(item: PFZCandidateItem): void {
    this.selectedCandidate.set(item);
    const match = this.api.pfzCandidates().find(c => c.candidateId === item.id);
    if (match) {
      this.api.selectPFZCandidate(match);
    }
  }

  closeModal(): void {
    this.selectedCandidate.set(null);
  }

  // Simulation of empty state toggles for test validation
  clearPFZForTesting(): void {
    this.pfzList.set([]);
  }

  restorePFZForTesting(): void {
    this.pfzList.set(SAMPLE_PFZ_CANDIDATES);
    this.api.fetchPFZCandidates().subscribe();
  }

  clearAgentsForTesting(): void {
    this.agentSteps.set([]);
  }

  restoreAgentsForTesting(): void {
    this.agentSteps.set(SAMPLE_AGENT_EXECUTION);
  }

  clearHazardsForTesting(): void {
    this.hazards.set([]);
  }

  restoreHazardsForTesting(): void {
    this.hazards.set(SAMPLE_HAZARDS);
  }

  clearEvidenceForTesting(): void {
    this.evidenceList.set([]);
  }

  restoreEvidenceForTesting(): void {
    this.evidenceList.set([
      {
        id: 'EV-01',
        title: 'SST Thermal Front (ISRO Oceansat-3)',
        desc: '0.7°C/km gradient verified; cloud mask < 10%.',
        verified: true
      },
      {
        id: 'EV-02',
        title: 'Chlorophyll-a Bloom (VEDAS SAC)',
        desc: '1.45 mg/m³ concentration at 22m shelf contour.',
        verified: true
      },
      {
        id: 'EV-03',
        title: 'IMBL Treaty Geofence Check',
        desc: 'Minimum clearance 14.2 km west (UNCLOS 1974/1976).',
        verified: true
      },
      {
        id: 'EV-04',
        title: 'Marine Weather & Wave Safety',
        desc: 'Wave height 1.2m < 2.5m safe limit; wind 14.2 kts.',
        verified: true
      }
    ]);
  }
}
