import { Injectable, signal } from '@angular/core';

export type MarineCacheKey = 'observations' | 'pfz_candidates' | 'risk_assessment' | 'map_layers' | 'weather_summary';

export type DataFreshnessStatus = 'LIVE' | 'CACHED' | 'STALE' | 'OFFLINE_FIXTURE';

export interface CachedMarineItem<T = any> {
  cache_key: MarineCacheKey;
  data: T;
  retrieval_time: string; // ISO UTC string
  source_timestamp?: string;
  source_identity: string; // e.g. 'INCOIS_PFZ', 'OPEN_METEO'
  data_status: DataFreshnessStatus;
  version: number;
  expires_at: number; // epoch ms
  is_stale?: boolean;
}

export type SyncActionType = 'SAVE_USER_PREFERENCES' | 'BOOKMARK_ROUTE' | 'DRAFT_DISTRESS_OFFLINE';
export type SyncStatus = 'PENDING' | 'SYNCING' | 'SYNCED' | 'FAILED';

export interface QueuedSyncAction {
  id: string; // stable idempotency key
  action_type: SyncActionType;
  payload: any;
  status: SyncStatus;
  attempts: number;
  max_attempts: number;
  created_at: string;
  last_attempt_at?: string;
  error_message?: string;
  is_emergency_draft?: boolean;
  emergency_warning?: string;
}

const CACHE_ALLOWLIST = new Set<string>([
  'observations',
  'pfz_candidates',
  'risk_assessment',
  'map_layers',
  'weather_summary'
]);

const CACHE_TTL_MS: Record<MarineCacheKey, number> = {
  observations: 2 * 60 * 60 * 1000, // 2 hours
  pfz_candidates: 6 * 60 * 60 * 1000, // 6 hours
  risk_assessment: 2 * 60 * 60 * 1000, // 2 hours
  map_layers: 12 * 60 * 60 * 1000, // 12 hours
  weather_summary: 2 * 60 * 60 * 1000 // 2 hours
};

@Injectable({
  providedIn: 'root'
})
export class OfflineStorageService {
  private readonly dbName = 'aazhi_marine_offline_v1';
  private readonly cacheStore = 'marine_cache';
  private readonly queueStore = 'sync_queue';
  private memoryCache: Map<string, CachedMarineItem> = new Map();
  private memoryQueue: Map<string, QueuedSyncAction> = new Map();
  private db: IDBDatabase | null = null;
  private isIndexedDBAvailable = false;

  readonly cachedCount = signal<number>(0);
  readonly pendingQueueCount = signal<number>(0);
  readonly queueItems = signal<QueuedSyncAction[]>([]);
  readonly lastCacheTime = signal<Date | null>(null);

  constructor() {
    this.checkIndexedDBAvailability();
    this.initDatabase();
  }

  private checkIndexedDBAvailability(): void {
    try {
      this.isIndexedDBAvailable = typeof window !== 'undefined' && 'indexedDB' in window && window.indexedDB !== null;
    } catch {
      this.isIndexedDBAvailable = false;
    }
  }

  private initDatabase(): void {
    if (!this.isIndexedDBAvailable) {
      return;
    }

    try {
      const request = indexedDB.open(this.dbName, 1);
      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(this.cacheStore)) {
          db.createObjectStore(this.cacheStore, { keyPath: 'cache_key' });
        }
        if (!db.objectStoreNames.contains(this.queueStore)) {
          db.createObjectStore(this.queueStore, { keyPath: 'id' });
        }
      };

      request.onsuccess = (event: Event) => {
        this.db = (event.target as IDBOpenDBRequest).result;
        this.refreshStateFromStorage();
      };

