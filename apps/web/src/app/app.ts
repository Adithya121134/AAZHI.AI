import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiClientService } from './core/services/api-client.service';
import { I18nService } from './core/services/i18n.service';
import { AuthService, UserRole } from './core/services/auth.service';
import { ConnectivityService } from './core/services/connectivity.service';
import { TranslatePipe } from './shared/pipes/translate.pipe';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule, FormsModule, TranslatePipe],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App implements OnInit {
  protected readonly api = inject(ApiClientService);
  protected readonly i18n = inject(I18nService);
  protected readonly auth = inject(AuthService);
  protected readonly connectivity = inject(ConnectivityService);

  readonly loginModalOpen = signal<boolean>(false);
  readonly loginEmail = signal<string>('fisherman@aazhi.gov.in');
  readonly loginPassword = signal<string>('Password123!');

  readonly navLinks = [
    { path: '/dashboard', labelKey: 'nav.overview', icon: '📊' },
    { path: '/fishing-zones', labelKey: 'nav.pfz', icon: '🐟' },
    { path: '/vessel-behaviour', labelKey: 'nav.vessel_intel', icon: '🚤' },
    { path: '/ocean-intel', labelKey: 'nav.weather', icon: '🌊' },
    { path: '/risk-assessment', labelKey: 'nav.risk_assessment', icon: '⚠️' },
    { path: '/border-intelligence', labelKey: 'nav.boundary', icon: '🛡️' },
    { path: '/route-planner', labelKey: 'nav.route_planner', icon: '🧭' },
    { path: '/emergency', labelKey: 'nav.emergency', icon: '🚨' },
    { path: '/agent-activity', labelKey: 'nav.agent_activity', icon: '🤖' },
    { path: '/evidence-explanations', labelKey: 'nav.evidence', icon: '📑' },
    { path: '/notifications', labelKey: 'nav.notifications', icon: '🔔' },
    { path: '/data-sources', labelKey: 'nav.data_sources', icon: '🛰️' },
    { path: '/settings', labelKey: 'nav.settings', icon: '⚙️' }
  ];

  ngOnInit(): void {
    // Probe backend health & system information
    this.api.checkGatewayHealth().subscribe();
    this.api.fetchSystemInfo().subscribe();

    // Check active session on startup via HttpOnly cookie
    this.auth.checkSession().subscribe();
  }

  toggleLanguage(): void {
    this.i18n.toggleLanguage();
  }

  openLoginModal(): void {
    this.auth.clearError();
    this.loginModalOpen.set(true);
  }

  closeLoginModal(): void {
    this.loginModalOpen.set(false);
  }

  selectPresetRole(role: UserRole): void {
    switch (role) {
      case 'FISHERMAN':
        this.loginEmail.set('fisherman@aazhi.gov.in');
        this.loginPassword.set('Password123!');
        break;
      case 'RESEARCHER':
        this.loginEmail.set('researcher@aazhi.gov.in');
        this.loginPassword.set('Password123!');
        break;
      case 'AUTHORITY':
        this.loginEmail.set('authority@aazhi.gov.in');
        this.loginPassword.set('Password123!');
        break;
      case 'ADMIN':
        this.loginEmail.set('admin@aazhi.gov.in');
        this.loginPassword.set('Password123!');
        break;
    }
  }

  updateEmail(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.loginEmail.set(target.value);
  }

  updatePassword(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.loginPassword.set(target.value);
  }

  submitLogin(): void {
    const email = this.loginEmail().trim();
    const password = this.loginPassword().trim();
    if (!email || !password) return;

    this.auth.login({ email, password }).subscribe({
      next: () => {
        this.closeLoginModal();
      },
      error: () => {
        // Error is set in auth.authError()
      }
    });
  }

  handleLogout(): void {
    this.auth.logout().subscribe();
  }
}
