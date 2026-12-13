import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { vi } from 'vitest';
import { IntelligencePanelComponent } from './intelligence-panel.component';
import { I18nService } from '../../core/services/i18n.service';

describe('IntelligencePanelComponent', () => {
  let component: IntelligencePanelComponent;
  let fixture: ComponentFixture<IntelligencePanelComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IntelligencePanelComponent],
      providers: [I18nService, provideHttpClient()]
    }).compileComponents();

    fixture = TestBed.createComponent(IntelligencePanelComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the intelligence panel component', () => {
    expect(component).toBeTruthy();
  });

  it('should default to PFZ tab and render candidate cards', () => {
    expect(component.activeTab()).toBe('pfz');
    const compiled = fixture.nativeElement as HTMLElement;
    const cards = compiled.querySelectorAll('.candidate-card');
    expect(cards.length).toBeGreaterThanOrEqual(1);
  });

  it('should switch active tabs correctly', () => {
    component.setTab('conditions');
    expect(component.activeTab()).toBe('conditions');

    component.setTab('vessels');
    expect(component.activeTab()).toBe('vessels');

    component.setTab('hazards');
    expect(component.activeTab()).toBe('hazards');

    component.setTab('agents');
    expect(component.activeTab()).toBe('agents');

    component.setTab('evidence');
    expect(component.activeTab()).toBe('evidence');
  });

  it('should handle honest empty state when PFZ list is empty', () => {
    component.clearPFZForTesting();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.empty-state-card')).toBeTruthy();
  });

  it('should display unavailable state for missing condition data, not zero', () => {
    component.setTab('conditions');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const unavailableCard = compiled.querySelector('.unavailable-card');
    expect(unavailableCard).toBeTruthy();
    expect(unavailableCard?.textContent).toContain('UNAVAILABLE');
  });

  it('should display honest empty state when agent execution runs are empty', () => {
    component.setTab('agents');
    component.clearAgentsForTesting();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.empty-state-card')).toBeTruthy();
  });

  it('should display honest empty state when hazards are empty', () => {
    component.setTab('hazards');
    component.clearHazardsForTesting();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.empty-state-card')).toBeTruthy();
  });

  it('should display honest empty state when evidence records are empty', () => {
    component.setTab('evidence');
    component.clearEvidenceForTesting();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.empty-state-card')).toBeTruthy();
  });

  it('should toggle collapse state', () => {
    expect(component.isCollapsed()).toBe(false);
    component.toggleCollapse();
    expect(component.isCollapsed()).toBe(true);
    component.toggleCollapse();
    expect(component.isCollapsed()).toBe(false);
  });

  it('should open and close candidate detail modal', () => {
    const candidate = component.activePFZList()[0];
    component.selectCandidate(candidate);
    expect(component.selectedCandidate()).toEqual(candidate);

    component.closeModal();
    expect(component.selectedCandidate()).toBeNull();
  });

  it('should distinguish official INCOIS advisories from AAZHI derived candidates in evidence badges', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const officialBadge = compiled.querySelector('.evidence-badge.official');
    const derivedBadge = compiled.querySelector('.evidence-badge.derived');

    expect(officialBadge).toBeTruthy();
    const isOfficialText = officialBadge?.textContent?.includes('Official INCOIS Advisory') || 
                           officialBadge?.textContent?.includes('இன்கோயிஸ்');
    expect(isOfficialText).toBe(true);

    expect(derivedBadge).toBeTruthy();
    const isDerivedText = derivedBadge?.textContent?.includes('AAZHI Derived Candidate') || 
                          derivedBadge?.textContent?.includes('ஆழி மாதிரிப் பகுதி');
    expect(isDerivedText).toBe(true);
  });

  it('should display IMBL treaty safety classification chips on candidate cards', () => {
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const safetyChips = compiled.querySelectorAll('.safety-chip');
    expect(safetyChips.length).toBeGreaterThanOrEqual(1);

    const firstChip = safetyChips[0];
    expect(firstChip.textContent).toContain('SAFE');
  });

  it('should render factor breakdown and catch probability unavailability disclaimer in candidate modal', () => {
    const candidate = component.activePFZList()[0];
    component.selectCandidate(candidate);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const modal = compiled.querySelector('.modal-card');
    expect(modal).toBeTruthy();

    // Verify factor breakdown section
    const breakdownBox = modal?.querySelector('.factors-breakdown-box');
    expect(breakdownBox).toBeTruthy();
    expect(breakdownBox?.textContent).toContain('SST');
    expect(breakdownBox?.textContent).toContain('Chlorophyll-a');
    expect(breakdownBox?.textContent).toContain('Currents');

    // Verify Catch Probability is explicitly declared UNAVAILABLE (uncalibrated)
    const catchProbNotice = modal?.querySelector('.catch-prob-notice');
    expect(catchProbNotice).toBeTruthy();
    expect(catchProbNotice?.textContent).toContain('UNAVAILABLE');

    // Verify scientific limitation notice
    const caveat = modal?.querySelector('.modal-caveat');
    expect(caveat).toBeTruthy();
    expect(caveat?.textContent).toContain('Biomass presence');
  });

  it('should render vessel behaviour intelligence feed status declaring UNAVAILABLE live feed', () => {
    component.setTab('vessels');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const feedStatus = compiled.querySelector('.vessel-feed-status');
    expect(feedStatus).toBeTruthy();
    expect(feedStatus?.textContent).toContain('UNAVAILABLE');
    expect(feedStatus?.textContent).toContain('DEMO DATA');
  });

  it('should filter vessel behaviour events when filter buttons are clicked', () => {
    component.setTab('vessels');
    fixture.detectChanges();

    expect(component.vesselFilterType()).toBe('ALL');
    component.setVesselFilter('SLOW_DWELL_CLUSTER');
    expect(component.vesselFilterType()).toBe('SLOW_DWELL_CLUSTER');

    component.setVesselFilter('TRANSIT_CHANNEL');
    expect(component.vesselFilterType()).toBe('TRANSIT_CHANNEL');
  });

  it('should open vessel evidence modal with detection rules and scientific disclaimer', () => {
    const dummyEvent = {
      eventId: 'EVT-TEST-01',
      vesselId: 'IND-TN-99-TEST',
      vesselIdMasked: 'IND-TN-****',
      eventType: 'SLOW_DWELL_CLUSTER' as const,
      startTime: '2026-10-20T10:00:00Z',
      endTime: '2026-10-20T11:00:00Z',
      durationMins: 60,
      centroid: { lat: 9.25, lon: 79.15 },
      geometry: { type: 'Point', coordinates: [79.15, 9.25] },
      detectionRule: 'Average SOG in [0.5, 3.8] kts with dwell time >= 30 mins.',
      evidenceStrength: 'HIGH' as const,
      evidence: {
        rule: 'Average SOG in [0.5, 3.8] kts with dwell time >= 30 mins.',
        supportingObservationsCount: 8,
        evidenceStrength: 'HIGH'
      },
      dataQuality: { gapCount: 0, observationCount: 8 },
      freshnessStatus: 'LIVE',
      provenance: 'DEMO',
      limitations: ['Vessel dwell does not prove fishing.'],
      scientificDisclaimer: 'Vessel behaviour patterns do not prove fishing activity, catch success, or fish abundance.'
    };

    component.openVesselEvidence(dummyEvent);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const modal = compiled.querySelector('.modal-card');
    expect(modal).toBeTruthy();
    expect(modal?.textContent).toContain('IND-TN-****');
    expect(modal?.textContent).toContain('Average SOG in [0.5, 3.8] kts');
    expect(modal?.textContent).toContain('Scientific & Regulatory Limitation');
    expect(modal?.textContent).toContain('do not prove fishing activity');

    component.closeVesselEvidence();
    fixture.detectChanges();
    expect(compiled.querySelector('.modal-backdrop')).toBeFalsy();
  });

  it('should render ML Model Registry and Zero Spatial Leakage banner under evidence tab', () => {
    component.setTab('evidence');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.ml-registry-section')).toBeTruthy();
    expect(compiled.textContent).toContain('Zero Spatial Leakage Policy Enforced');
    expect(compiled.textContent).toContain('Spatial block K-fold with 2-cell buffer dead-zones');
  });

  it('should open and close ML Model Governance modal with transparent disclaimers', () => {
    const dummyModel: any = {
      model_id: 'spatial_unet_pfz_v1',
      name: 'Marine Spatial Suitability U-Net',
      task_type: 'SPATIAL_ENVIRONMENTAL_SUITABILITY',
      framework: 'PyTorch 2.x (Convolutional U-Net)',
      version: '1.0.0-baseline',
      status: 'OPERATIONAL_BASELINE',
      parameters_count: 531233,
      validation_strategy: 'Spatial Block K-Fold Cross-Validation with 2-cell buffer dead-zones',
      metrics: { mean_spatial_mae: 0.1245, mean_spatial_dice: 0.7812 },
      limitations: 'U-Net infers continuous environmental suitability based on satellite oceanic fronts. It does NOT predict actual catch quantity.',
      governance_notice: 'Zero fabricated weights policy: deterministic baseline parameters are initialized with verifiable oceanographic prior distributions.'
    };

    component.openModelCardModal(dummyModel);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const modal = compiled.querySelector('.modal-card');
    expect(modal).toBeTruthy();
    expect(modal?.textContent).toContain('spatial_unet_pfz_v1');
    expect(modal?.textContent).toContain('PyTorch 2.x');
    expect(modal?.textContent).toContain('VERIFIED ZERO LEAKAGE');
    expect(modal?.textContent).toContain('Zero Fabricated Weights');
    expect(modal?.textContent).toContain('does NOT predict actual catch quantity');

    component.closeModelCardModal();
    fixture.detectChanges();
    expect(compiled.querySelector('.modal-backdrop')).toBeFalsy();
  });

  it('should render multi-agent orchestrator query box and status banner under agents tab', () => {
    component.setTab('agents');
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.agent-status-banner')).toBeTruthy();
    expect(compiled.querySelector('.agent-query-box')).toBeTruthy();
    expect(compiled.textContent).toContain('9 Specialist Agents');
  });

  it('should render executed multi-agent trace with typed steps, safety status, and disclaimers', () => {
    component.setTab('agents');
    const dummyResult: any = {
      trace_id: 'trace_test_phase9_42',
      session_id: 'sess_1',
      user_query: 'Find tuna fishing zones near 9.25N, 79.15E',
      intent: { intent_type: 'PFZ_DISCOVERY', raw_query: 'Find tuna', language: 'en', validation_passed: true },
      execution_steps: [
        {
          step_number: 1,
          agent_role: 'intent_understanding',
          status: 'COMPLETED',
          tools_invoked: ['regex_parser', 'bounds_validator'],
          output_summary: 'Validated intent PFZ_DISCOVERY',
          duration_ms: 1.2
        },
        {
          step_number: 2,
          agent_role: 'weather_safety',
          status: 'COMPLETED',
          tools_invoked: ['open_meteo_client', 'geofence_engine'],
          output_summary: 'Verified 14.2 km from IMBL',
          duration_ms: 15.4
        }
      ],
      evidence_items: [],
      verification_report: {
        verification_passed: true,
        checked_items_count: 5,
        valid_items_count: 5,
        stale_items_count: 0,
        contradiction_count: 0,
        boundary_check_enforced: true,
        findings: []
      },
      risk_assessment: {
        overall_risk_level: 'LOW',
        is_safe_to_navigate: true,
        imbl_violation_risk: 'LOW',
        weather_hazard_level: 'LOW',
        distance_to_imbl_km: 14.2,
        safety_recommendations_en: ['Standard caution.'],
        safety_recommendations_ta: ['எச்சரிக்கையுடன் செல்லவும்.']
      },
      recommendation_en: 'Verified safe navigation corridor.',
      recommendation_ta: 'சரிபார்க்கப்பட்ட பாதுகாப்பான வழித்தடம்.',
      limitations_disclaimer: 'Advisory backed by verified marine observations.',
      degraded_mode: false,
      total_duration_ms: 32.5
    };

    component['api'].agentExecutionResult.set(dummyResult);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.agent-result-card')).toBeTruthy();
    expect(compiled.textContent).toContain('trace_test_phase9_42');
    expect(compiled.textContent).toContain('PFZ_DISCOVERY');
    expect(compiled.textContent).toContain('Verified safe navigation corridor');
    expect(compiled.textContent).toContain('சரிபார்க்கப்பட்ட பாதுகாப்பான வழித்தடம்');
    expect(compiled.textContent).toContain('14.2 km');
  });

  it('should render marine risk assessment MVP in hazards tab (Phase 10)', () => {
    component.setTab('hazards');
    
    // Set a mock risk assessment
    component['api'].latestRiskAssessment.set({
      success: true,
      overall_risk_level: 'HIGH',
      is_safe_for_artisanal_craft: false,
      contributing_factors: [
        {
          factor_name: 'Wave Height (Significant)',
          observed_value: '2.8m',
          risk_contribution: 'HIGH',
          freshness: 'LIVE',
          source: 'Open-Meteo Marine API',
          threshold_applied: '>= 2.5m (Dangerous for small craft)',
          is_missing: false
        },
        {
          factor_name: 'Surface Wind Speed',
          observed_value: '18.0 kts',
          risk_contribution: 'MODERATE',
          freshness: 'LIVE',
          source: 'Open-Meteo Marine API',
          threshold_applied: '15.0 - 22.0 kts',
          is_missing: false
        }
      ],
      missing_inputs: ['Cyclone Hazard Alerts'],
      stale_inputs: [],
      hazards_detected: ['Small Craft Advisory: Significant Wave Height >= 2.5m'],
      data_freshness_overall: 'LIVE',
      limitations: 'Cyclone alerts unavailable',
      documented_assumptions: 'Evaluated against WMO and IMD operational thresholds.',
      explanation_en: 'Conditions are dangerous for artisanal craft due to elevated wave height (2.8m).',
      explanation_ta: 'அலை உயரம் (2.8 மீ) அதிகமாக உள்ளதால் சிறிய படகுகளுக்கு ஆபத்தானது.',
      latitude: 9.28,
      longitude: 79.31,
      assessment_timestamp: '2026-10-20T12:00:00Z'
    });

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const riskCard = compiled.querySelector('.marine-risk-card');
    expect(riskCard).toBeTruthy();
    expect(riskCard?.classList.contains('high')).toBe(true);

    const badge = compiled.querySelector('.risk-level-badge');
    expect(badge?.textContent?.trim()).toBe('HIGH');

    const statusBanner = compiled.querySelector('.risk-craft-status');
    expect(statusBanner?.classList.contains('danger')).toBe(true);
    expect(statusBanner?.textContent).toMatch(/சிறிய படகுகள் செல்ல வேண்டாம்|Not Safe for Small Craft/);

    const factors = compiled.querySelectorAll('.risk-factor-row');
    expect(factors.length).toBe(2);
    expect(compiled.textContent).toContain('2.8m');
    expect(compiled.textContent).toContain('Missing inputs: Cyclone Hazard Alerts');

    // Test refresh Marine Risk method
    const spy = vi.spyOn(component['api'], 'assessMarineRisk');
    component.refreshMarineRisk();
    expect(spy).toHaveBeenCalledWith({ latitude: 9.28, longitude: 79.12 });
  });

  it('should render INSUFFICIENT_DATA risk state with warning badge and missing inputs', () => {
    component.setTab('hazards');
    
    component['api'].latestRiskAssessment.set({
      success: true,
      overall_risk_level: 'INSUFFICIENT_DATA',
      is_safe_for_artisanal_craft: false,
      contributing_factors: [],
      missing_inputs: ['Wave Height', 'Wind Speed', 'Marine Hazard Feed'],
      stale_inputs: [],
      hazards_detected: [],
      data_freshness_overall: 'UNAVAILABLE',
      limitations: 'Critical inputs unavailable. Safety cannot be determined.',
      documented_assumptions: 'Safety is never assumed in the absence of observations.',
      explanation_en: 'Reliable marine observations unavailable. Risk cannot be evaluated.',
      explanation_ta: 'நம்பகமான கடல்சார் தரவுகள் கிடைக்கவில்லை. அபாயத்தை மதிப்பிட முடியாது.',
      latitude: 9.28,
      longitude: 79.31,
      assessment_timestamp: '2026-10-20T12:00:00Z'
    });

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const badge = compiled.querySelector('.risk-level-badge');
    expect(badge?.textContent?.trim()).toBe('INSUFFICIENT_DATA');
    expect(compiled.querySelector('.missing-inputs-alert')?.textContent).toContain('Wave Height, Wind Speed');
  });

  it('should render verified IMBL geofence clearance in hazards tab (Phase 11)', () => {
    component.setTab('hazards');

    component['api'].latestGeofenceCheck.set({
      success: true,
      status: 'CLEAR',
      distance_km: 14.2,
      is_inside: false,
      boundary_name: 'India - Sri Lanka International Maritime Boundary Line (IMBL)',
      boundary_type: 'MARITIME_TREATY_LINE',
      boundary_source: '1974 & 1976 Bilateral Maritime Boundary Agreements (UNCLOS)',
      source_status: 'VERIFIED_TREATY',
      warning_buffer_km: 5.0,
      danger_buffer_km: 2.0,
      closest_point: { latitude: 9.3667, longitude: 79.5333 },
      calculation_time_ms: 0.8,
      legal_disclaimer: 'Operational advisory geofencing only.',
      operational_guidance_en: 'Clear of international boundary corridor (> 5 km buffer).',
      operational_guidance_ta: 'சர்வதேச எல்லைப்பாதைக்கு அப்பால் பாதுகாப்பாக உள்ளது.',
      timestamp: '2026-10-20T12:00:00Z'
    });

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const imblCard = compiled.querySelector('.imbl-status-card');
    expect(imblCard).toBeTruthy();
    expect(imblCard?.textContent).toContain('14.2 km');
    expect(imblCard?.textContent).toContain('VERIFIED_TREATY');

    const badge = compiled.querySelector('.clearance-badge');
    expect(badge?.classList.contains('safe')).toBe(true);

    // Test refreshGeofence method
    const spy = vi.spyOn(component['api'], 'checkGeofence');
    component.refreshGeofence();
    expect(spy).toHaveBeenCalledWith({ latitude: 9.28, longitude: 79.12 });
  });

  it('should render CRITICAL_PROXIMITY warning when close to IMBL boundary', () => {
    component.setTab('hazards');

    component['api'].latestGeofenceCheck.set({
      success: true,
      status: 'CRITICAL_PROXIMITY',
      distance_km: 0.8,
      is_inside: false,
      boundary_name: 'India - Sri Lanka International Maritime Boundary Line (IMBL)',
      boundary_type: 'MARITIME_TREATY_LINE',
      boundary_source: '1974 & 1976 Bilateral Maritime Boundary Agreements (UNCLOS)',
      source_status: 'VERIFIED_TREATY',
      warning_buffer_km: 5.0,
      danger_buffer_km: 2.0,
      closest_point: { latitude: 9.3667, longitude: 79.5333 },
      calculation_time_ms: 0.9,
      legal_disclaimer: 'Operational advisory geofencing only.',
      operational_guidance_en: 'CRITICAL DANGER ZONE: 0.8 km from IMBL line.',
      operational_guidance_ta: 'அதிதீவிர எச்சரிக்கை: எல்லைக்கு 0.8 கி.மீ தொலைவில் உள்ளது.',
      timestamp: '2026-10-20T12:00:00Z'
    });

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const badge = compiled.querySelector('.clearance-badge');
    expect(badge?.classList.contains('danger')).toBe(true);
    expect(badge?.textContent).toContain('0.8 km');
  });

  // Phase 12: Risk-Aware Route Optimization Tests
  it('should render route planning card with candidate routes and metrics in hazards tab', () => {
    component.setTab('hazards');

    component['api'].latestRoutePlan.set({
      success: true,
      origin: { latitude: 9.28, longitude: 79.12, name: 'Mandapam Harbor' },
      destination: { latitude: 9.45, longitude: 79.35, name: 'Palk Bay Ground' },
      candidate_routes: [
        {
          route_id: 'ROUTE-LEAST-RISK',
          route_name_en: 'Balanced Risk Route (Verified Corridor)',
          route_name_ta: 'குறைந்த ஆபத்து பாதை (சரிபார்க்கப்பட்டது)',
          waypoints: [
            { latitude: 9.28, longitude: 79.12 },
            { latitude: 9.35, longitude: 79.25 },
            { latitude: 9.45, longitude: 79.35 }
          ],
          total_distance_km: 32.5,
          estimated_duration_hours: 2.7,
          overall_safety_classification: 'LOWER_RISK',
          composite_score: 0.78,
          score_breakdown: { composite_score: 0.78, distance_penalty: 0.18, hazard_penalty: 0.10, boundary_penalty: 0.08 },
          min_imbl_distance_km: 12.4,
          imbl_closest_waypoint: { latitude: 9.35, longitude: 79.25 },
          hazards_encountered: ['MODERATE_WIND_CHOP'],
          data_freshness: 'LIVE_OR_VALIDATED',
          is_navigable_verified: false,
          limitations: 'Hydrographic navigability not guaranteed across Adam\'s Bridge coral shoals.',
          operational_advisory_en: 'Route maintains >10km clearance from IMBL boundary.',
          operational_advisory_ta: 'சர்வதேச கடல் எல்லைக்கு அப்பால் 10 கி.மீ இடைவெளியில் செல்கிறது.'
        },
        {
          route_id: 'ROUTE-DIRECT',
          route_name_en: 'Direct Shortest Path',
          route_name_ta: 'நேரடி குறுகிய பாதை',
          waypoints: [
            { latitude: 9.28, longitude: 79.12 },
            { latitude: 9.45, longitude: 79.35 }
          ],
          total_distance_km: 31.0,
          estimated_duration_hours: 2.6,
          overall_safety_classification: 'MODERATE_RISK',
          composite_score: 0.65,
          score_breakdown: { composite_score: 0.65, distance_penalty: 0.15, hazard_penalty: 0.10, boundary_penalty: 0.25 },
          min_imbl_distance_km: 8.5,
          imbl_closest_waypoint: { latitude: 9.45, longitude: 79.35 },
          hazards_encountered: [],
          data_freshness: 'LIVE_OR_VALIDATED',
          is_navigable_verified: false,
          limitations: 'Direct route clips closer to maritime boundary corridor.',
          operational_advisory_en: 'Maintain active radar watch for boundary buffers.',
          operational_advisory_ta: 'எல்லை வரம்புகளை கவனிக்கவும்.'
        }
      ],
      recommended_route_id: 'ROUTE-LEAST-RISK',
      calculation_time_ms: 1.2,
      legal_disclaimer: 'Operational advisory only.',
      timestamp: '2026-10-20T12:00:00Z'
    });
    component['api'].isRoutingLoading.set(false);
    component['api'].selectedRouteAlternative.set(component['api'].latestRoutePlan()!.candidate_routes[0]);

    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const routeCard = compiled.querySelector('.route-planning-card');
    expect(routeCard).toBeTruthy();
    expect(routeCard?.textContent).toContain('32.5 km');
    expect(routeCard?.textContent).toContain('LOWER_RISK');
    expect(routeCard?.textContent).toContain('12.4 km');

    // Verify candidate selector pills
    const pills = compiled.querySelectorAll('.cand-pill-btn');
    expect(pills.length).toBe(2);

    // Verify selectRoute method
    component.selectRoute(component['api'].latestRoutePlan()!.candidate_routes[1]);
    expect(component.selectedRouteAlternative()?.route_id).toBe('ROUTE-DIRECT');
  });

  it('should trigger planRoutes with new preference on button click', () => {
    const spy = vi.spyOn(component['api'], 'planRoutes');
    component.planRouteWithPreference('MAX_CLEARANCE');

    expect(component.routingPreference()).toBe('MAX_CLEARANCE');
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      preference: 'MAX_CLEARANCE'
    }));
  });

  it('should display honest safety disclosures regarding coral shoals and LOWER_RISK meaning', () => {
    component.setTab('hazards');
    component['api'].isRoutingLoading.set(false);
    component['api'].selectedRouteAlternative.set({
      route_id: 'ROUTE-LEAST-RISK',
      route_name_en: 'Balanced Risk Route',
      route_name_ta: 'குறைந்த ஆபத்து பாதை',
      waypoints: [{ latitude: 9.28, longitude: 79.12 }, { latitude: 9.45, longitude: 79.35 }],
      total_distance_km: 32.5,
      estimated_duration_hours: 2.7,
      overall_safety_classification: 'LOWER_RISK',
      composite_score: 0.78,
      score_breakdown: {},
      min_imbl_distance_km: 12.4,
      imbl_closest_waypoint: { latitude: 9.35, longitude: 79.25 },
      hazards_encountered: [],
      data_freshness: 'LIVE',
      is_navigable_verified: false,
      limitations: 'Hydrographic navigability not guaranteed across coral shoals.',
      operational_advisory_en: 'Advisory only.',
      operational_advisory_ta: 'அறிவுரை மட்டுமே.'
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('LOWER_RISK');
    expect(compiled.textContent).toContain('coral shoals');
    expect(compiled.textContent).toContain('SAFE');
  });

  // Phase 13: Emergency & Distress Management Tests
  it('should render distress incident cards and NOT_CONFIGURED dispatch notice in hazards tab', () => {
    component.setTab('hazards');
    component['api'].isDistressLoading.set(false);
    component['api'].distressIncidents.set([
      {
        id: 'INC-20261020-001',
        incident_type: 'ENGINE_FAILURE',
        severity: 'HIGH',
        status: 'RESPONDING',
        latitude: 9.18,
        longitude: 79.22,
        is_location_unknown: false,
        location_description: '6 NM South-East of Pamban Light',
        description: 'Single-engine inboard trawler lost propulsion.',
        reported_at: '2026-10-20T12:00:00Z',
        reporter_id: 'user_fish_01',
        reporter_role: 'FISHERMAN',
        reporter_masked: '+91-XXXXX-9876',
        people_affected: 4,
        communication_method: 'VHF_RADIO',
        status_history: [
          { status: 'REPORTED', changed_at: '2026-10-20T12:00:00Z', changed_by: 'user_fish_01', role: 'FISHERMAN' }
        ]
      }
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const distressCard = compiled.querySelector('.emergency-distress-card');
    expect(distressCard).toBeTruthy();
    expect(distressCard?.textContent).toContain('INC-20261020-001');
    expect(distressCard?.textContent).toContain('HIGH');
    expect(distressCard?.textContent).toContain('RESPONDING');
    expect(distressCard?.textContent).toContain('NOT_CONFIGURED');
  });

  it('should open and close distress declaration modal', () => {
    expect(component.showReportDistressModal()).toBe(false);
    component.openReportDistressModal();
    expect(component.showReportDistressModal()).toBe(true);

    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.distress-form')).toBeTruthy();

    component.closeReportDistressModal();
    expect(component.showReportDistressModal()).toBe(false);
  });

  it('should trigger submitDistressReport and call reportDistressIncident API', () => {
    const spy = vi.spyOn(component['api'], 'reportDistressIncident');
    component.distressTypeInput.set('VESSEL_CAPSIZED');
    component.distressSeverityInput.set('CRITICAL');
    component.distressDescInput.set('Boat capsized near reef');
    component.distressUnknownLocInput.set(false);
    component.distressLatInput.set('9.25');
    component.distressLonInput.set('79.15');

    component.submitDistressReport();

    expect(spy).toHaveBeenCalledWith(expect.objectContaining({
      incident_type: 'VESSEL_CAPSIZED',
      severity: 'CRITICAL',
      description: 'Boat capsized near reef',
      latitude: 9.25,
      longitude: 79.15,
      is_location_unknown: false
    }));
  });

  it('should display SMS gateway dispatch status disclosure in Tab 4', () => {
    component.setTab('hazards');
    component['api'].smsGatewayStatus.set({
      provider: 'none',
      configured: false,
      sms_fallback_enabled: false,
      gateway_status: 'NOT_CONFIGURED',
      notice: 'External SMS gateway is NOT_CONFIGURED. Local persistence active.'
    });
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const banner = compiled.querySelector('.dispatch-disclosure-banner');
    expect(banner).toBeTruthy();
    expect(banner?.textContent).toContain('NOT_CONFIGURED');
    expect(banner?.textContent).toContain('LOCAL PERSISTENCE ONLY');
  });
});


