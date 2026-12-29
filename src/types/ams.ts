/**
 * Core domain types & DTOs for AssetFlow AMS.
 * Matches Sumedh's Spring Boot REST API contract, Suhas's screens, and Shyam's lifecycle workflows.
 */

export type UserRole = 'ADMIN' | 'COORDINATOR' | 'APPROVER' | 'EMPLOYEE';

export const ASSET_STATUSES = [
  'Available',
  'Allocated',
  'Under Maintenance',
  'Retired',
  'Lost',
] as const;
export type AssetStatus = (typeof ASSET_STATUSES)[number];

export const ASSET_CONDITIONS = [
  'New',
  'Good',
  'Fair',
  'Damaged',
  'Beyond Repair',
] as const;
export type AssetCondition = (typeof ASSET_CONDITIONS)[number];

export type RequestType = 'TRANSFER' | 'DISPOSAL';
export type RequestStatus = 'Pending' | 'Approved' | 'Rejected';

export type AssetEventType =
  | 'REGISTERED'
  | 'UPDATED'
  | 'ALLOCATED'
  | 'ACKNOWLEDGED'
  | 'RETURNED'
  | 'TRANSFER_REQUESTED'
  | 'TRANSFER_APPROVED'
  | 'TRANSFER_REJECTED'
  | 'MAINTENANCE_STARTED'
  | 'MAINTENANCE_UPDATED'
  | 'MAINTENANCE_COMPLETED'
  | 'DISPOSAL_REQUESTED'
  | 'DISPOSAL_APPROVED'
  | 'DISPOSAL_REJECTED'
  | 'MARKED_LOST'
  | 'MARKED_FOUND';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  title: string;
  avatarInitials: string;
}

export interface AuthSession {
  token: string;
  user: User;
  expiresAt: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface Location {
  id: string;
  name: string;
  building: string;
  city: string;
  description: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeProfile {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  department: string;
  locationId: string;
}

export interface Asset {
  id: string;
  assetTag: string;        // Company unique ID e.g. LAP-0001
  serialNumber: string;    // Manufacturer unique ID
  categoryId: string;
  make: string;
  model: string;
  locationId: string;
  purchaseDate: string;    // YYYY-MM-DD
  warrantyEndDate: string; // YYYY-MM-DD
  condition: AssetCondition;
  status: AssetStatus;
  currentCustodianId: string | null;
  currentAllocationId: string | null;
  notes?: string;
  qrRef: string;           // Stable non-sensitive reference ONLY (never PII)
  createdAt: string;
  updatedAt: string;
}

export interface AssetEnriched extends Asset {
  categoryName: string;
  locationName: string;
  custodianName: string | null;
  custodianEmail: string | null;
  pendingRequest: ApprovalRequest | null;
}

export interface Allocation {
  id: string;
  assetId: string;
  employeeId: string;
  coordinatorId: string;
  issueDate: string;          // YYYY-MM-DD
  expectedReturnDate: string; // YYYY-MM-DD
  actualReturnDate: string | null;
  acknowledgementStatus: 'Waiting for acknowledgement' | 'Acknowledged';
  acknowledgedAt: string | null;
  acknowledgedByName: string | null;
  notes?: string;
  status: 'Active' | 'Returned' | 'Closed (Lost)';
  createdAt: string;
}

export interface ReturnRecord {
  id: string;
  allocationId: string;
  assetId: string;
  coordinatorId: string;
  returnDate: string;
  condition: AssetCondition;
  resultingStatus: AssetStatus;
  notes: string;
  createdAt: string;
}

export interface MaintenanceRecord {
  id: string;
  assetId: string;
  issueDescription: string;
  serviceDate: string; // YYYY-MM-DD
  vendorRef?: string;  // Optional vendor / ticket reference
  cost?: number | null; // Optional repair cost
  completed: boolean;
  completedAt: string | null;
  resolutionNotes?: string;
  reportedById: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalRequest {
  id: string;
  type: RequestType;
  assetId: string;
  requestedById: string;
  requestedAt: string;
  status: RequestStatus;
  // Transfer-specific
  sourceLocationId?: string;
  destinationLocationId?: string;
  // Disposal-specific
  reason?: string;
  // Approver decision
  approverId?: string | null;
  decidedAt?: string | null;
  approverComment?: string | null;
}

export interface LostReport {
  id: string;
  assetId: string;
  markedLostById: string;
  markedLostAt: string;
  lostNote: string;
  closedAllocationId: string | null;
  foundAt: string | null;
  foundById: string | null;
  foundResultingStatus: 'Available' | 'Under Maintenance' | null;
  foundNote: string | null;
}

export interface AssetEvent {
  id: string;
  assetId: string;
  type: AssetEventType;
  summary: string;
  details: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  timestamp: string;
}

export interface AssetFilterParams {
  search?: string;
  categoryId?: string;
  locationId?: string;
  status?: AssetStatus | '';
  condition?: AssetCondition | '';
  employeeId?: string;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  queryTimeMs: number;
}

export interface DashboardSummary {
  totalAssets: number;
  byStatus: Record<AssetStatus, number>;
  byLocation: Array<{ locationId: string; locationName: string; count: number; availableCount: number }>;
  byCategory: Array<{ categoryId: string; categoryName: string; count: number }>;
  pendingApprovalsCount: number;
  pendingTransfersCount: number;
  pendingDisposalsCount: number;
  overdueAllocationsCount: number;
  awaitingAckCount: number;
  recentEvents: Array<AssetEvent & { assetTag: string; model: string }>;
  reconciled: boolean;
  sumOfStatusCounts: number;
}

export interface ApiErrorPayload {
  status: number;
  code: string;
  message: string;
  fieldErrors?: Record<string, string>;
  timestamp?: string;
}

export type SimulatedFault =
  | 'none'
  | '401_UNAUTHORIZED'
  | '403_FORBIDDEN'
  | '404_NOT_FOUND'
  | '409_CONFLICT'
  | '500_SERVER_ERROR'
  | 'TIMEOUT'
  | 'NETWORK_OFFLINE';

export interface E2ETestCase {
  id: string;
  title: string;
  where: string;
  expected: string;
  status: 'Pass' | 'Fail' | 'Not run yet';
  severity?: 'Critical' | 'High' | 'Medium' | 'Low';
  notes?: string;
  updatedAt?: string;
}
