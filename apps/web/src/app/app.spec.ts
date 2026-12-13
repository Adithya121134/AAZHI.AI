import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { App } from './app';
import { ApiClientService } from './core/services/api-client.service';
import { I18nService } from './core/services/i18n.service';
import { AuthService, UserRole, UserProfile } from './core/services/auth.service';

describe('App', () => {
  const isConnectedSig = signal(true);
  const statusSig = signal('Gateway Connected');

  const mockApiClient = {
    isConnected: isConnectedSig,
    serviceStatus: statusSig,
    checkGatewayHealth: () => of({ status: 'healthy', service: 'aazhi-api-gateway', uptimeSeconds: 10 }),
    fetchSystemInfo: () => of({ application: 'AAZHI', version: '1.0.0', apiVersion: 'v1', capabilities: {} })
  };

  const currentUserSig = signal<UserProfile | null>(null);
  const isAuthenticatedSig = signal<boolean>(false);
  const userRoleSig = signal<UserRole | null>(null);
  const isLoadingSig = signal<boolean>(false);
  const authErrorSig = signal<string | null>(null);

  const mockAuthService = {
    currentUser: currentUserSig,
    isAuthenticated: isAuthenticatedSig,
    userRole: userRoleSig,
    isLoading: isLoadingSig,
    authError: authErrorSig,
    checkSession: () => of(currentUserSig()),
    login: () => {
      currentUserSig.set({
        id: 'usr-dev-fisherman',
        email: 'fisherman@aazhi.gov.in',
        fullName: 'Murugan Selvam',
        role: 'FISHERMAN',
        preferredLanguage: 'ta',
        lastLoginAt: new Date().toISOString()
      });
      isAuthenticatedSig.set(true);
      userRoleSig.set('FISHERMAN');
      return of({ success: true, user: currentUserSig()! });
    },
    logout: () => {
      currentUserSig.set(null);
      isAuthenticatedSig.set(false);
      userRoleSig.set(null);
      return of(undefined);
    },
    clearError: () => authErrorSig.set(null)
  };

  beforeEach(async () => {
    localStorage.clear();
    isConnectedSig.set(true);
    statusSig.set('Gateway Connected');
    currentUserSig.set(null);
    isAuthenticatedSig.set(false);
    userRoleSig.set(null);
    isLoadingSig.set(false);
    authErrorSig.set(null);

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([]),
        { provide: ApiClientService, useValue: mockApiClient },
        { provide: AuthService, useValue: mockAuthService },
        I18nService
      ]
    }).compileComponents();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create the app shell component', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render the AAZHI platform brand title in Tamil by default', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand-title')?.textContent).toContain('ஆழி (AAZHI)');
  });

  it('should toggle language from Tamil to English when clicked', async () => {
    const fixture = TestBed.createComponent(App);
    const i18n = TestBed.inject(I18nService);
    fixture.detectChanges();

    const langBtn = fixture.nativeElement.querySelector('.lang-switch-btn') as HTMLButtonElement;
    langBtn.click();
    fixture.detectChanges();

    expect(i18n.currentLanguage()).toBe('en');
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.brand-title')?.textContent).toContain('AAZHI (ஆழி)');
  });

  it('should render all 13 navigation links for core feature boundaries', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const navItems = compiled.querySelectorAll('.nav-item');
    expect(navItems.length).toBe(13);
  });

  it('should display the online connection status pill when connected', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();
    const statusPill = fixture.nativeElement.querySelector('.status-indicator');
    expect(statusPill.classList.contains('online')).toBe(true);
    expect(statusPill.textContent).toContain('Gateway Connected');
  });

  it('should display the offline/local standalone mode pill when backend is disconnected', async () => {
    isConnectedSig.set(false);
    statusSig.set('Local Standalone Mode');

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const statusPill = fixture.nativeElement.querySelector('.status-indicator');
    expect(statusPill.classList.contains('offline')).toBe(true);
    expect(statusPill.textContent).toContain('Local Standalone Mode');
  });

  it('should show the Sign In button when unauthenticated and open login modal on click', async () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();

    const loginBtn = fixture.nativeElement.querySelector('.login-btn') as HTMLButtonElement;
    expect(loginBtn).toBeTruthy();
    expect(app.loginModalOpen()).toBe(false);

    loginBtn.click();
    fixture.detectChanges();
    expect(app.loginModalOpen()).toBe(true);
    expect(fixture.nativeElement.querySelector('.modal-card')).toBeTruthy();
  });

  it('should display user badge with role when authenticated', async () => {
    currentUserSig.set({
      id: 'usr-dev-fisherman',
      email: 'fisherman@aazhi.gov.in',
      fullName: 'Murugan Selvam',
      role: 'FISHERMAN',
      preferredLanguage: 'ta',
      lastLoginAt: new Date().toISOString()
    });
    isAuthenticatedSig.set(true);
    userRoleSig.set('FISHERMAN');

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const userBadge = fixture.nativeElement.querySelector('.user-badge');
    expect(userBadge).toBeTruthy();
    expect(userBadge.getAttribute('data-role')).toBe('FISHERMAN');
    expect(fixture.nativeElement.querySelector('.user-name')?.textContent).toContain('Murugan Selvam');
  });
});

