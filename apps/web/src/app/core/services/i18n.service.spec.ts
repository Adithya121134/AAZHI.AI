import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  let service: I18nService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(I18nService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should initialize with Tamil as the default coastal language', () => {
    expect(service.currentLanguage()).toBe('ta');
    expect(service.isTamil()).toBe(true);
  });

  it('should toggle language between Tamil and English', () => {
    service.toggleLanguage();
    expect(service.currentLanguage()).toBe('en');
    expect(service.isTamil()).toBe(false);

    service.toggleLanguage();
    expect(service.currentLanguage()).toBe('ta');
    expect(service.isTamil()).toBe(true);
  });

  it('should translate keys correctly for both languages', () => {
    service.setLanguage('en');
    expect(service.t('app.title')).toBe('AAZHI (ஆழி)');
    expect(service.t('nav.pfz')).toBe('Fishing Zones (PFZ)');
    expect(service.t('imbl.safe_status')).toContain('CLEAR OF BOUNDARY');

    service.setLanguage('ta');
    expect(service.t('app.title')).toBe('ஆழி (AAZHI)');
    expect(service.t('nav.pfz')).toBe('சாத்தியமான மீன்பிடி மண்டலங்கள்');
    expect(service.t('imbl.safe_status')).toContain('பாதுகாப்பான தொலைவில்');
  });

  it('should fallback to key if translation key does not exist', () => {
    expect(service.t('nonexistent.key')).toBe('nonexistent.key');
  });
});
