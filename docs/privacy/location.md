# Location Privacy Architecture & Safeguards (`docs/privacy/location.md`)

## 1. Legal & Regulatory Context

The Smart Campus Management Platform processes live GPS tracking data for school buses carrying minors across Bangladesh. Under the Bangladesh Information and Communication Technology (ICT) Act, Digital Security Act, and international child rights frameworks, real-time location data is classified as **High-Sensitivity Personal Data**. Improper exposure of minor transit patterns creates severe physical security, stalking, and harassment risks.

This document formalizes the privacy architecture, threat model, and data minimization invariants governing all location services in the platform.

---

## 2. Privacy Threat Model

| Threat Actor                  | Threat Vector                                                                            | System Countermeasure                                                                                                  |
| :---------------------------- | :--------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------- |
| **Inquisitive Guardian**      | Tracking bus after their child has dropped off to learn other children's home addresses. | **Alighting Suppression**: Coordinates are hidden immediately once student is marked `ALIGHTED`.                       |
| **Unauthorized Parent**       | Querying GPS coordinates of a classmate's bus route (IDOR).                              | **Strict Object-Level ACL**: Verifies `StudentGuardian` relation; returns 403 Forbidden.                               |
| **Rogue Driver**              | Tracking vehicle routes or supervisor movements outside shift.                           | **Driver Scope Restriction**: Drivers see only their assigned route while trip is scheduled or in progress.            |
| **External Tracker Spoofing** | Injecting fake coordinates to disguise bus hijacking or speeding.                        | **Per-Device HMAC Authentication**: Every GPS payload requires hardware secret, nonce, and timestamp skew $\le 5$ min. |
| **Data Harvest & Profiling**  | Aggregating months of minor transit trails to profile daily routines.                    | **Automated 7-Day Purge**: Raw breadcrumb trails are permanently purged after 7 days by scheduled workers.             |

---

## 3. Core Privacy Invariants

### 3.1 Principle of Least Privilege

1. **Guardians:**
   - Granted the `transport.track.child` permission.
   - Can query live location **only** for students linked to their user account via an active `StudentGuardian` record.
   - Never granted access to fleet overview maps (`transport.track.fleet`) or historical location trails.
2. **Drivers & Attendants:**
   - Granted the `transport.trip` permission.
   - Access is scoped strictly to trips where `trip.driverId` matches the driver's profile.
3. **Fleet Supervisors:**
   - Granted `transport.track.fleet` and `transport.manage`.
   - Authorized to view active fleet status for school logistics, emergency response, and safety verification.

### 3.2 Temporal Boundary Enforcement

A vehicle's location is accessible to guardians **strictly while all three conditions are satisfied**:

1. The student is actively assigned to the route (`TransportStudentAssignment.isActive = true`).
2. A trip on that route is actively underway (`TransportTrip.status = 'IN_PROGRESS'`).
3. Today's date matches the trip schedule (`tripDate = current_date`).

If a trip is `SCHEDULED`, `COMPLETED`, or `CANCELLED`, the tracking endpoint returns `trackingActive = false` and omits all coordinate and speed attributes.

### 3.3 Post-Alighting Coordinate Suppression

To prevent guardians from observing the home drop-off locations of other students who reside further along the bus route:

- When a student taps their card or is marked `ALIGHTED` at their stop, the system transitions their tracking state to `ALIGHTED`.
- In all subsequent polling or stream responses for that child:
  ```json
  {
    "trackingActive": false,
    "studentId": "...",
    "status": "ALIGHTED",
    "stopName": "Mirpur 10",
    "alightedAt": "2026-11-19T08:30:00.000Z",
    "message": "Child has safely alighted from the bus. Live tracking concluded."
  }
  ```
- **Zero Coordinates:** The `currentLatitude`, `currentLongitude`, and `currentSpeedKmh` properties are completely omitted from the response.

### 3.4 Zero Historical Trail Exposure

- `TransportLocationTrail` stores raw breadcrumb coordinates solely for safety investigation (e.g. reviewing route deviation or speeding incidents).
- Guardians and drivers cannot query historical trails under any circumstances. Any attempt to access `/transport/tracking/trail/:vehicleId` without administrative permissions is rejected with `403 Forbidden`.

### 3.5 Automated Data Retention & Erasure

- High-frequency GPS points degrade in operational value rapidly after a trip concludes.
- The `TransportRetentionService.cleanOldTrails` worker runs daily:
  - Deletes all records from `transport_location_trails` older than the tenant's configured `trailRetentionDays` (default: 7 days).
  - Deletes tracker nonces older than 24 hours.
  - Ensures compliance with data minimization mandates: no perpetual tracking data is stored on disk.

---

## 4. Hardware Tracker Security

- **No Shared Secrets:** Every GPS tracker hardware unit is provisioned with a unique 256-bit cryptographic secret generated using `crypto.randomBytes(32)`.
- **Encrypted at Rest:** Secrets are stored in `transport_trackers.secret_cipher` using AES-256-GCM. Plaintext secrets are displayed exactly once at registration.
- **HMAC Signatures:** Every batch packet must be signed using HMAC-SHA256 across `METHOD + PATH + TIMESTAMP + NONCE + BODY_HASH`.
- **Replay Protection:** Nonces are recorded in `transport_tracker_nonces` and rejected upon reuse.
- **Sanity Validation:**
  - Coordinates outside $[-90, 90]$ or $[-180, 180]$ are rejected.
  - Null Island $(0.0, 0.0)$ coordinates are rejected.
  - Speeds $> 140\text{ km/h}$ or $< 0$ are rejected.
