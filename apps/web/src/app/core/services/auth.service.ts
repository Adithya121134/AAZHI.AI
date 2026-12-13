import { Injectable, signal, computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, tap, catchError, map } from 'rxjs';

export type UserRole = 'FISHERMAN' | 'RESEARCHER' | 'AUTHORITY' | 'ADMIN';

export interface UserDto {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  preferredLanguage: string;
  maskedPhone?: string;
  lastLoginAt?: string | null;
  createdAt?: string;
}

export type UserProfile = UserDto;

export interface AuthResponse {
  success: boolean;
  data: {
    token?: string;
    user: UserDto;
    expiresAt?: string;
  };
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = 'http://localhost:5000/api/v1/auth';

  // State managed via Angular Signals
  readonly currentUser = signal<UserDto | null>(null);
  readonly isAuthenticated = computed(() => this.currentUser() !== null);
  readonly userRole = computed(() => this.currentUser()?.role || null);
  readonly authLoading = signal<boolean>(false);
  readonly isLoading = computed(() => this.authLoading());
  readonly authError = signal<string | null>(null);

  /**
   * Check active server session on application startup via HttpOnly cookie
   */
  checkSession(): Observable<UserDto | null> {
    this.authLoading.set(true);
    return this.http.get<{ success: boolean; data: { user: UserDto } }>(`${this.baseUrl}/me`, {
      withCredentials: true,
    }).pipe(
      map(res => {
        this.currentUser.set(res.data.user);
        this.authLoading.set(false);
        this.authError.set(null);
        return res.data.user;
      }),
      catchError(() => {
        // Unauthenticated or session expired
        this.currentUser.set(null);
        this.authLoading.set(false);
        return of(null);
      })
    );
  }

  /**
   * Authenticate credentials and establish server-side HttpOnly session
   */
  login(credentials: { email: string; password: string }): Observable<UserDto> {
    this.authLoading.set(true);
    this.authError.set(null);

    return this.http.post<AuthResponse>(`${this.baseUrl}/login`, credentials, {
      withCredentials: true,
    }).pipe(
      map(res => {
        const user = res.data.user;
        this.currentUser.set(user);
        this.authLoading.set(false);
        this.authError.set(null);
        return user;
      }),
      catchError((err) => {
        this.authLoading.set(false);
        const errMsg = err.error?.error?.message || err.message || 'Authentication failed. Please verify credentials.';
        this.authError.set(errMsg);
        throw new Error(errMsg);
      })
    );
  }

  /**
   * Terminate active server session and clear cookies
   */
  logout(): Observable<void> {
    this.authLoading.set(true);
    return this.http.post<any>(`${this.baseUrl}/logout`, {}, {
      withCredentials: true,
    }).pipe(
      map(() => {
        this.currentUser.set(null);
        this.authLoading.set(false);
        this.authError.set(null);
      }),
      catchError(() => {
        // Even if server request fails, clear local user state
        this.currentUser.set(null);
        this.authLoading.set(false);
        return of(void 0);
      })
    );
  }

  clearError(): void {
    this.authError.set(null);
  }
}
