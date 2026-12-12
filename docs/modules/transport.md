# Transport Management Module (`backend/src/modules/transport`)

## 1. Overview & Architecture

The Transport Management module provides end-to-end fleet operations, hardware GPS tracking, safety alerting, student route/stop enrollment with tuition fee integration, and dual-direction boarding/alighting attendance with instant guardian notifications for Bangladeshi schools, colleges, and madrasas.

Because the system tracks school buses carrying minors, **location privacy and data minimization are core architectural invariants**:

- Guardians see **ONLY** their own enrolled child's bus.
- Live coordinates are transmitted **ONLY** while a trip is actively `IN_PROGRESS`.
- As soon as the child alights from the bus, live coordinate streaming is **immediately cut off**.
- Historical location trails are **never accessible** to parents or drivers.
- Location breadcrumbs are automatically purged after a configurable retention window (default: 7 days).

```
+-----------------------------------------------------------------------------------+
|                            PHYSICAL VEHICLE / GPS HARDWARE                        |
|                                                                                   |
|  +--------------------+       +---------------------------------------------+     |
|  | Hardware GPS       |       | Driver / Attendant Mobile App / RFID Tap   |     |
|  | Tracker (OBD/Wired)|       | * Boarding Tap (RFID/Barcode/Manual)        |     |
|  +---------+----------+       +----------------------+----------------------+     |
|            |                                         |                            |
|            | Outbound HTTPS                          | HTTPS Bearer JWT           |
|            | Headers: x-device-id,                   | (transport.trip)           |
|            | x-timestamp, x-nonce, x-signature       |                            |
|            v                                         v                            |
+-----------------------------------------------------------------------------------+
|                        SMART CAMPUS BACKEND PLATFORM                              |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  | backend/src/modules/transport                                               |  |
|  |                                                                             |  |
|  |  * TransportTrackerAuthGuard: HMAC-SHA256 verification, replay prevention   |  |
|  |  * GpsSanityValidator: Rejects Null Island (0,0) and impossible speeds      |  |
|  |  * TransportTripService: Lifecycle (Scheduled -> In Progress -> Completed) |  |
|  |  * Attendance & Notifications: Boarding/Alighting SMS dispatch in Bangla    |  |
|  |  * TransportLiveTrackingService: Strict guardian isolation & fuzzing       |  |
|  |  * TransportRetentionService: Scheduled 7-day breadcrumb auto-purge         |  |
|  |  * Vehicle Maintenance Alerts: Fitness & insurance expiry monitors          |  |
|  +-----------------------------------------------------------------------------+  |
|                                                                                   |
|  PostgreSQL (Forced RLS on routes, stops, vehicles, staff, assignments,           |
|               trips, attendances, trackers, nonces, trails, alerts, configs)      |
+-----------------------------------------------------------------------------------+
```

---

## 2. Fleet & Route Management

### 2.1 Routes & Ordered Stops

- Routes define geographical corridors (`startLocation` to `endLocation`) with a unique tenant-scoped code (e.g. `R-01`).
- Stops are ordered sequentially (`sequence: 1, 2, 3...`) with geocoded coordinates (`latitude`, `longitude`), target pickup/drop times, and geofence radii (default 100m).
- Stops cannot be deleted if active students are assigned to them.

### 2.2 Vehicles & Document Expiry Alerts

Vehicles record capacity, vehicle type (`BUS`, `MINIBUS`, `MICROBUS`, `VAN`), and compliance dates:

- `fitnessExpiryDate`: Mandatory BRTA fitness certification.
- `insuranceExpiryDate`: Commercial vehicle insurance coverage.
- `taxTokenExpiryDate`: Annual road tax token.
- **Automated Alerts:** The system inspects expiry dates and triggers alerts for documents that are expired or expiring within 30 days (`GET /transport/vehicles/alerts/documents`).

### 2.3 Drivers & Helpers (Encrypted Documents)

- Personal identity and background documents are classified as sensitive personal data.
- Fields `nidCipher`, `drivingLicenseCipher`, `policeVerificationCipher`, and `medicalCertificateCipher` are encrypted at application level using AES-256-GCM (`CipherService`).
- Driver accounts can be linked to platform user accounts (`userId`) to restrict driver logins strictly to their assigned routes and trips.

### 2.4 Student Transport Assignments & Fee Link

