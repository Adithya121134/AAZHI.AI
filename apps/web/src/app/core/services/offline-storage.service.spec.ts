import { TestBed } from '@angular/core/testing';
import { OfflineStorageService } from './offline-storage.service';
import { ConnectivityService } from './connectivity.service';

describe('Phase 15: Offline & Low-Bandwidth Intelligence MVP', () => {
  let storage: OfflineStorageService;
  let connectivity: ConnectivityService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [OfflineStorageService, ConnectivityService]
    });
    storage = TestBed.inject(OfflineStorageService);
    connectivity = TestBed.inject(ConnectivityService);
    storage.clearForTesting();
  });

  describe('1. Marine Data Caching & Metadata Integrity', () => {
    it('should cache validated marine observations with retrieval time and source identity', async () => {
      const mockObservations = [
        { id: 'OBS-01', variable: 'wave_height', value: 1.2 }
      ];

      const success = await storage.cacheItem(
        'observations',
        mockObservations,
        'INCOIS_OPENMETEO',
        '2026-10-20T10:00:00Z'
      );

      expect(success).toBe(true);
      expect(storage.cachedCount()).toBe(1);

      const cached = await storage.getItem('observations');
      expect(cached).toBeTruthy();
      expect(cached?.source_identity).toBe('INCOIS_OPENMETEO');
      expect(cached?.data_status).toBe('CACHED');
      expect(cached?.is_stale).toBe(false);
      expect(cached?.data).toEqual(mockObservations);
    });

    it('should reject non-allowlisted sensitive items from cache', async () => {
      // Security allowlist rule: Never cache authentication tokens or private credentials
      const rejected = await storage.cacheItem(
        'unauthorized_credentials' as any,
        { token: 'secret-jwt' },
        'AUTH_SERVICE'
      );

      expect(rejected).toBe(false);
      expect(storage.cachedCount()).toBe(0);
    });

    it('should return null and handle empty cache honestly without fabricating data', async () => {
      const result = await storage.getItem('weather_summary');
      expect(result).toBeNull();
    });

    it('should mark expired cached items as STALE rather than silently discarding', async () => {
      const mockRisk = { score: 42, category: 'MODERATE' };
      // Cache with negative TTL so it is already expired upon creation
      await storage.cacheItem('risk_assessment', mockRisk, 'AAZHI_RISK_ENGINE', undefined, -1000);

      const retrievedAfterExpiry = await storage.getItem('risk_assessment');
      expect(retrievedAfterExpiry?.is_stale).toBe(true);
      expect(retrievedAfterExpiry?.data_status).toBe('STALE');
      expect(retrievedAfterExpiry?.data).toEqual(mockRisk);
    });
  });

  describe('2. Safe Synchronization Queue & Idempotency', () => {
    it('should enqueue action with stable idempotency key and prevent duplicates', async () => {
      const idempotencyKey = 'SYNC-PREF-USER-001';
      const action1 = await storage.enqueueAction({
        idempotencyKey,
        action_type: 'SAVE_USER_PREFERENCES',
        payload: { defaultLanguage: 'ta', lowBandwidthMode: true }
      });

      expect(action1.status).toBe('PENDING');
      expect(action1.id).toBe(idempotencyKey);
      expect(storage.pendingQueueCount()).toBe(1);

      // Re-submission / duplicate attempt with identical key
      const action2 = await storage.enqueueAction({
        idempotencyKey,
        action_type: 'SAVE_USER_PREFERENCES',
        payload: { defaultLanguage: 'ta', lowBandwidthMode: true }
      });

      expect(action2.id).toBe(idempotencyKey);
      expect(storage.pendingQueueCount()).toBe(1); // Not duplicated!
    });

    it('should enforce bounded retries and fail permanently after max attempts', async () => {
      const action = await storage.enqueueAction({
        idempotencyKey: 'SYNC-RETRY-TEST-1',
        action_type: 'BOOKMARK_ROUTE',
        payload: { routeId: 'ROUTE-001' }
      });

      // Simulate 3 failed sync attempts
      await storage.updateQueueActionStatus(action.id, 'SYNCING');
      await storage.updateQueueActionStatus(action.id, 'PENDING', 'Gateway 503');

      await storage.updateQueueActionStatus(action.id, 'SYNCING');
      await storage.updateQueueActionStatus(action.id, 'PENDING', 'Gateway 503');

      await storage.updateQueueActionStatus(action.id, 'SYNCING');
      const finalState = await storage.updateQueueActionStatus(action.id, 'FAILED', 'Gateway Timeout');

      expect(finalState?.status).toBe('FAILED');
      expect(finalState?.attempts).toBe(3);
    });
  });

  describe('3. Offline Distress Draft Safety Integrity', () => {
    it('should label offline distress draft as NOT SENT and never claim emergency dispatched', async () => {
      const draft = await storage.enqueueAction({
        idempotencyKey: 'OFFLINE-SOS-001',
        action_type: 'DRAFT_DISTRESS_OFFLINE',
        payload: {
          description: 'Engine stall near Pamban reef',
          people_affected: 3
        }
      });

      expect(draft.is_emergency_draft).toBe(true);
      expect(draft.status).toBe('PENDING');
      expect(draft.emergency_warning).toContain('NOT SENT — NO NETWORK');
      expect(draft.emergency_warning).toContain('VHF Channel 16');

      // Crucial: When synchronization runs, offline distress drafts must NEVER be silently sent or marked SYNCED!
      connectivity.setBrowserOnlineForTesting(true);
      const syncResult = await connectivity.triggerSyncNow();

      expect(syncResult.synced).toBe(0);
      expect(syncResult.failed).toBe(1);

      const postSyncDraft = storage.getQueue().find(q => q.id === 'OFFLINE-SOS-001');
      expect(postSyncDraft?.status).toBe('FAILED');
      expect(postSyncDraft?.error_message).toContain('EMERGENCY SAFETY GUARD');
    });
  });

  describe('4. Connectivity 5-State Life-Cycle Indicator', () => {
    it('should compute CACHE_AVAILABLE when offline with cached items present', async () => {
      connectivity.setBrowserOnlineForTesting(false);
      await storage.cacheItem('observations', [{ id: 1 }], 'INCOIS_OPENMETEO');

      expect(connectivity.connectionState()).toBe('CACHE_AVAILABLE');
    });

    it('should compute OFFLINE when offline and cache is empty', () => {
      connectivity.setBrowserOnlineForTesting(false);
      expect(storage.cachedCount()).toBe(0);
      expect(connectivity.connectionState()).toBe('OFFLINE');
    });

    it('should compute SYNC_REQUIRED when online with pending queue actions', async () => {
      connectivity.setBrowserOnlineForTesting(true);
      await storage.enqueueAction({
        action_type: 'SAVE_USER_PREFERENCES',
        payload: { theme: 'dark' }
      });

      expect(connectivity.connectionState()).toBe('SYNC_REQUIRED');
    });

    it('should compute ONLINE when connected with clear queue', () => {
      connectivity.setBrowserOnlineForTesting(true);
      expect(connectivity.connectionState()).toBe('ONLINE');
    });
  });
});
