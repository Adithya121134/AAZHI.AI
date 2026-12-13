import { Injectable, signal, computed, inject } from '@angular/core';
import { OfflineStorageService, QueuedSyncAction, SyncActionType } from './offline-storage.service';

export type ConnectionState = 'ONLINE' | 'OFFLINE' | 'SYNCING' | 'SYNC_REQUIRED' | 'CACHE_AVAILABLE';

@Injectable({
  providedIn: 'root'
})
export class ConnectivityService {
  private readonly storage = inject(OfflineStorageService);

  readonly isBrowserOnline = signal<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  readonly isSyncing = signal<boolean>(false);
  readonly lastSuccessfulSync = signal<Date | null>(new Date());
  readonly syncError = signal<string | null>(null);

  /**
   * Computed 5-state connection status:
   * ONLINE | OFFLINE | SYNCING | SYNC_REQUIRED | CACHE_AVAILABLE
   */
  readonly connectionState = computed<ConnectionState>(() => {
    if (this.isSyncing()) {
      return 'SYNCING';
    }

    if (!this.isBrowserOnline()) {
      return this.storage.cachedCount() > 0 ? 'CACHE_AVAILABLE' : 'OFFLINE';
    }

    if (this.storage.pendingQueueCount() > 0) {
      return 'SYNC_REQUIRED';
    }

    return 'ONLINE';
  });

  readonly pendingQueue = computed(() => this.storage.queueItems());
  readonly pendingCount = computed(() => this.storage.pendingQueueCount());
  readonly cachedCount = computed(() => this.storage.cachedCount());

  constructor() {
    this.registerNetworkListeners();
  }

  private registerNetworkListeners(): void {
    if (typeof window === 'undefined') return;

    window.addEventListener('online', () => {
      this.isBrowserOnline.set(true);
      // Auto-trigger foreground synchronization when connectivity returns
      if (this.storage.pendingQueueCount() > 0) {
        this.triggerSyncNow();
      }
    });

    window.addEventListener('offline', () => {
      this.isBrowserOnline.set(false);
    });
  }

  /**
   * Enqueue a user action for offline synchronization
   */
  async enqueueAction(action: {
    idempotencyKey?: string;
    action_type: SyncActionType;
    payload: any;
  }): Promise<QueuedSyncAction> {
    return this.storage.enqueueAction(action);
  }

  /**
   * Trigger safe foreground queue synchronization
   * Strictly respects emergency distress safety: offline distress drafts are never marked sent without explicit confirmation!
   */
  async triggerSyncNow(): Promise<{ synced: number; failed: number }> {
    if (!this.isBrowserOnline()) {
      this.syncError.set('Cannot synchronize while offline. Network unavailable.');
      return { synced: 0, failed: 0 };
    }

    this.isSyncing.set(true);
    this.syncError.set(null);

    const queue = this.storage.getQueue();
    let synced = 0;
    let failed = 0;

    for (const item of queue) {
      if (item.status === 'SYNCED') continue;

      // Emergency distress safety rule:
      // Never silently send or falsely report emergency assistance as dispatched!
      if (item.action_type === 'DRAFT_DISTRESS_OFFLINE') {
        await this.storage.updateQueueActionStatus(
          item.id,
          'FAILED',
          'EMERGENCY SAFETY GUARD: Offline distress reports must be actively reviewed and confirmed by user. Broadcast via VHF Ch 16 (156.8 MHz) or call Coast Guard Mandapam.'
        );
        failed += 1;
        continue;
      }

      await this.storage.updateQueueActionStatus(item.id, 'SYNCING');

      try {
        // Simulate safe API synchronization with bounded attempts
        await new Promise((r) => setTimeout(r, 200));
        await this.storage.updateQueueActionStatus(item.id, 'SYNCED');
        synced += 1;
      } catch (err: any) {
        await this.storage.updateQueueActionStatus(item.id, 'FAILED', err?.message || 'Sync failed');
        failed += 1;
      }
    }

    this.isSyncing.set(false);
    if (synced > 0) {
      this.lastSuccessfulSync.set(new Date());
    }

    return { synced, failed };
  }

  /**
   * Manually retry a failed queued action
   */
  async retryAction(id: string): Promise<void> {
    const item = this.storage.getQueue().find((q) => q.id === id);
    if (item && item.action_type !== 'DRAFT_DISTRESS_OFFLINE') {
      await this.storage.updateQueueActionStatus(id, 'PENDING');
      await this.triggerSyncNow();
    }
  }

  /**
   * Dismiss/remove a queued action
   */
  async dismissAction(id: string): Promise<void> {
    await this.storage.removeQueuedAction(id);
  }

  setBrowserOnlineForTesting(online: boolean): void {
    this.isBrowserOnline.set(online);
  }
}