      request.onerror = () => {
        // Fall back gracefully to memory cache
        this.db = null;
      };
    } catch {
      this.db = null;
    }
  }

  /**
   * Cache a successful, validated marine data payload
   * Strictly enforces allowlist: sensitive credentials and private distress records are rejected.
   */
  async cacheItem<T = any>(
    key: MarineCacheKey,
    data: T,
    sourceIdentity: string,
    sourceTimestamp?: string,
    ttlOverrideMs?: number
  ): Promise<boolean> {
    if (!CACHE_ALLOWLIST.has(key)) {
      console.warn(`[OfflineStorage] Cache key "${key}" rejected by security allowlist policy.`);
      return false;
    }

    if (!data) {
      return false;
    }

    const now = Date.now();
    const ttl = ttlOverrideMs !== undefined ? ttlOverrideMs : (CACHE_TTL_MS[key] || 2 * 60 * 60 * 1000);
    const item: CachedMarineItem<T> = {
      cache_key: key,
      data,
      retrieval_time: new Date(now).toISOString(),
      source_timestamp: sourceTimestamp || new Date(now).toISOString(),
      source_identity: sourceIdentity,
      data_status: 'CACHED',
      version: 1,
      expires_at: now + ttl
    };

    // Store in memory cache
    this.memoryCache.set(key, item);
    this.lastCacheTime.set(new Date());
    this.cachedCount.set(this.memoryCache.size);

    // Persist in IndexedDB if active
    if (this.db) {
      try {
        const tx = this.db.transaction(this.cacheStore, 'readwrite');
        const store = tx.objectStore(this.cacheStore);
        store.put(item);
      } catch (err) {
        // Silently preserve in memory
      }
    }

    return true;
  }

  /**
   * Retrieve cached marine data with expiration validation
   */
  async getItem<T = any>(key: MarineCacheKey): Promise<CachedMarineItem<T> | null> {
    if (!CACHE_ALLOWLIST.has(key)) {
      return null;
    }

    let item: CachedMarineItem<T> | undefined = this.memoryCache.get(key);

    if (!item && this.db) {
      item = await new Promise<CachedMarineItem<T> | undefined>((resolve) => {
        try {
          const tx = this.db!.transaction(this.cacheStore, 'readonly');
          const store = tx.objectStore(this.cacheStore);
          const req = store.get(key);
          req.onsuccess = () => resolve(req.result);
          req.onerror = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      });

      if (item) {
        this.memoryCache.set(key, item);
      }
    }

    if (!item) {
      return null;
    }

    // Check expiration: mark as STALE if expired rather than silently discarding
    const isExpired = Date.now() > item.expires_at;
    return {
      ...item,
      is_stale: isExpired,
      data_status: isExpired ? 'STALE' : 'CACHED'
    };
  }

  /**
   * Enqueue a user action for safe synchronization when connectivity returns
   * Assigns a stable idempotency key to prevent duplicates during reloads
   */
  async enqueueAction(action: {
    idempotencyKey?: string;
    action_type: SyncActionType;
    payload: any;
  }): Promise<QueuedSyncAction> {
    const id = action.idempotencyKey || `SYNC-${action.action_type}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    // Replay / duplicate prevention
    const existing = this.memoryQueue.get(id);
    if (existing) {
      return existing;
    }

    const isDistress = action.action_type === 'DRAFT_DISTRESS_OFFLINE';
    const queued: QueuedSyncAction = {
      id,
      action_type: action.action_type,
      payload: action.payload,
      status: 'PENDING',
      attempts: 0,
      max_attempts: 3,
      created_at: new Date().toISOString(),
      is_emergency_draft: isDistress,
      emergency_warning: isDistress
        ? 'NOT SENT — NO NETWORK. Drafting offline does NOT notify Coast Guard. Call VHF Channel 16 (156.8 MHz) or Coastal Police directly.'
        : undefined
    };

    this.memoryQueue.set(id, queued);
    this.updateQueueSignals();

    if (this.db) {
      try {
        const tx = this.db.transaction(this.queueStore, 'readwrite');
        const store = tx.objectStore(this.queueStore);
        store.put(queued);
      } catch {
        // Preserved in memory
      }
    }

    return queued;
  }

  /**
   * Retrieve all queued synchronization actions
   */
  getQueue(): QueuedSyncAction[] {
    return Array.from(this.memoryQueue.values());
  }

  /**
   * Update status of a queued sync action with bounded retries
   */
  async updateQueueActionStatus(
    id: string,
    status: SyncStatus,
    errorMessage?: string
  ): Promise<QueuedSyncAction | null> {
    const item = this.memoryQueue.get(id);
    if (!item) return null;

    item.status = status;
    item.last_attempt_at = new Date().toISOString();
    if (errorMessage) item.error_message = errorMessage;
    if (status === 'SYNCING') item.attempts += 1;

    // Fail permanently if attempts exceed max bounded attempts
    if (item.attempts >= item.max_attempts && status !== 'SYNCED') {
      item.status = 'FAILED';
    }

    this.memoryQueue.set(id, item);
    this.updateQueueSignals();

    if (this.db) {
      try {
        const tx = this.db.transaction(this.queueStore, 'readwrite');
        const store = tx.objectStore(this.queueStore);
        store.put(item);
      } catch {
        // Preserved in memory
      }
    }

    return item;
  }

  /**
   * Clear synced items
   */
  async removeQueuedAction(id: string): Promise<void> {
    this.memoryQueue.delete(id);
    this.updateQueueSignals();

    if (this.db) {
      try {
        const tx = this.db.transaction(this.queueStore, 'readwrite');
        const store = tx.objectStore(this.queueStore);
        store.delete(id);
      } catch {
        // Preserved in memory
      }
    }
  }

  private updateQueueSignals(): void {
    const items = Array.from(this.memoryQueue.values());
    this.queueItems.set(items);
    this.pendingQueueCount.set(items.filter((i) => i.status === 'PENDING' || i.status === 'FAILED').length);
  }

  private async refreshStateFromStorage(): Promise<void> {
    if (!this.db) return;

    try {
      // Load cache keys count
      const cacheTx = this.db.transaction(this.cacheStore, 'readonly');
      const cacheStore = cacheTx.objectStore(this.cacheStore);
      const cacheReq = cacheStore.getAll();
      cacheReq.onsuccess = () => {
        const items: CachedMarineItem[] = cacheReq.result || [];
        for (const item of items) {
          this.memoryCache.set(item.cache_key, item);
        }
        this.cachedCount.set(this.memoryCache.size);
      };

      // Load queue items
      const queueTx = this.db.transaction(this.queueStore, 'readonly');
      const queueStore = queueTx.objectStore(this.queueStore);
      const queueReq = queueStore.getAll();
      queueReq.onsuccess = () => {
        const items: QueuedSyncAction[] = queueReq.result || [];
        for (const item of items) {
          this.memoryQueue.set(item.id, item);
        }
        this.updateQueueSignals();
      };
    } catch {
      // Fallback to existing memory cache
    }
  }

  clearForTesting(): void {
    this.memoryCache.clear();
    this.memoryQueue.clear();
    this.cachedCount.set(0);
    this.pendingQueueCount.set(0);
    this.queueItems.set([]);
    this.lastCacheTime.set(null);
  }
}
