import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BoundaryPlaceholderComponent } from './boundary-placeholder.component';
import { I18nService } from '../../../core/services/i18n.service';

describe('BoundaryPlaceholderComponent', () => {
  let component: BoundaryPlaceholderComponent;
  let fixture: ComponentFixture<BoundaryPlaceholderComponent>;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [BoundaryPlaceholderComponent],
      providers: [
        provideRouter([]),
        I18nService
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BoundaryPlaceholderComponent);
    component = fixture.componentInstance;
    component.title = 'Marine Risk Assessment';
    component.subtitle = 'Multi-factor risk model';
    component.contractSchema = 'HazardAlert.json';
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create the boundary placeholder component', () => {
    expect(component).toBeTruthy();
  });

  it('should display feature title, subtitle, and contract schema badge', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.boundary-title')?.textContent).toContain('Marine Risk Assessment');
    expect(compiled.querySelector('.boundary-subtitle')?.textContent).toContain('Multi-factor risk model');
    expect(compiled.querySelector('.schema-badge')?.textContent).toContain('Contract: HazardAlert.json');
  });

  it('should clearly display honest non-operational boundary status badge in Tamil and English', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const badge = compiled.querySelector('.unimplemented-badge');
    expect(badge).toBeTruthy();
    // Default language is Tamil
    expect(badge?.textContent).toContain('செயல்பாட்டில் இல்லை');

    // Switch to English
    const i18n = TestBed.inject(I18nService);
    i18n.setLanguage('en');
    fixture.detectChanges();
    expect(badge?.textContent).toContain('NOT OPERATIONAL (PHASE 1/2 BOUNDARY)');
  });

  it('should render a return action link pointing to dashboard', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const returnLink = compiled.querySelector('.action-return-btn');
    expect(returnLink).toBeTruthy();
    expect(returnLink?.getAttribute('href')).toBe('/dashboard');
  });
});
