import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { MarineMapComponent } from './marine-map.component';
import { I18nService } from '../../core/services/i18n.service';
import { ApiClientService, MarineObservationDto } from '../../core/services/api-client.service';
import { LayerManagerService } from '../../core/services/layer-manager.service';
import { calculateImblProximity } from '../../core/utils/geodesic-safety.util';

describe('MarineMapComponent', () => {
  let component: MarineMapComponent;
  let fixture: ComponentFixture<MarineMapComponent>;
  let layerManager: LayerManagerService;

  const marineObsSig = signal<MarineObservationDto[]>([
    {
      observation_id: 'OM-TEST-01',
      providerId: 'OPEN_METEO_MARINE',
      dataset_id: 'marine_live_point',
      freshness_status: 'LIVE',
      geometry: { type: 'Point', coordinates: [79.12, 9.28] },
      variables: {
        wave_height_m: 0.8,
        wave_period_s: 9.5,
        wave_direction_deg: 180,
        current_velocity_ms: 0.15,
        current_direction_deg: 45
      }
    }
  ]);
  const marineFreshnessSig = signal<'LIVE' | 'CACHED' | 'STALE' | 'DEMO' | 'UNAVAILABLE'>('LIVE');

  const pfzCandidatesSig = signal<any[]>([]);
  const selectedPFZSig = signal<any>(null);
  const vesselTracksSig = signal<any[]>([]);
  const vesselEventsSig = signal<any[]>([]);

  const mockApiClient = {
    marineObservations: marineObsSig,
    marineFreshness: marineFreshnessSig,
    fetchMarineObservations: () => of(marineObsSig()),
    triggerIngestion: () => of({ run_id: 'test-run', status: 'COMPLETED' }),
    pfzCandidates: pfzCandidatesSig,
    selectedPFZCandidate: selectedPFZSig,
    fetchPFZCandidates: () => of({ success: true, data: [] }),
    selectPFZCandidate: (c: any) => selectedPFZSig.set(c),
    vesselTracks: vesselTracksSig,
    vesselEvents: vesselEventsSig,
    fetchVesselTracks: () => of({ success: true, data: { tracks: [] } }),
    fetchVesselEvents: () => of({ success: true, data: { events: [] } }),
    selectVesselTrack: () => {},
    selectVesselEvent: () => {},
    distressIncidents: signal([])
  };

  beforeEach(async () => {
    // Clear localStorage preferences before each test
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }

    await TestBed.configureTestingModule({
      imports: [MarineMapComponent],
      providers: [
        I18nService,
        LayerManagerService,
        { provide: ApiClientService, useValue: mockApiClient }
      ]
    }).compileComponents();

    layerManager = TestBed.inject(LayerManagerService);
    fixture = TestBed.createComponent(MarineMapComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create the Marine GIS Map component', () => {
    expect(component).toBeTruthy();
  });

  it('should have all marine operational layers enabled by default', () => {
    expect(component.showConditions()).toBe(true);
    expect(component.showCurrents()).toBe(true);
    expect(component.showPFZ()).toBe(true);
    expect(component.showBoundary()).toBe(true);
    expect(component.showSST()).toBe(true);
    expect(component.showChlorophyll()).toBe(true);
    expect(component.showVessels()).toBe(true);
    expect(component.showHazards()).toBe(true);
    expect(component.showBathymetry()).toBe(true);
  });

  it('should toggle layer state when toggleLayer is triggered', () => {
    component.toggleLayer('conditions');
    expect(component.showConditions()).toBe(false);

    component.toggleLayer('conditions');
    expect(component.showConditions()).toBe(true);

    component.toggleLayer('pfz');
    expect(component.showPFZ()).toBe(false);

    component.toggleLayer('boundary');
    expect(component.showBoundary()).toBe(false);

    component.toggleLayer('sst');
    expect(component.showSST()).toBe(false);
  });

  it('should render layer control buttons with accessible aria-pressed states', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const buttons = compiled.querySelectorAll('.layer-toggle-btn');
    expect(buttons.length).toBeGreaterThanOrEqual(7);

    const conditionsBtn = buttons[0];
    expect(conditionsBtn.getAttribute('aria-pressed')).toBe('true');
  });

  it('should change time window and update active state', () => {
    component.onTimeWindowChange('24H');
    expect(layerManager.activeTimeWindow()).toBe('24H');

    component.onTimeWindowChange('7D');
    expect(layerManager.activeTimeWindow()).toBe('7D');
  });

  it('should calculate geodesic distance to IMBL accurately and classify safety', () => {
    // Mandapam coastal harbor: ~9.28°N, 79.12°E (Well inside Indian waters, > 25km from IMBL)
    const mandapamSafety = calculateImblProximity(9.28, 79.12);
    expect(mandapamSafety.distanceKm).toBeGreaterThan(5);
    expect(mandapamSafety.status).toBe('SAFE');

    // Dhanushkodi / Arichal Munai tip: ~9.18°N, 79.52°E (Very close to IMBL Point 5, < 5km)
    const nearBoundary = calculateImblProximity(9.21, 79.47);
    expect(nearBoundary.distanceKm).toBeLessThan(5);
    expect(['WARNING', 'DANGER']).toContain(nearBoundary.status);
    expect(nearBoundary.legalDisclaimer).toContain('1974 & 1976');
  });

  it('should cleanup map instance safely on component destruction', () => {
    expect(() => {
      component.ngOnDestroy();
    }).not.toThrow();
  });
});
