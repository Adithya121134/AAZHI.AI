# AAZHI (ஆழி) — Marine Command Web Application (`apps/web`)

**Agentic Marine Intelligence & Safety Platform**  
**Smart India Hackathon 2026 — Problem Statement: SIH26176 (Space Technology)**  
**Frontend Architecture:** Angular 22 (Standalone Components + Signals) + Leaflet GIS + Dark Glassmorphism CSS + Vitest

---

## 1. Overview & Architectural Role

`apps/web` is the primary operational interface for AAZHI. It delivers a desktop-first, highly responsive maritime command interface tailored for coastal fishermen, vessel operators, port authorities, and maritime safety coordinators across Tamil Nadu and southern India.

### Core Principles
1. **Marine GIS as Primary Operational Canvas:** Interactive Leaflet GIS viewport centered on the Palk Strait and Gulf of Mannar (`[9.20, 79.25]`).
2. **Glassmorphism Aesthetic System:** Abyssal deep navy (`#050b14`), translucent glass panels (`backdrop-filter: blur(16px)`), restrained cyan luminescence (`#00f2fe`), and fine sea-glass borders.
3. **Bilingual by Default (Tamil & English):** Default Tamil interface (`'ta'`) for coastal communities with one-click toggle to English (`'en'`), persistent across sessions via `localStorage`.
4. **Honest Data Presentation:** Explicitly labeled sample fixtures and authoritative treaty lines. Zero fabricated live telemetry, simulated tool calls, or uncalibrated catch guarantees.
5. **Secure Authentication & RBAC Integration (Phase 3):**
   - Direct integration with API Gateway via `AuthService` using Angular Signals.
   - HttpOnly cookie-based session verification with `withCredentials: true`.
   - Dynamic user badge displaying active role (`FISHERMAN`, `RESEARCHER`, `AUTHORITY`, `ADMIN`) with role-specific styling.
   - Glassmorphic login modal with quick-select role presets for rapid evaluator testing.
   - Client-side route protection with `roleGuard`.
   - Zero credentials or tokens stored in `localStorage`.
6. **Real-Time Marine Conditions & Data Provenance (Phase 4):**
   - Interactive live oceanographic layer displaying ECMWF wave vectors and Copernicus ocean currents via Open-Meteo Marine API.
   - Dynamic data freshness status badge (`LIVE (Open-Meteo / ECMWF)`, `CACHED (INCOIS Advisory Archive)`, `DEMO / VERIFIED FIXTURE`).
   - Signal-driven state architecture (`marineObservations`, `marineFreshness`, `isMarineLoading`).
   - Clickable interactive condition pins with detailed wave height, period, direction, current velocity, direction, and licensing attribution popups.

---

## 2. Directory Structure

```
apps/web/src/
├── app/
│   ├── app.config.ts                  # provideZonelessChangeDetection, provideRouter, provideHttpClient
│   ├── app.routes.ts                  # All 13 platform module routes & contract metadata
│   ├── app.ts                         # App shell controller (API health, auth modal, signals)
│   ├── app.html                       # Top bar, status badge, user badge, bilingual switcher, nav bar, modal
│   ├── app.css                        # Glassmorphism shell styling, brand badge, user badge, modal styling
│   ├── core/
│   │   ├── fixtures/
│   │   │   └── marine-fixtures.ts     # Authoritative IMBL treaty coords, sample PFZ, vessels, hazards
│   │   ├── guards/
│   │   │   └── auth.guard.ts          # roleGuard for RBAC route protection
│   │   └── services/
│   │       ├── api-client.service.ts  # Typed Angular HttpClient service connecting to Node.js gateway
│   │       ├── auth.service.ts        # Signal-based authentication & session state management
│   │       └── i18n.service.ts        # Bilingual dictionary, Angular signals, language toggle
│   ├── features/
│   │   ├── command-center/            # Command Center integrating map + collapsible intelligence drawer
│   │   ├── marine-map/                # Leaflet GIS canvas, layer controls, coordinate tracker, legend
│   │   └── intelligence-panel/        # 6-tab drawer: PFZ, Conditions, Vessels, Hazards/IMBL, Agents, Evidence
│   └── shared/
│       ├── components/
│       │   └── boundary-placeholder/  # Honest coming-soon / unavailable placeholder component
│       └── pipes/
│           └── translate.pipe.ts      # Pure pipe for {{ 'key' | t }}
├── styles.css                         # CSS design tokens, typography, dark Leaflet popups, accessibility
└── main.ts                            # Application bootstrap
```

---

## 3. Development & Testing Commands

```powershell
# Start Angular development server on port 4200
npm --workspace=apps/web run start -- --host 0.0.0.0 --port 4200

# Run Angular unit test suites with Vitest (40 tests passing across 7 files)
npm --workspace=apps/web run test -- --watch=false

# Build production bundle
npm --workspace=apps/web run build
```

---

## 4. Test Coverage Summary (40 Tests Passing)
- `src/app/core/services/i18n.service.spec.ts` (4 tests) — Language switching and fallback logic.
- `src/app/core/services/auth.service.spec.ts` (6 tests) — Login, session validation, logout, error states.
- `src/app/core/guards/auth.guard.spec.ts` (3 tests) — RBAC route protection and redirection.
- `src/app/shared/components/boundary-placeholder/boundary-placeholder.component.spec.ts` (4 tests) — Placeholder rendering and contract linking.
- `src/app/features/intelligence-panel/intelligence-panel.component.spec.ts` (10 tests) — Multi-tab drawer switching, evidence details.
- `src/app/features/marine-map/marine-map.component.spec.ts` (5 tests) — Leaflet canvas initialization and layer rendering.
- `src/app/app.spec.ts` (8 tests) — Shell layout, brand title, language toggle, login modal trigger, user badge.
