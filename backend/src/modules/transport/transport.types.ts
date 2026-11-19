import type {
  TransportVehicleType,
  TransportVehicleStatus,
  TransportStaffType,
  TransportTripDirection,
  TransportTripType,
  TransportTripStatus,
  TransportAttendanceEvent,
  TransportScanMethod,
  TransportTrackerStatus,
  TransportAlertType,
  TransportAlertSeverity,
} from '@prisma/client';

export type {
  TransportVehicleType,
  TransportVehicleStatus,
  TransportStaffType,
  TransportTripDirection,
  TransportTripType,
  TransportTripStatus,
  TransportAttendanceEvent,
  TransportScanMethod,
  TransportTrackerStatus,
  TransportAlertType,
  TransportAlertSeverity,
};

export interface DecryptedTransportStaff {
  id: string;
  tenantId: string;
  userId: string | null;
  type: TransportStaffType;
  name: string;
  nameBn: string | null;
  phone: string;
  licenseNumber: string | null;
  licenseExpiryDate: Date | null;
  nidNumber?: string | null;
  drivingLicenseNumber?: string | null;
  policeVerificationRef?: string | null;
  medicalCertificateRef?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface GuardianLiveTrackingView {
  trackingActive: boolean;
  studentId: string;
  studentName: string;
  status: 'NOT_STARTED' | 'EN_ROUTE' | 'ALIGHTED' | 'COMPLETED' | 'ABSENT';
  tripId?: string;
  tripType?: TransportTripType;
  routeId?: string;
  routeName?: string;
  stopName?: string;
  pickupTime?: string | null;
  dropTime?: string | null;
  busRegistrationNumber?: string;
  driverName?: string;
  driverPhone?: string;
  // Coordinates are strictly provided ONLY when EN_ROUTE (before child alights)
  currentLatitude?: number | null;
  currentLongitude?: number | null;
  currentSpeedKmh?: number | null;
  lastPingAt?: Date | null;
  alightedAt?: Date | null;
  message?: string;
}

export interface FleetVehicleTrackingView {
  vehicleId: string;
  registrationNumber: string;
  vehicleType: TransportVehicleType;
  status: TransportVehicleStatus;
  activeTripId: string | null;
  routeId: string | null;
  routeName: string | null;
  driverName: string | null;
  currentLatitude: number | null;
  currentLongitude: number | null;
  currentSpeedKmh: number | null;
  lastPingAt: Date | null;
}

export interface VehicleDocumentAlert {
  vehicleId: string;
  registrationNumber: string;
  alertType:
    | 'FITNESS_EXPIRED'
    | 'FITNESS_EXPIRING_SOON'
    | 'INSURANCE_EXPIRED'
    | 'INSURANCE_EXPIRING_SOON'
    | 'TAX_EXPIRED';
  expiryDate: Date;
  daysRemaining: number;
}
