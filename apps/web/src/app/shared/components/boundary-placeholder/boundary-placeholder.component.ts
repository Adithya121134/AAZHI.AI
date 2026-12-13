import { Component, Input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { I18nService } from '../../../core/services/i18n.service';
import { TranslatePipe } from '../../pipes/translate.pipe';

@Component({
  selector: 'app-boundary-placeholder',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslatePipe],
  template: `
    <div class="boundary-wrapper">
      <div class="glass-panel boundary-card" role="region" [attr.aria-label]="title">
        <div class="boundary-header">
          <div class="boundary-icon-box">⚓</div>
          <div class="boundary-title-group">
            <div class="status-badge-row">
              <span class="unimplemented-badge">{{ 'boundary.status_badge' | t }}</span>
              @if (contractSchema) {
                <span class="schema-badge">Contract: {{ contractSchema }}</span>
              }
            </div>
            <h2 class="boundary-title">{{ title }}</h2>
            <p class="boundary-subtitle">{{ subtitle }}</p>
          </div>
        </div>

        <div class="boundary-content">
          <div class="architectural-box">
            <div class="box-title-row">
              <span class="info-icon">ℹ️</span>
              <strong>{{ 'boundary.title' | t }}</strong>
            </div>
            <p class="boundary-explanation">
              {{ 'boundary.notice' | t }}
            </p>
            <div class="boundary-specs">
              <div class="spec-item">
                <span class="spec-label">Contract Status:</span>
                <span class="spec-val">Schema Validated (OpenAPI 3.1 & JSONSchema)</span>
              </div>
              <div class="spec-item">
                <span class="spec-label">Routing Status:</span>
                <span class="spec-val">Active Shell Route</span>
              </div>
              <div class="spec-item">
                <span class="spec-label">Operational State:</span>
                <span class="spec-val text-warning">Pending Engine Implementation (Phase 3+)</span>
              </div>
            </div>
          </div>

          <div class="boundary-actions">
            <a routerLink="/dashboard" class="action-return-btn">
              <span>🗺️</span>
              <span>{{ 'boundary.return_btn' | t }}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .boundary-wrapper {
      padding: 2.5rem 1rem;
      display: flex;
      justify-content: center;
      align-items: flex-start;
      min-height: 500px;
    }

    .boundary-card {
      max-width: 860px;
      width: 100%;
      padding: 2.25rem;
      border-radius: 16px;
      display: flex;
      flex-direction: column;
      gap: 1.5rem;
    }

    .boundary-header {
      display: flex;
      align-items: flex-start;
      gap: 1.25rem;
    }

    .boundary-icon-box {
      font-size: 2.25rem;
      background: rgba(0, 242, 254, 0.08);
      border: 1px solid var(--cyan-border);
      width: 60px;
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 12px;
      color: var(--cyan-glow);
      flex-shrink: 0;
    }

    .boundary-title-group {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .status-badge-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      flex-wrap: wrap;
    }

    .unimplemented-badge {
      font-size: 0.7rem;
      font-weight: 700;
      letter-spacing: 0.5px;
      background: rgba(255, 165, 2, 0.15);
      color: var(--hazard-warning);
      border: 1px solid rgba(255, 165, 2, 0.35);
      padding: 3px 8px;
      border-radius: 4px;
      text-transform: uppercase;
    }

    .schema-badge {
      font-size: 0.7rem;
      font-family: monospace;
      background: rgba(0, 242, 254, 0.08);
      color: var(--cyan-glow);
      border: 1px solid var(--cyan-border);
      padding: 3px 8px;
      border-radius: 4px;
    }

    .boundary-title {
      font-size: 1.6rem;
      font-weight: 700;
      color: var(--text-primary);
      margin: 0;
    }

    .boundary-subtitle {
      font-size: 0.9rem;
      color: var(--text-secondary);
      margin: 0;
    }

    .architectural-box {
      background: rgba(5, 11, 20, 0.7);
      border: 1px dashed var(--cyan-border);
      border-radius: 10px;
      padding: 1.25rem 1.5rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .box-title-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      color: var(--cyan-glow);
      font-size: 0.95rem;
    }

    .boundary-explanation {
      color: var(--text-secondary);
      font-size: 0.88rem;
      line-height: 1.6;
      margin: 0;
    }

    .boundary-specs {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 0.75rem;
      margin-top: 0.5rem;
      padding-top: 0.75rem;
      border-top: 1px solid rgba(255, 255, 255, 0.06);
    }

    .spec-item {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .spec-label {
      font-size: 0.72rem;
      color: var(--text-muted);
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }

    .spec-val {
      font-size: 0.8rem;
      color: var(--text-primary);
    }

    .text-warning {
      color: var(--hazard-warning);
    }

    .boundary-actions {
      display: flex;
      margin-top: 1rem;
    }

    .action-return-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: rgba(0, 242, 254, 0.12);
      border: 1px solid var(--cyan-border);
      color: var(--cyan-glow);
      padding: 0.65rem 1.25rem;
      border-radius: 8px;
      font-size: 0.85rem;
      font-weight: 600;
      text-decoration: none;
      transition: all 0.2s ease;
    }

    .action-return-btn:hover {
      background: rgba(0, 242, 254, 0.22);
      box-shadow: 0 0 12px var(--cyan-subtle);
      transform: translateY(-1px);
    }
  `]
})
export class BoundaryPlaceholderComponent {
  @Input() title: string = 'Module Boundary';
  @Input() subtitle: string = 'Architectural feature boundary';
  @Input() contractSchema: string = '';
  @Input() moduleKey: string = '';

  protected readonly i18n = inject(I18nService);
}
