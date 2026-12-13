import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { AuthService, UserDto } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  const mockUser: UserDto = {
    id: 'usr-dev-fisherman',
    email: 'fisherman@aazhi.gov.in',
    fullName: 'Murugan Selvam',
    role: 'FISHERMAN',
    preferredLanguage: 'ta'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [AuthService]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should initialize with unauthenticated state', () => {
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.userRole()).toBeNull();
    expect(service.isLoading()).toBe(false);
    expect(service.authError()).toBeNull();
  });

  it('should verify session and update state on success', () => {
    service.checkSession().subscribe(user => {
      expect(user).toEqual(mockUser);
    });

    const req = httpMock.expectOne('http://localhost:5000/api/v1/auth/me');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);

    req.flush({ success: true, data: { user: mockUser } });

    expect(service.currentUser()).toEqual(mockUser);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.userRole()).toBe('FISHERMAN');
  });

  it('should handle unauthenticated session check gracefully without crashing', () => {
    service.checkSession().subscribe(user => {
      expect(user).toBeNull();
    });

    const req = httpMock.expectOne('http://localhost:5000/api/v1/auth/me');
    req.flush({ error: { message: 'Authentication required' } }, { status: 401, statusText: 'Unauthorized' });

    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.userRole()).toBeNull();
  });

  it('should log in with credentials and update state', () => {
    service.login({ email: 'fisherman@aazhi.gov.in', password: 'Password123!' }).subscribe(user => {
      expect(user.role).toBe('FISHERMAN');
    });

    const req = httpMock.expectOne('http://localhost:5000/api/v1/auth/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    expect(req.request.body).toEqual({ email: 'fisherman@aazhi.gov.in', password: 'Password123!' });

    req.flush({ success: true, data: { user: mockUser }, message: 'Authenticated successfully' });

    expect(service.currentUser()).toEqual(mockUser);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.userRole()).toBe('FISHERMAN');
    expect(service.isLoading()).toBe(false);
    expect(service.authError()).toBeNull();
  });

  it('should set authError on login failure', () => {
    let errorCaught = false;
    service.login({ email: 'fisherman@aazhi.gov.in', password: 'WrongPassword' }).subscribe({
      next: () => {},
      error: () => {
        errorCaught = true;
      }
    });

    const req = httpMock.expectOne('http://localhost:5000/api/v1/auth/login');
    req.flush(
      { success: false, error: { message: 'Invalid email or password' } },
      { status: 401, statusText: 'Unauthorized' }
    );

    expect(errorCaught).toBe(true);
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.isLoading()).toBe(false);
  });

  it('should log out and reset state to anonymous', () => {
    // Pre-set authenticated state
    service.checkSession().subscribe();
    httpMock.expectOne('http://localhost:5000/api/v1/auth/me').flush({ success: true, data: { user: mockUser } });
    expect(service.isAuthenticated()).toBe(true);

    service.logout().subscribe();
    const logoutReq = httpMock.expectOne('http://localhost:5000/api/v1/auth/logout');
    expect(logoutReq.request.method).toBe('POST');
    logoutReq.flush({ success: true, message: 'Logged out successfully' });

    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(service.userRole()).toBeNull();
  });
});