- Students enroll on routes with specified `pickupStopId`, optional `dropStopId`, and travel direction (`ROUND_TRIP`, `PICKUP_ONLY`, `DROP_ONLY`).
- Stores `monthlyFeeMinorUnits` in integer minor units (poisha).
- Integrates with the `fee-structure` module via `TransportPublicService.getStudentTransportAssignment` for automatic tuition invoice generation.

---

## 3. Trip Management & Attendance Notifications

### 3.1 Trip Lifecycle

Trips operate under dual-control state transitions:

1. `SCHEDULED`: Planned route trip for a given date.
2. `IN_PROGRESS`: Started by the driver or fleet supervisor (`POST /transport/trips/:id/start`). Sets `startedAt = now()`. Drivers can only start trips assigned to them.
3. `COMPLETED`: Concluded at the school or final drop stop (`POST /transport/trips/:id/complete`).
4. `CANCELLED`: Cancelled due to weather, strike, or vehicle failure.

### 3.2 Boarding & Alighting Attendance

When a student taps their RFID card, scans their ID barcode, or is checked off manually:

- Event recorded: `BOARDED`, `ALIGHTED`, `MISSED`, or `ABSENT`.
- Timestamped to the second with the recording stop ID.
- If enabled in `TransportConfig`, dispatches an automated SMS alert to the child's primary guardian via `NotificationsPublicService`:
  > _"আপনার সন্তান [নাম] বাসে উঠেছে (সময়: ০৭:১৫ AM, স্টপ: মিরপুর ১০, বাস: ঢাকা মেট্রো চ ১১-২২৩৩)।"_
  > _"আপনার সন্তান [নাম] বাস থেকে নেমেছে (সময়: ০২:৩০ PM, স্টপ: স্কুল মেইন গেট, বাস: ঢাকা মেট্রো চ ১১-২২৩৩)।"_

---

## 4. Hardware GPS Ingestion & Security

Hardware GPS trackers communicate directly with `POST /transport/trackers/ingest`:

### 4.1 Request Authentication (Per-Device HMAC)

Ingestion requires 5 cryptographic headers:

- `x-device-id`: UUID of the tracker.
- `x-tenant-id`: Tenant UUID.
- `x-timestamp`: Unix timestamp or ISO date (max allowable clock skew: $\le 5$ minutes).
- `x-nonce`: Cryptographic nonce (checked against `TransportTrackerNonce` to prevent replay attacks).
- `x-signature`: HMAC-SHA256 signature calculated over:
  $$\text{CANONICAL} = \text{METHOD} + \text{"\textbackslash n"} + \text{PATH} + \text{"\textbackslash n"} + \text{TIMESTAMP} + \text{"\textbackslash n"} + \text{NONCE} + \text{"\textbackslash n"} + \text{BODY\_HASH}$$

### 4.2 Data Sanity & Anti-Spoofing

Incoming points undergo strict schema validation:

- **Null Island Rejection:** Points with $(0.0, 0.0)$ coordinates are rejected immediately.
- **Earthly Bounds:** Latitude $[-90, 90]$, Longitude $[-180, 180]$.
- **Speed Limits:** Speeds $< 0$ or $> 140\text{ km/h}$ are rejected as physically impossible for school transport.
- **Speeding Alert:** If $\text{speed} > \text{config.maxSpeedKmh}$ (default $60\text{ km/h}$), a `SPEEDING` alert is created automatically in `TransportAlert`.

---

## 5. Privacy & Location Minimization

### 5.1 Guardian Child Isolation

- A logged-in guardian can only query `GET /transport/tracking/child/:studentId`.
- The system verifies `StudentGuardian` ownership: querying any student not related to the guardian returns `403 Forbidden`.
- If no trip is `IN_PROGRESS`, the endpoint returns `{ trackingActive: false }` with zero coordinates.
- **Alighting Coordinate Suppression:** As soon as the child's attendance record is marked `ALIGHTED`, the system conceals all latitude/longitude coordinates and speed, returning only `{ trackingActive: false, status: 'ALIGHTED', alightedAt, stopName }`. This guarantees that guardians cannot track the bus to subsequent stops where other children reside.

### 5.2 Zero Historical Trail Exposure

