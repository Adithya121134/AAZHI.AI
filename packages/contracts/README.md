# AAZHI Domain Contracts & Shared Schemas (`packages/contracts`)

This package provides versioned, authoritative OpenAPI 3.1 specifications and JSON Schemas (Draft 2020-12) defining the contract boundaries between:
- Angular Web Client (`apps/web`)
- Node.js API Gateway (`services/api`)
- Python AI & Analytics Service (`services/ai`)

## Domain Schemas
1. **`MarineObservation.json`**: Earth Observation satellite raster, gridded, or in-situ oceanographic observations (SST, chlorophyll-a, currents).
2. **`PFZCandidate.json`**: Potential Fishing Zone suitability polygons with evidence references, confidence scores, and limitations.
3. **`VesselActivityObservation.json`**: Anonymized vessel telemetry positions with speed, course, and gap metrics.
4. **`VesselActivityCell.json`**: Spatiotemporal aggregation cell with dwell time, vessel count, and fishing-like behavior indicators.
5. **`HazardAlert.json`**: High waves, gale winds, cyclone cones, and proximity alerts.
6. **`MaritimeBoundary.json`**: Authoritative international treaties and Marine Protected Area boundaries.
7. **`BoundaryProximityAlert.json`**: Real-time geodesic boundary proximity warnings.
8. **`RoutePlan.json`**: Mission waypoints, distance, ETA, and risk evaluation.
9. **`AgentRun.json`**: Multi-agent execution traces, tool calls, and evidence verification logs.
10. **`SMSMessage.json`**: Bidirectional SMS payload tracking (inbound command / outbound emergency alert).

## Schema Evolution Rules
- All schema changes must maintain backward compatibility within minor versions (`v1.x`).
- Breaking changes require a new major version directory (`v2/`).
- Fields must never contain plain-text passwords, private keys, or unmasked PII.
