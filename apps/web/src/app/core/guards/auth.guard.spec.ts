import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { signal } from '@angular/core';
import { roleGuard } from './auth.guard';
import { AuthService, UserRole, UserDto } from '../services/auth.service';

describe('roleGuard', () => {
  let navigatedTo: string[] = [];
  const currentUserSig = signal<UserDto | null>(null);

  const mockRouter = {
    navigate: (commands: any[]) => {
      navigatedTo.push(commands[0]);
      return Promise.resolve(true);
    }
  };

  const mockAuthService = {
    currentUser: currentUserSig,
    isAuthenticated: () => !!currentUserSig(),
    userRole: () => currentUserSig()?.role ?? null
  };

  beforeEach(() => {
    currentUserSig.set(null);
    navigatedTo = [];

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: Router, useValue: mockRouter }
      ]
    });
  });

  it('should redirect unauthenticated users to /dashboard and return false', () => {
    currentUserSig.set(null);

    const guard = roleGuard('ADMIN');
    const result = TestBed.runInInjectionContext(() => guard({} as any, {} as any));

    expect(result).toBe(false);
    expect(navigatedTo).toContain('/dashboard');
  });

  it('should allow users with the required role', () => {
    currentUserSig.set({
      id: 'usr-admin-1',
      email: 'admin@aazhi.gov.in',
      fullName: 'System Admin',
      role: 'ADMIN',
      preferredLanguage: 'ta'
    });

    const guard = roleGuard('ADMIN', 'AUTHORITY');
    const result = TestBed.runInInjectionContext(() => guard({} as any, {} as any));

    expect(result).toBe(true);
    expect(navigatedTo.length).toBe(0);
  });

  it('should reject users lacking the required role and redirect to /dashboard', () => {
    currentUserSig.set({
      id: 'usr-fisher-1',
      email: 'fisherman@aazhi.gov.in',
      fullName: 'Fisherman',
      role: 'FISHERMAN',
      preferredLanguage: 'ta'
    });

    const guard = roleGuard('ADMIN');
    const result = TestBed.runInInjectionContext(() => guard({} as any, {} as any));

    expect(result).toBe(false);
    expect(navigatedTo).toContain('/dashboard');
  });
});