- `TransportLocationTrail` stores breadcrumbs solely for safety incident audits and route deviation monitoring.
- Guardians and drivers are strictly denied access to historical trails (`403 Forbidden`). Only fleet supervisors with `transport.manage` can inspect breadcrumb trails.

### 5.3 Scheduled Retention Worker

- Location breadcrumbs are automatically deleted after the tenant-configured retention window (default: 7 days) via `TransportRetentionService.cleanOldTrails`.
- Nonce records older than 24 hours are purged concurrently.

---

## 6. REST API & Permissions

| Method | Endpoint                               | Permission              | Description                                  |
| :----- | :------------------------------------- | :---------------------- | :------------------------------------------- |
| `POST` | `/transport/routes`                    | `transport.manage`      | Create transport route                       |
| `GET`  | `/transport/routes`                    | `transport.read`        | List routes with stops and counts            |
| `POST` | `/transport/routes/:id/stops`          | `transport.manage`      | Add sequenced stop to route                  |
| `POST` | `/transport/vehicles`                  | `transport.manage`      | Register fleet vehicle                       |
| `GET`  | `/transport/vehicles/alerts/documents` | `transport.read`        | Check fitness & insurance expiry alerts      |
| `POST` | `/transport/staff`                     | `transport.manage`      | Add driver/helper (Documents encrypted)      |
| `POST` | `/transport/assignments`               | `transport.manage`      | Assign student to route, stop, and fee       |
| `POST` | `/transport/trips`                     | `transport.manage`      | Schedule a morning/afternoon trip            |
| `POST` | `/transport/trips/:id/start`           | `transport.trip`        | Start trip (Driver/Supervisor)               |
| `POST` | `/transport/trips/:id/complete`        | `transport.trip`        | Conclude trip                                |
| `POST` | `/transport/attendance`                | `transport.trip`        | Record boarding/alighting & trigger SMS      |
| `POST` | `/transport/trackers/ingest`           | _Hardware HMAC_         | Ingest real-time GPS coordinates             |
| `POST` | `/transport/trackers/register`         | `transport.manage`      | Register GPS tracker and display secret once |
| `GET`  | `/transport/tracking/child/:studentId` | `transport.track.child` | Guardian live tracking (Privacy-protected)   |
| `GET`  | `/transport/tracking/fleet`            | `transport.track.fleet` | Supervisor live fleet map                    |
| `GET`  | `/transport/tracking/trail/:vehicleId` | `transport.manage`      | Historical trail audit (Staff only)          |
| `POST` | `/transport/retention/clean`           | `transport.manage`      | Trigger 7-day trail retention cleanup        |
| `GET`  | `/transport/config`                    | `transport.read`        | Fetch safety speed & notification config     |
| `PUT`  | `/transport/config`                    | `transport.manage`      | Update safety & guardian notification config |

List endpoints (`/transport/routes`, `/vehicles`, `/staff`, `/assignments`, `/trips`) enforce bounded pagination (`page`, `limit <= 100`, search `q`). All responses pass through `serializeTransportPayload` to convert Prisma `BigInt`/`Decimal` values and strip internal ciphertext fields (`secretCipher`, `nidCipher`, etc.). Non-manager `listStaff` callers receive `null` for decrypted document fields, and `GUARDIAN` assignment queries are strictly scoped to their linked children.

---

## 7. Frontend Architecture (`frontend/src/app/(dashboard)/dashboard/transport`)

- `page.tsx`: Container coordinating live transport APIs, filters, notifications, and PeopleDesk `#2E7D32`/`#EDF7EE` + `rounded-none` tabs.
- `_components/types.ts`: Shared TypeScript contracts, paginated helpers, and BDT formatting.
- `_components/TransportSummaryCards.tsx`: Live KPI cards for routes, student riders, fleet vehicles/expiry alerts, transport staff, and active trips.
- `_components/TransportRoutesTab.tsx`: Route creation, GPS stop creation, searchable route cards with ordered stops and stop removal (`DELETE /transport/stops/:id`).
- `_components/TransportFleetTab.tsx`: Document expiry alert cards, vehicle registration, searchable vehicles directory, driver/helper registration, and staff directory.
- `_components/TransportTripsTab.tsx`: Student bus assignment, daily trip scheduler, trip start/complete controls, boarding/alighting attendance recording, and rider table.
- `_components/TransportSettingsTab.tsx`: Supervisor live fleet GPS table and speed/notification policy settings.
