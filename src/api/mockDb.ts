import type {
  Allocation,
  ApprovalRequest,
  Asset,
  AssetCondition,
  AssetEnriched,
  AssetEvent,
  AssetEventType,
  AssetFilterParams,
  AssetStatus,
  AuthSession,
  Category,
  DashboardSummary,
  E2ETestCase,
  EmployeeProfile,
  Location,
  LostReport,
  MaintenanceRecord,
  PaginatedResult,
  ReturnRecord,
  User,
  UserRole,
} from '../types/ams';
import { ApiError, getStoredToken, maybeThrowSimulatedFault, setStoredToken } from './client';
import {
  canDecideApprovals,
  canManageCategoriesAndLocations,
  canManageLost,
  canRegisterOrEditAssets,
  canUseLifecycleActions,
  getStatusAfterReturn,
} from '../utils/rules';
import { cleanText, isNonEmpty, isValidAssetTag, validateDateOrder } from '../utils/validation';
import { isOverdue, todayIsoDate } from '../utils/format';

/**
 * In-browser mock backend implementing Sumedh's Spring Boot modular monolith rules.
 * - Synthetic demo data only (no real employee data, no secrets).
 * - Persists to localStorage so changes survive page reloads & SPA navigation.
 * - Enforces server-equivalent RBAC (403), uniqueness & state conflicts (409), DTO validation (400),
 *   and immutable AssetEvent audit history.
 */

const DB_KEY = 'ams_mock_db_v1';
const SESSION_KEY = 'ams_mock_session_v1';

export interface MockAccount {
  user: User;
  demoPass: string; // Synthetic test credential for local MVP demo only
}

export const DEMO_ACCOUNTS: MockAccount[] = [
  {
    user: {
      id: 'usr-admin',
      name: 'Suhas Rao',
      email: 'admin@ams.demo',
      role: 'ADMIN',
      department: 'IT Infrastructure',
      title: 'Asset Administrator',
      avatarInitials: 'SR',
    },
    demoPass: 'Admin@123',
  },
  {
    user: {
      id: 'usr-coord',
      name: 'Shyam Kumar',
      email: 'coordinator@ams.demo',
      role: 'COORDINATOR',
      department: 'IT Operations',
      title: 'IT Inventory Coordinator',
      avatarInitials: 'SK',
    },
    demoPass: 'Coord@123',
  },
  {
    user: {
      id: 'usr-approver',
      name: 'Ananya Nair',
      email: 'approver@ams.demo',
      role: 'APPROVER',
      department: 'Engineering Management',
      title: 'Operations Approver',
      avatarInitials: 'AN',
    },
    demoPass: 'Approve@123',
  },
  {
    user: {
      id: 'usr-emp',
      name: 'Vishnu Menon',
      email: 'employee@ams.demo',
      role: 'EMPLOYEE',
      department: 'Mobile Engineering',
      title: 'Software Engineer',
      avatarInitials: 'VM',
    },
    demoPass: 'Emp@123',
  },
];

export interface MockDatabase {
  categories: Category[];
  locations: Location[];
  employees: EmployeeProfile[];
  assets: Asset[];
  allocations: Allocation[];
  returns: ReturnRecord[];
  maintenance: MaintenanceRecord[];
  approvals: ApprovalRequest[];
  lostReports: LostReport[];
  events: AssetEvent[];
  testCases: E2ETestCase[];
}

function daysFromToday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isoDaysAgo(days: number, hour = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

export function createSeedDatabase(): MockDatabase {
  const categories: Category[] = [
    { id: 'cat-laptop', name: 'Laptop', description: 'Portable workstations and ultrabooks', createdAt: isoDaysAgo(90), updatedAt: isoDaysAgo(90) },
    { id: 'cat-monitor', name: 'Monitor', description: 'External displays and docking monitors', createdAt: isoDaysAgo(90), updatedAt: isoDaysAgo(90) },
    { id: 'cat-phone', name: 'Smartphone', description: 'Company test & communication phones', createdAt: isoDaysAgo(85), updatedAt: isoDaysAgo(85) },
    { id: 'cat-tablet', name: 'Tablet', description: 'iPads and Android tablets for field teams', createdAt: isoDaysAgo(80), updatedAt: isoDaysAgo(80) },
    { id: 'cat-acc', name: 'Accessory', description: 'Headsets, docks, keyboards and adapters', createdAt: isoDaysAgo(70), updatedAt: isoDaysAgo(70) },
  ];

  const locations: Location[] = [
    { id: 'loc-chn', name: 'Chennai Office', building: 'Tidel Park, Tower B', city: 'Chennai', description: 'Primary engineering floor', createdAt: isoDaysAgo(95), updatedAt: isoDaysAgo(95) },
    { id: 'loc-blr', name: 'Bengaluru HQ', building: 'Outer Ring Road, Floor 4', city: 'Bengaluru', description: 'Corporate headquarters', createdAt: isoDaysAgo(95), updatedAt: isoDaysAgo(95) },
    { id: 'loc-hyd', name: 'Hyderabad Hub', building: 'HITEC City, Block C', city: 'Hyderabad', description: 'QA & mobile lab', createdAt: isoDaysAgo(85), updatedAt: isoDaysAgo(85) },
    { id: 'loc-mum', name: 'Mumbai Branch', building: 'BKC One, Floor 7', city: 'Mumbai', description: 'Sales & client operations', createdAt: isoDaysAgo(80), updatedAt: isoDaysAgo(80) },
    { id: 'loc-store', name: 'Storeroom A', building: 'Tidel Park, Ground Floor', city: 'Chennai', description: 'Central IT reserve inventory', createdAt: isoDaysAgo(95), updatedAt: isoDaysAgo(95) },
  ];

  const employees: EmployeeProfile[] = [
    { id: 'emp-1', employeeCode: 'EMP-101', name: 'Arjun Krishnan', email: 'arjun.k@ams.demo', department: 'Backend Engineering', locationId: 'loc-chn' },
    { id: 'emp-2', employeeCode: 'EMP-102', name: 'Priya Sharma', email: 'priya.s@ams.demo', department: 'Product Design', locationId: 'loc-blr' },
    { id: 'emp-3', employeeCode: 'EMP-103', name: 'Karthik Reddy', email: 'karthik.r@ams.demo', department: 'QA & Automation', locationId: 'loc-hyd' },
    { id: 'emp-4', employeeCode: 'EMP-104', name: 'Meera Iyer', email: 'meera.i@ams.demo', department: 'Frontend Engineering', locationId: 'loc-chn' },
    { id: 'emp-5', employeeCode: 'EMP-105', name: 'Rohan Desai', email: 'rohan.d@ams.demo', department: 'Solutions Consulting', locationId: 'loc-mum' },
    { id: 'emp-6', employeeCode: 'EMP-106', name: 'Divya Venkatesh', email: 'divya.v@ams.demo', department: 'Mobile Engineering', locationId: 'loc-blr' },
  ];

  const assets: Asset[] = [
    {
      id: 'ast-1', assetTag: 'LAP-0001', serialNumber: 'SN-TP14-24001', categoryId: 'cat-laptop',
      make: 'Lenovo', model: 'ThinkPad T14 Gen 4', locationId: 'loc-chn',
      purchaseDate: '2025-11-12', warrantyEndDate: '2028-11-11', condition: 'New',
      status: 'Available', currentCustodianId: null, currentAllocationId: null,
      notes: '32GB RAM, 1TB SSD — fresh imaging complete.', qrRef: 'AMS:ASSET:ast-1:LAP-0001',
      createdAt: isoDaysAgo(40), updatedAt: isoDaysAgo(10),
    },
    {
      id: 'ast-2', assetTag: 'LAP-0002', serialNumber: 'SN-MBP14-24002', categoryId: 'cat-laptop',
      make: 'Apple', model: 'MacBook Pro 14" M3 Pro', locationId: 'loc-chn',
      purchaseDate: '2025-10-05', warrantyEndDate: '2028-10-04', condition: 'Good',
      status: 'Allocated', currentCustodianId: 'emp-1', currentAllocationId: 'alc-1',
      notes: 'Assigned with 96W USB-C power adapter.', qrRef: 'AMS:ASSET:ast-2:LAP-0002',
      createdAt: isoDaysAgo(50), updatedAt: isoDaysAgo(18),
    },
    {
      id: 'ast-3', assetTag: 'LAP-0003', serialNumber: 'SN-XPS15-24003', categoryId: 'cat-laptop',
      make: 'Dell', model: 'XPS 15 9530', locationId: 'loc-blr',
      purchaseDate: '2025-09-18', warrantyEndDate: '2027-09-17', condition: 'Good',
      status: 'Allocated', currentCustodianId: 'emp-2', currentAllocationId: 'alc-2',
      notes: 'OLED display; issued for UI/UX prototyping.', qrRef: 'AMS:ASSET:ast-3:LAP-0003',
      createdAt: isoDaysAgo(48), updatedAt: isoDaysAgo(14),
    },
    {
      id: 'ast-4', assetTag: 'LAP-0004', serialNumber: 'SN-HPEL-24004', categoryId: 'cat-laptop',
      make: 'HP', model: 'EliteBook 840 G10', locationId: 'loc-hyd',
      purchaseDate: '2025-08-22', warrantyEndDate: '2027-08-21', condition: 'Damaged',
      status: 'Under Maintenance', currentCustodianId: null, currentAllocationId: null,
      notes: 'Hinge crack reported on return.', qrRef: 'AMS:ASSET:ast-4:LAP-0004',
      createdAt: isoDaysAgo(55), updatedAt: isoDaysAgo(6),
    },
    {
      id: 'ast-5', assetTag: 'MON-0001', serialNumber: 'SN-DL27-24005', categoryId: 'cat-monitor',
      make: 'Dell', model: 'UltraSharp U2723QE 4K', locationId: 'loc-chn',
      purchaseDate: '2025-12-01', warrantyEndDate: '2028-11-30', condition: 'New',
      status: 'Available', currentCustodianId: null, currentAllocationId: null,
      notes: 'USB-C Hub monitor; pending location transfer to Bengaluru.', qrRef: 'AMS:ASSET:ast-5:MON-0001',
      createdAt: isoDaysAgo(35), updatedAt: isoDaysAgo(3),
    },
    {
      id: 'ast-6', assetTag: 'LAP-0005', serialNumber: 'SN-TPX1-24006', categoryId: 'cat-laptop',
      make: 'Lenovo', model: 'ThinkPad X1 Carbon Gen 11', locationId: 'loc-blr',
      purchaseDate: '2025-10-15', warrantyEndDate: '2028-10-14', condition: 'Good',
      status: 'Allocated', currentCustodianId: 'emp-6', currentAllocationId: 'alc-3',
      notes: 'Issued for Android release testing.', qrRef: 'AMS:ASSET:ast-6:LAP-0005',
      createdAt: isoDaysAgo(42), updatedAt: isoDaysAgo(2),
    },
    {
      id: 'ast-7', assetTag: 'PHN-0001', serialNumber: 'SN-PIX8-24007', categoryId: 'cat-phone',
      make: 'Google', model: 'Pixel 8 Pro', locationId: 'loc-hyd',
      purchaseDate: '2025-07-08', warrantyEndDate: '2027-07-07', condition: 'Good',
      status: 'Available', currentCustodianId: null, currentAllocationId: null,
      notes: 'QA device for QR scanning verification.', qrRef: 'AMS:ASSET:ast-7:PHN-0001',
      createdAt: isoDaysAgo(60), updatedAt: isoDaysAgo(12),
    },
    {
      id: 'ast-8', assetTag: 'PHN-0002', serialNumber: 'SN-IP15-24008', categoryId: 'cat-phone',
      make: 'Apple', model: 'iPhone 15 Pro', locationId: 'loc-mum',
      purchaseDate: '2025-06-14', warrantyEndDate: '2027-06-13', condition: 'Fair',
      status: 'Lost', currentCustodianId: null, currentAllocationId: null,
      notes: 'Reported missing after client site visit.', qrRef: 'AMS:ASSET:ast-8:PHN-0002',
      createdAt: isoDaysAgo(68), updatedAt: isoDaysAgo(5),
    },
    {
      id: 'ast-9', assetTag: 'LAP-0006', serialNumber: 'SN-LAT5-22009', categoryId: 'cat-laptop',
      make: 'Dell', model: 'Latitude 5420', locationId: 'loc-store',
      purchaseDate: '2022-04-10', warrantyEndDate: '2025-04-09', condition: 'Beyond Repair',
      status: 'Retired', currentCustodianId: null, currentAllocationId: null,
      notes: 'Motherboard failure; approved for e-waste retirement.', qrRef: 'AMS:ASSET:ast-9:LAP-0006',
      createdAt: isoDaysAgo(120), updatedAt: isoDaysAgo(8),
    },
    {
      id: 'ast-10', assetTag: 'TAB-0001', serialNumber: 'SN-IPAD-24010', categoryId: 'cat-tablet',
      make: 'Apple', model: 'iPad Air M2', locationId: 'loc-blr',
      purchaseDate: '2025-11-28', warrantyEndDate: '2027-11-27', condition: 'New',
      status: 'Available', currentCustodianId: null, currentAllocationId: null,
      notes: 'Wi-Fi 256GB — ready for field allocation.', qrRef: 'AMS:ASSET:ast-10:TAB-0001',
      createdAt: isoDaysAgo(28), updatedAt: isoDaysAgo(28),
    },
    {
      id: 'ast-11', assetTag: 'MON-0002', serialNumber: 'SN-LG34-24011', categoryId: 'cat-monitor',
      make: 'LG', model: '34WQ75C-B Curved Ultrawide', locationId: 'loc-mum',
      purchaseDate: '2025-05-19', warrantyEndDate: '2027-05-18', condition: 'Beyond Repair',
      status: 'Under Maintenance', currentCustodianId: null, currentAllocationId: null,
      notes: 'Cracked LCD panel — disposal approval requested.', qrRef: 'AMS:ASSET:ast-11:MON-0002',
      createdAt: isoDaysAgo(72), updatedAt: isoDaysAgo(1),
    },
    {
      id: 'ast-12', assetTag: 'LAP-0007', serialNumber: 'SN-MBA15-24012', categoryId: 'cat-laptop',
      make: 'Apple', model: 'MacBook Air 15" M3', locationId: 'loc-chn',
      purchaseDate: '2026-01-10', warrantyEndDate: '2029-01-09', condition: 'New',
      status: 'Available', currentCustodianId: null, currentAllocationId: null,
      notes: 'Reserve developer machine in Chennai.', qrRef: 'AMS:ASSET:ast-12:LAP-0007',
      createdAt: isoDaysAgo(15), updatedAt: isoDaysAgo(15),
    },
    {
      id: 'ast-13', assetTag: 'ACC-0001', serialNumber: 'SN-SONY-24013', categoryId: 'cat-acc',
      make: 'Sony', model: 'WH-1000XM5 Headset', locationId: 'loc-store',
      purchaseDate: '2025-09-02', warrantyEndDate: '2026-09-01', condition: 'Good',
      status: 'Available', currentCustodianId: null, currentAllocationId: null,
      notes: 'Includes carrying case & audio cable.', qrRef: 'AMS:ASSET:ast-13:ACC-0001',
      createdAt: isoDaysAgo(45), updatedAt: isoDaysAgo(20),
    },
    {
      id: 'ast-14', assetTag: 'LAP-0008', serialNumber: 'SN-TP16-24014', categoryId: 'cat-laptop',
      make: 'Lenovo', model: 'ThinkPad T16 Gen 2', locationId: 'loc-chn',
      purchaseDate: '2025-12-12', warrantyEndDate: '2028-12-11', condition: 'Good',
      status: 'Available', currentCustodianId: null, currentAllocationId: null,
      notes: 'Clean install, ready for demo main path.', qrRef: 'AMS:ASSET:ast-14:LAP-0008',
      createdAt: isoDaysAgo(22), updatedAt: isoDaysAgo(22),
    },
    {
      id: 'ast-15', assetTag: 'MON-0003', serialNumber: 'SN-BENQ-24015', categoryId: 'cat-monitor',
      make: 'BenQ', model: 'PD2705U Designer Monitor', locationId: 'loc-blr',
      purchaseDate: '2025-11-05', warrantyEndDate: '2028-11-04', condition: 'Fair',
      status: 'Available', currentCustodianId: null, currentAllocationId: null,
      notes: 'Returned in Fair condition after sprint.', qrRef: 'AMS:ASSET:ast-15:MON-0003',
      createdAt: isoDaysAgo(38), updatedAt: isoDaysAgo(9),
    },
    {
      id: 'ast-16', assetTag: 'PHN-0003', serialNumber: 'SN-S24U-24016', categoryId: 'cat-phone',
      make: 'Samsung', model: 'Galaxy S24 Ultra', locationId: 'loc-hyd',
      purchaseDate: '2025-10-28', warrantyEndDate: '2027-10-27', condition: 'Good',
      status: 'Allocated', currentCustodianId: 'emp-3', currentAllocationId: 'alc-4',
      notes: 'Android CameraX & ML Kit test device.', qrRef: 'AMS:ASSET:ast-16:PHN-0003',
      createdAt: isoDaysAgo(33), updatedAt: isoDaysAgo(7),
    },
  ];

  const allocations: Allocation[] = [
    {
      id: 'alc-1', assetId: 'ast-2', employeeId: 'emp-1', coordinatorId: 'usr-coord',
      issueDate: daysFromToday(-18), expectedReturnDate: daysFromToday(42), actualReturnDate: null,
      acknowledgementStatus: 'Acknowledged', acknowledgedAt: isoDaysAgo(17, 14), acknowledgedByName: 'Arjun Krishnan',
      notes: 'Spring Boot backend development unit', status: 'Active', createdAt: isoDaysAgo(18),
    },
    {
      id: 'alc-2', assetId: 'ast-3', employeeId: 'emp-2', coordinatorId: 'usr-coord',
      issueDate: daysFromToday(-24), expectedReturnDate: daysFromToday(-3), actualReturnDate: null, // OVERDUE!
      acknowledgementStatus: 'Acknowledged', acknowledgedAt: isoDaysAgo(23, 11), acknowledgedByName: 'Priya Sharma',
      notes: 'Temporary loan for UX showcase', status: 'Active', createdAt: isoDaysAgo(24),
    },
    {
      id: 'alc-3', assetId: 'ast-6', employeeId: 'emp-6', coordinatorId: 'usr-coord',
      issueDate: daysFromToday(-2), expectedReturnDate: daysFromToday(28), actualReturnDate: null,
      acknowledgementStatus: 'Waiting for acknowledgement', acknowledgedAt: null, acknowledgedByName: null,
      notes: 'Awaiting employee confirmation in Android app', status: 'Active', createdAt: isoDaysAgo(2),
    },
    {
      id: 'alc-4', assetId: 'ast-16', employeeId: 'emp-3', coordinatorId: 'usr-coord',
      issueDate: daysFromToday(-7), expectedReturnDate: daysFromToday(23), actualReturnDate: null,
      acknowledgementStatus: 'Waiting for acknowledgement', acknowledgedAt: null, acknowledgedByName: null,
      notes: 'Android QR test phone', status: 'Active', createdAt: isoDaysAgo(7),
    },
    {
      id: 'alc-past-1', assetId: 'ast-15', employeeId: 'emp-4', coordinatorId: 'usr-coord',
      issueDate: daysFromToday(-32), expectedReturnDate: daysFromToday(-10), actualReturnDate: daysFromToday(-9),
      acknowledgementStatus: 'Acknowledged', acknowledgedAt: isoDaysAgo(31, 9), acknowledgedByName: 'Meera Iyer',
      notes: 'Home office setup loan', status: 'Returned', createdAt: isoDaysAgo(32),
    },
    {
      id: 'alc-past-2', assetId: 'ast-8', employeeId: 'emp-5', coordinatorId: 'usr-coord',
      issueDate: daysFromToday(-50), expectedReturnDate: daysFromToday(-2), actualReturnDate: daysFromToday(-5),
      acknowledgementStatus: 'Acknowledged', acknowledgedAt: isoDaysAgo(49, 16), acknowledgedByName: 'Rohan Desai',
      notes: 'Closed automatically when marked Lost', status: 'Closed (Lost)', createdAt: isoDaysAgo(50),
    },
  ];

  const returns: ReturnRecord[] = [
    {
      id: 'ret-1', allocationId: 'alc-past-1', assetId: 'ast-15', coordinatorId: 'usr-coord',
      returnDate: daysFromToday(-9), condition: 'Fair', resultingStatus: 'Available',
      notes: 'Minor stand scuff; display panel tested perfect.', createdAt: isoDaysAgo(9),
    },
  ];

  const maintenance: MaintenanceRecord[] = [
    {
      id: 'mnt-1', assetId: 'ast-4', issueDescription: 'Left display hinge cracked; lid does not close flush.',
      serviceDate: daysFromToday(-6), vendorRef: 'HP-CASE-88412', cost: 4850,
      completed: false, completedAt: null, reportedById: 'usr-coord',
      createdAt: isoDaysAgo(6), updatedAt: isoDaysAgo(6),
    },
    {
      id: 'mnt-2', assetId: 'ast-11', issueDescription: 'Cracked LCD panel after accidental drop — economically beyond repair.',
      serviceDate: daysFromToday(-4), vendorRef: 'BENQ-SVC-1029', cost: null,
      completed: false, completedAt: null, resolutionNotes: 'Pending disposal approval.',
      reportedById: 'usr-coord', createdAt: isoDaysAgo(4), updatedAt: isoDaysAgo(1),
    },
  ];

  const approvals: ApprovalRequest[] = [
    {
      id: 'req-1', type: 'TRANSFER', assetId: 'ast-5', requestedById: 'usr-coord',
      requestedAt: isoDaysAgo(2, 11), status: 'Pending',
      sourceLocationId: 'loc-chn', destinationLocationId: 'loc-blr',
      approverId: null, decidedAt: null, approverComment: null,
    },
    {
      id: 'req-2', type: 'DISPOSAL', assetId: 'ast-11', requestedById: 'usr-coord',
      requestedAt: isoDaysAgo(1, 15), status: 'Pending',
      reason: 'LCD panel cracked beyond economical repair. Replacement quote exceeds 75% of asset value.',
      approverId: null, decidedAt: null, approverComment: null,
    },
    {
      id: 'req-3', type: 'DISPOSAL', assetId: 'ast-9', requestedById: 'usr-coord',
      requestedAt: isoDaysAgo(11, 9), status: 'Approved',
      reason: 'Out of warranty, motherboard dead, certified Beyond Repair by Dell service desk.',
      approverId: 'usr-approver', decidedAt: isoDaysAgo(8, 16),
      approverComment: 'Approved for certified e-waste disposal. Please retain disposal certificate.',
    },
    {
      id: 'req-4', type: 'TRANSFER', assetId: 'ast-1', requestedById: 'usr-coord',
      requestedAt: isoDaysAgo(16, 10), status: 'Rejected',
      sourceLocationId: 'loc-chn', destinationLocationId: 'loc-mum',
      approverId: 'usr-approver', decidedAt: isoDaysAgo(14, 12),
      approverComment: 'Keep ThinkPad T14 in Chennai for incoming backend intern onboarding.',
    },
  ];

  const lostReports: LostReport[] = [
    {
      id: 'lost-1', assetId: 'ast-8', markedLostById: 'usr-coord', markedLostAt: isoDaysAgo(5, 17),
      lostNote: 'Reported missing by Rohan Desai after client summit transit in Mumbai. Device wiped remotely; allocation closed.',
      closedAllocationId: 'alc-past-2', foundAt: null, foundById: null, foundResultingStatus: null, foundNote: null,
    },
  ];

  const events: AssetEvent[] = [
    // Asset 1
    { id: 'evt-1', assetId: 'ast-1', type: 'REGISTERED', summary: 'Asset registered', details: 'LAP-0001 (ThinkPad T14 Gen 4) registered at Chennai Office.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(40) },
    { id: 'evt-2', assetId: 'ast-1', type: 'TRANSFER_REQUESTED', summary: 'Transfer requested', details: 'Chennai Office → Mumbai Branch', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(16) },
    { id: 'evt-3', assetId: 'ast-1', type: 'TRANSFER_REJECTED', summary: 'Transfer rejected', details: 'Remains at Chennai Office. Comment: Keep ThinkPad T14 in Chennai for incoming backend intern onboarding.', actorId: 'usr-approver', actorName: 'Ananya Nair', actorRole: 'APPROVER', timestamp: isoDaysAgo(14) },
    // Asset 2
    { id: 'evt-4', assetId: 'ast-2', type: 'REGISTERED', summary: 'Asset registered', details: 'LAP-0002 (MacBook Pro 14" M3 Pro) registered at Chennai Office.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(50) },
    { id: 'evt-5', assetId: 'ast-2', type: 'ALLOCATED', summary: 'Allocated to Arjun Krishnan', details: `Issued ${daysFromToday(-18)}, expected return ${daysFromToday(42)}.`, actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(18) },
    { id: 'evt-6', assetId: 'ast-2', type: 'ACKNOWLEDGED', summary: 'Receipt acknowledged', details: 'Arjun Krishnan confirmed receipt via Android app.', actorId: 'usr-emp', actorName: 'Arjun Krishnan', actorRole: 'EMPLOYEE', timestamp: isoDaysAgo(17, 14) },
    // Asset 3
    { id: 'evt-7', assetId: 'ast-3', type: 'REGISTERED', summary: 'Asset registered', details: 'LAP-0003 (XPS 15 9530) registered at Bengaluru HQ.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(48) },
    { id: 'evt-8', assetId: 'ast-3', type: 'ALLOCATED', summary: 'Allocated to Priya Sharma', details: `Issued ${daysFromToday(-24)}, expected return ${daysFromToday(-3)}.`, actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(24) },
    { id: 'evt-9', assetId: 'ast-3', type: 'ACKNOWLEDGED', summary: 'Receipt acknowledged', details: 'Priya Sharma confirmed receipt via Android app.', actorId: 'usr-emp', actorName: 'Priya Sharma', actorRole: 'EMPLOYEE', timestamp: isoDaysAgo(23, 11) },
    // Asset 4
    { id: 'evt-10', assetId: 'ast-4', type: 'REGISTERED', summary: 'Asset registered', details: 'LAP-0004 (HP EliteBook 840 G10) registered at Hyderabad Hub.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(55) },
    { id: 'evt-11', assetId: 'ast-4', type: 'RETURNED', summary: 'Returned as Damaged', details: 'Condition Damaged → moved to Under Maintenance.', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(6, 9) },
    { id: 'evt-12', assetId: 'ast-4', type: 'MAINTENANCE_STARTED', summary: 'Sent for repair', details: 'Left display hinge cracked. Vendor ref: HP-CASE-88412.', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(6, 10) },
    // Asset 5
    { id: 'evt-13', assetId: 'ast-5', type: 'REGISTERED', summary: 'Asset registered', details: 'MON-0001 (UltraSharp U2723QE 4K) registered at Chennai Office.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(35) },
    { id: 'evt-14', assetId: 'ast-5', type: 'TRANSFER_REQUESTED', summary: 'Transfer requested', details: 'Chennai Office → Bengaluru HQ (Pending approval).', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(2, 11) },
    // Asset 6
    { id: 'evt-15', assetId: 'ast-6', type: 'REGISTERED', summary: 'Asset registered', details: 'LAP-0005 registered at Bengaluru HQ.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(42) },
    { id: 'evt-16', assetId: 'ast-6', type: 'ALLOCATED', summary: 'Allocated to Divya Venkatesh', details: `Waiting for employee acknowledgement in Android app.`, actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(2) },
    // Asset 8 (Lost)
    { id: 'evt-17', assetId: 'ast-8', type: 'REGISTERED', summary: 'Asset registered', details: 'PHN-0002 (iPhone 15 Pro) registered at Mumbai Branch.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(68) },
    { id: 'evt-18', assetId: 'ast-8', type: 'ALLOCATED', summary: 'Allocated to Rohan Desai', details: 'Issued for client site visits.', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(50) },
    { id: 'evt-19', assetId: 'ast-8', type: 'MARKED_LOST', summary: 'Marked as Lost', details: 'Closed open allocation alc-past-2. Note: Reported missing after client summit transit in Mumbai.', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(5, 17) },
    // Asset 9 (Retired)
    { id: 'evt-20', assetId: 'ast-9', type: 'REGISTERED', summary: 'Asset registered', details: 'LAP-0006 (Latitude 5420) registered at Storeroom A.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(120) },
    { id: 'evt-21', assetId: 'ast-9', type: 'DISPOSAL_REQUESTED', summary: 'Disposal requested', details: 'Motherboard failure beyond economical repair.', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(11, 9) },
    { id: 'evt-22', assetId: 'ast-9', type: 'DISPOSAL_APPROVED', summary: 'Disposal approved → Retired', details: 'Approved for certified e-waste disposal. Asset permanently retired.', actorId: 'usr-approver', actorName: 'Ananya Nair', actorRole: 'APPROVER', timestamp: isoDaysAgo(8, 16) },
    // Asset 11
    { id: 'evt-23', assetId: 'ast-11', type: 'REGISTERED', summary: 'Asset registered', details: 'MON-0002 (LG 34WQ75C-B) registered at Mumbai Branch.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(72) },
    { id: 'evt-24', assetId: 'ast-11', type: 'DISPOSAL_REQUESTED', summary: 'Disposal requested', details: 'Cracked LCD panel beyond repair (Pending approval).', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(1, 15) },
    // Asset 15
    { id: 'evt-25', assetId: 'ast-15', type: 'ALLOCATED', summary: 'Allocated to Meera Iyer', details: 'Home office monitor loan.', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(32) },
    { id: 'evt-26', assetId: 'ast-15', type: 'RETURNED', summary: 'Returned as Fair', details: 'Condition Fair → returned to Available.', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(9) },
    // Remaining registrations
    { id: 'evt-27', assetId: 'ast-7', type: 'REGISTERED', summary: 'Asset registered', details: 'PHN-0001 (Pixel 8 Pro) registered at Hyderabad Hub.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(60) },
    { id: 'evt-28', assetId: 'ast-10', type: 'REGISTERED', summary: 'Asset registered', details: 'TAB-0001 (iPad Air M2) registered at Bengaluru HQ.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(28) },
    { id: 'evt-29', assetId: 'ast-12', type: 'REGISTERED', summary: 'Asset registered', details: 'LAP-0007 (MacBook Air 15" M3) registered at Chennai Office.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(15) },
    { id: 'evt-30', assetId: 'ast-13', type: 'REGISTERED', summary: 'Asset registered', details: 'ACC-0001 (WH-1000XM5) registered at Storeroom A.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(45) },
    { id: 'evt-31', assetId: 'ast-14', type: 'REGISTERED', summary: 'Asset registered', details: 'LAP-0008 (ThinkPad T16 Gen 2) registered at Chennai Office.', actorId: 'usr-admin', actorName: 'Suhas Rao', actorRole: 'ADMIN', timestamp: isoDaysAgo(22) },
    { id: 'evt-32', assetId: 'ast-16', type: 'ALLOCATED', summary: 'Allocated to Karthik Reddy', details: 'Android test phone; waiting for acknowledgement.', actorId: 'usr-coord', actorName: 'Shyam Kumar', actorRole: 'COORDINATOR', timestamp: isoDaysAgo(7) },
  ];

  // Exact 12 E2E Test Cases from Shyam's PDF pages 11–12
  const testCases: E2ETestCase[] = [
    { id: 'E2E-01', title: 'Main path: register, allocate, acknowledge, return, allocate again', where: 'Website & Android', expected: 'Each step works, and status is right after every one.', status: 'Not run yet' },
    { id: 'E2E-02', title: 'Roles & access restrictions', where: 'Website & Android', expected: 'Each role sees only its own actions; API refuses unauthorized requests with 403.', status: 'Not run yet' },
    { id: 'E2E-03', title: 'Unavailable assets', where: 'Website & Android', expected: 'Allocated, Under Maintenance, Retired, or Lost assets cannot be allocated.', status: 'Not run yet' },
    { id: 'E2E-04', title: 'Search and asset lookup', where: 'Website & Android', expected: 'Search and filters return the right assets; exact asset tag opens the asset directly.', status: 'Not run yet' },
    { id: 'E2E-05', title: 'Asset history audit trail', where: 'Website & Android', expected: 'Every action adds a dated event with the actor name; older events remain immutable.', status: 'Not run yet' },
    { id: 'E2E-06', title: 'Approvals workflow', where: 'Website & Android', expected: 'Approver can Approve/Reject with comment. Other roles cannot.', status: 'Not run yet' },
    { id: 'E2E-07', title: 'Duplicates refused', where: 'Website', expected: 'Repeated asset tag or serial number returns HTTP 409 and shows field error.', status: 'Not run yet' },
    { id: 'E2E-08', title: 'Transfer workflow', where: 'Website', expected: 'Only Available asset can transfer; approval updates location, rejection changes nothing.', status: 'Not run yet' },
    { id: 'E2E-09', title: 'Maintenance workflow', where: 'Website', expected: 'Damaged return moves to Under Maintenance; completed repair moves back to Available.', status: 'Not run yet' },
    { id: 'E2E-10', title: 'Disposal & retirement', where: 'Website', expected: 'Only Available or Under Maintenance can request disposal; Retired only after approval; duplicate Pending refused.', status: 'Not run yet' },
    { id: 'E2E-11', title: 'Lost and found', where: 'Website', expected: 'Only Coordinator manages Lost; open allocation closes; Found becomes Available or Under Maintenance.', status: 'Not run yet' },
    { id: 'E2E-12', title: 'Dashboard count reconciliation', where: 'Website', expected: 'Dashboard status counts and location counts exactly match the asset list.', status: 'Not run yet' },
  ];

  return {
    categories,
    locations,
    employees,
    assets,
    allocations,
    returns,
    maintenance,
    approvals,
    lostReports,
    events,
    testCases,
  };
}

function loadDb(): MockDatabase {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (raw) {
      return JSON.parse(raw) as MockDatabase;
    }
  } catch {
    // Fallback to fresh seed
  }
  const seed = createSeedDatabase();
  saveDb(seed);
  return seed;
}

function saveDb(db: MockDatabase): void {
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota issues
  }
}

export function resetMockDb(): void {
  const seed = createSeedDatabase();
  saveDb(seed);
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function loadSession(): AuthSession | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY) || window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as AuthSession;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      clearSession();
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function persistSession(session: AuthSession): void {
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore
  }
  setStoredToken(session.token);
}

export function clearSession(): void {
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
  setStoredToken(null);
}

export function getCurrentMockSession(): AuthSession | null {
  const session = loadSession();
  const token = getStoredToken();
  if (!session || !token) return null;
  return session;
}

function requireAuth(endpointLabel: string): User {
  maybeThrowSimulatedFault(endpointLabel);
  const session = getCurrentMockSession();
  if (!session) {
    throw new ApiError({
      status: 401,
      code: 'UNAUTHORIZED',
      message: 'Authentication required. Please sign in to continue.',
    });
  }
  return session.user;
}

function requireRole(user: User, check: (role: UserRole) => boolean, message: string): void {
  if (!check(user.role)) {
    throw new ApiError({ status: 403, code: 'FORBIDDEN', message });
  }
}

function addEvent(
  db: MockDatabase,
  assetId: string,
  type: AssetEventType,
  summary: string,
  details: string,
  actor: User
): void {
  db.events.push({
    id: uid('evt'),
    assetId,
    type,
    summary,
    details,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    timestamp: new Date().toISOString(),
  });
}

function enrichAsset(db: MockDatabase, asset: Asset): AssetEnriched {
  const category = db.categories.find((c) => c.id === asset.categoryId);
  const location = db.locations.find((l) => l.id === asset.locationId);
  const custodian = asset.currentCustodianId
    ? db.employees.find((e) => e.id === asset.currentCustodianId)
    : null;
  const pendingRequest =
    db.approvals.find((r) => r.assetId === asset.id && r.status === 'Pending') ?? null;

  return {
    ...asset,
    categoryName: category?.name ?? 'Unknown',
    locationName: location?.name ?? 'Unknown',
    custodianName: custodian?.name ?? null,
    custodianEmail: custodian?.email ?? null,
    pendingRequest,
  };
}

/** Tiny async delay so loading states & skeletons are perceivable but super snappy */
const delay = (ms = 90) => new Promise((resolve) => setTimeout(resolve, ms));

export const mockApi = {
  // ---------------- AUTH ----------------
  async login(email: string, password: string): Promise<AuthSession> {
    await delay(120);
    maybeThrowSimulatedFault('POST /auth/login');
    const account = DEMO_ACCOUNTS.find(
      (a) => a.user.email.toLowerCase() === email.trim().toLowerCase()
    );
    if (!account || account.demoPass !== password) {
      throw new ApiError({
        status: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password. Please verify your credentials and try again.',
      });
    }
    if (account.user.role === 'EMPLOYEE') {
      throw new ApiError({
        status: 403,
        code: 'EMPLOYEE_ANDROID_ONLY',
        message:
          'Employee accounts use the AMS Android app to view assigned assets and acknowledge receipt. Please sign in on the Android app.',
      });
    }
    const token = `ams.jwt.${btoa(`${account.user.id}:${account.user.role}:${Date.now()}`)}`;
    const session: AuthSession = {
      token,
      user: account.user,
      expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
    };
    persistSession(session);
    return session;
  },

  async logout(): Promise<void> {
    clearSession();
  },

  // ---------------- REFERENCE DATA ----------------
  async getCategories(): Promise<Category[]> {
    await delay(50);
    requireAuth('GET /categories');
    const db = loadDb();
    return [...db.categories].sort((a, b) => a.name.localeCompare(b.name));
  },

  async createCategory(input: { name: string; description: string }): Promise<Category> {
    await delay(90);
    const user = requireAuth('POST /categories');
    requireRole(user, canManageCategoriesAndLocations, 'Only the Administrator can add categories.');
    const name = cleanText(input.name);
    if (!isNonEmpty(name)) {
      throw new ApiError({
        status: 400, code: 'VALIDATION_ERROR', message: 'Category name is required.',
        fieldErrors: { name: 'Category name is required.' },
      });
    }
    const db = loadDb();
    if (db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      throw new ApiError({
        status: 409, code: 'DUPLICATE_CATEGORY', message: `Category "${name}" already exists.`,
        fieldErrors: { name: 'A category with this name already exists.' },
      });
    }
    const cat: Category = {
      id: uid('cat'),
      name,
      description: cleanText(input.description),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.categories.push(cat);
    saveDb(db);
    return cat;
  },

  async updateCategory(id: string, input: { name: string; description: string }): Promise<Category> {
    await delay(90);
    const user = requireAuth(`PUT /categories/${id}`);
    requireRole(user, canManageCategoriesAndLocations, 'Only the Administrator can edit categories.');
    const name = cleanText(input.name);
    if (!isNonEmpty(name)) {
      throw new ApiError({
        status: 400, code: 'VALIDATION_ERROR', message: 'Category name is required.',
        fieldErrors: { name: 'Category name is required.' },
      });
    }
    const db = loadDb();
    const cat = db.categories.find((c) => c.id === id);
    if (!cat) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Category not found.' });
    if (db.categories.some((c) => c.id !== id && c.name.toLowerCase() === name.toLowerCase())) {
      throw new ApiError({
        status: 409, code: 'DUPLICATE_CATEGORY', message: `Category "${name}" already exists.`,
        fieldErrors: { name: 'Another category already uses this name.' },
      });
    }
    cat.name = name;
    cat.description = cleanText(input.description);
    cat.updatedAt = new Date().toISOString();
    saveDb(db);
    return cat;
  },

  async getLocations(): Promise<Location[]> {
    await delay(50);
    requireAuth('GET /locations');
    const db = loadDb();
    return [...db.locations].sort((a, b) => a.name.localeCompare(b.name));
  },

  async createLocation(input: { name: string; building: string; city: string; description: string }): Promise<Location> {
    await delay(90);
    const user = requireAuth('POST /locations');
    requireRole(user, canManageCategoriesAndLocations, 'Only the Administrator can add locations.');
    const name = cleanText(input.name);
    const city = cleanText(input.city);
    const fieldErrors: Record<string, string> = {};
    if (!isNonEmpty(name)) fieldErrors.name = 'Location name is required.';
    if (!isNonEmpty(city)) fieldErrors.city = 'City is required.';
    if (Object.keys(fieldErrors).length) {
      throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Please fix the highlighted fields.', fieldErrors });
    }
    const db = loadDb();
    if (db.locations.some((l) => l.name.toLowerCase() === name.toLowerCase())) {
      throw new ApiError({
        status: 409, code: 'DUPLICATE_LOCATION', message: `Location "${name}" already exists.`,
        fieldErrors: { name: 'A location with this name already exists.' },
      });
    }
    const loc: Location = {
      id: uid('loc'),
      name,
      building: cleanText(input.building),
      city,
      description: cleanText(input.description),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.locations.push(loc);
    saveDb(db);
    return loc;
  },

  async updateLocation(id: string, input: { name: string; building: string; city: string; description: string }): Promise<Location> {
    await delay(90);
    const user = requireAuth(`PUT /locations/${id}`);
    requireRole(user, canManageCategoriesAndLocations, 'Only the Administrator can edit locations.');
    const name = cleanText(input.name);
    const city = cleanText(input.city);
    const fieldErrors: Record<string, string> = {};
    if (!isNonEmpty(name)) fieldErrors.name = 'Location name is required.';
    if (!isNonEmpty(city)) fieldErrors.city = 'City is required.';
    if (Object.keys(fieldErrors).length) {
      throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Please fix the highlighted fields.', fieldErrors });
    }
    const db = loadDb();
    const loc = db.locations.find((l) => l.id === id);
    if (!loc) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Location not found.' });
    if (db.locations.some((l) => l.id !== id && l.name.toLowerCase() === name.toLowerCase())) {
      throw new ApiError({
        status: 409, code: 'DUPLICATE_LOCATION', message: `Location "${name}" already exists.`,
        fieldErrors: { name: 'Another location already uses this name.' },
      });
    }
    loc.name = name;
    loc.building = cleanText(input.building);
    loc.city = city;
    loc.description = cleanText(input.description);
    loc.updatedAt = new Date().toISOString();
    saveDb(db);
    return loc;
  },

  async getEmployees(): Promise<EmployeeProfile[]> {
    await delay(50);
    requireAuth('GET /employees');
    const db = loadDb();
    return [...db.employees].sort((a, b) => a.name.localeCompare(b.name));
  },

  // ---------------- ASSETS ----------------
  async listAssets(params: AssetFilterParams = {}): Promise<PaginatedResult<AssetEnriched>> {
    const start = performance.now();
    await delay(80);
    requireAuth('GET /assets');
    const db = loadDb();
    let list = db.assets.map((a) => enrichAsset(db, a));

    const q = params.search?.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (a) =>
          a.assetTag.toLowerCase().includes(q) ||
          a.serialNumber.toLowerCase().includes(q) ||
          a.model.toLowerCase().includes(q) ||
          a.make.toLowerCase().includes(q)
      );
    }
    if (params.categoryId) list = list.filter((a) => a.categoryId === params.categoryId);
    if (params.locationId) list = list.filter((a) => a.locationId === params.locationId);
    if (params.status) list = list.filter((a) => a.status === params.status);
    if (params.condition) list = list.filter((a) => a.condition === params.condition);
    if (params.employeeId) list = list.filter((a) => a.currentCustodianId === params.employeeId);

    list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    const pageSize = params.pageSize ?? 10;
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const page = Math.min(Math.max(1, params.page ?? 1), totalPages);
    const items = list.slice((page - 1) * pageSize, page * pageSize);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
      queryTimeMs: Math.round(performance.now() - start),
    };
  },

  async getAllAssetsUnpaginated(): Promise<AssetEnriched[]> {
    await delay(60);
    requireAuth('GET /assets/all');
    const db = loadDb();
    return db.assets.map((a) => enrichAsset(db, a));
  },

  async getAssetById(id: string): Promise<AssetEnriched> {
    await delay(60);
    requireAuth(`GET /assets/${id}`);
    const db = loadDb();
    const asset = db.assets.find((a) => a.id === id);
    if (!asset) {
      throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: `Asset "${id}" was not found.` });
    }
    return enrichAsset(db, asset);
  },

  async getAssetByTag(tag: string): Promise<AssetEnriched | null> {
    await delay(50);
    requireAuth(`GET /assets/tag/${tag}`);
    const db = loadDb();
    const normalized = tag.trim().toLowerCase();
    const asset = db.assets.find((a) => a.assetTag.toLowerCase() === normalized);
    return asset ? enrichAsset(db, asset) : null;
  },

  async registerAsset(input: {
    assetTag: string;
    serialNumber: string;
    categoryId: string;
    make: string;
    model: string;
    locationId: string;
    purchaseDate: string;
    warrantyEndDate: string;
    condition: AssetCondition;
    notes?: string;
  }): Promise<AssetEnriched> {
    await delay(110);
    const user = requireAuth('POST /assets');
    requireRole(user, canRegisterOrEditAssets, 'Only the Administrator can register new assets.');

    const assetTag = cleanText(input.assetTag).toUpperCase();
    const serialNumber = cleanText(input.serialNumber).toUpperCase();
    const make = cleanText(input.make);
    const model = cleanText(input.model);

    const fieldErrors: Record<string, string> = {};
    if (!isNonEmpty(assetTag)) fieldErrors.assetTag = 'Asset tag is required.';
    else if (!isValidAssetTag(assetTag)) fieldErrors.assetTag = 'Use 3–32 letters, numbers, hyphens, or underscores.';
    if (!isNonEmpty(serialNumber)) fieldErrors.serialNumber = 'Serial number is required.';
    if (!isNonEmpty(input.categoryId)) fieldErrors.categoryId = 'Category is required.';
    if (!isNonEmpty(make)) fieldErrors.make = 'Manufacturer / make is required.';
    if (!isNonEmpty(model)) fieldErrors.model = 'Model is required.';
    if (!isNonEmpty(input.locationId)) fieldErrors.locationId = 'Location is required.';
    if (!isNonEmpty(input.purchaseDate)) fieldErrors.purchaseDate = 'Purchase date is required.';
    if (!isNonEmpty(input.warrantyEndDate)) fieldErrors.warrantyEndDate = 'Warranty end date is required.';
    if (!validateDateOrder(input.purchaseDate, input.warrantyEndDate)) {
      fieldErrors.warrantyEndDate = 'Warranty end date cannot be earlier than purchase date.';
    }
    if (Object.keys(fieldErrors).length) {
      throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Please correct the highlighted fields.', fieldErrors });
    }

    const db = loadDb();
    const conflictErrors: Record<string, string> = {};
    if (db.assets.some((a) => a.assetTag.toLowerCase() === assetTag.toLowerCase())) {
      conflictErrors.assetTag = `Asset tag "${assetTag}" already exists. Tags must be unique.`;
    }
    if (db.assets.some((a) => a.serialNumber.toLowerCase() === serialNumber.toLowerCase())) {
      conflictErrors.serialNumber = `Serial number "${serialNumber}" already exists. Serial numbers must be unique.`;
    }
    if (Object.keys(conflictErrors).length) {
      throw new ApiError({
        status: 409,
        code: 'DUPLICATE_ASSET',
        message: 'A duplicate asset tag or serial number was found. Please update the highlighted field(s).',
        fieldErrors: conflictErrors,
      });
    }

    const id = uid('ast');
    const now = new Date().toISOString();
    const asset: Asset = {
      id,
      assetTag,
      serialNumber,
      categoryId: input.categoryId,
      make,
      model,
      locationId: input.locationId,
      purchaseDate: input.purchaseDate,
      warrantyEndDate: input.warrantyEndDate,
      condition: input.condition,
      status: 'Available', // New assets always start Available — never editable on the form!
      currentCustodianId: null,
      currentAllocationId: null,
      notes: cleanText(input.notes ?? ''),
      qrRef: `AMS:ASSET:${id}:${assetTag}`,
      createdAt: now,
      updatedAt: now,
    };

    const locName = db.locations.find((l) => l.id === input.locationId)?.name ?? 'Unknown';
    db.assets.push(asset);
    addEvent(db, id, 'REGISTERED', 'Asset registered', `${assetTag} (${make} ${model}) registered at ${locName} in ${input.condition} condition.`, user);
    saveDb(db);
    return enrichAsset(db, asset);
  },

  async updateAsset(
    id: string,
    input: {
      assetTag: string;
      serialNumber: string;
      categoryId: string;
      make: string;
      model: string;
      locationId: string;
      purchaseDate: string;
      warrantyEndDate: string;
      condition: AssetCondition;
      notes?: string;
    }
  ): Promise<AssetEnriched> {
    await delay(100);
    const user = requireAuth(`PUT /assets/${id}`);
    requireRole(user, canRegisterOrEditAssets, 'Only the Administrator can edit asset master data.');

    const db = loadDb();
    const asset = db.assets.find((a) => a.id === id);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });

    const assetTag = cleanText(input.assetTag).toUpperCase();
    const serialNumber = cleanText(input.serialNumber).toUpperCase();
    const fieldErrors: Record<string, string> = {};
    if (!isNonEmpty(assetTag)) fieldErrors.assetTag = 'Asset tag is required.';
    else if (!isValidAssetTag(assetTag)) fieldErrors.assetTag = 'Use 3–32 letters, numbers, hyphens, or underscores.';
    if (!isNonEmpty(serialNumber)) fieldErrors.serialNumber = 'Serial number is required.';
    if (!validateDateOrder(input.purchaseDate, input.warrantyEndDate)) {
      fieldErrors.warrantyEndDate = 'Warranty end date cannot be earlier than purchase date.';
    }
    if (Object.keys(fieldErrors).length) {
      throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Please correct the highlighted fields.', fieldErrors });
    }

    const conflictErrors: Record<string, string> = {};
    if (db.assets.some((a) => a.id !== id && a.assetTag.toLowerCase() === assetTag.toLowerCase())) {
      conflictErrors.assetTag = `Asset tag "${assetTag}" is already assigned to another asset.`;
    }
    if (db.assets.some((a) => a.id !== id && a.serialNumber.toLowerCase() === serialNumber.toLowerCase())) {
      conflictErrors.serialNumber = `Serial number "${serialNumber}" is already assigned to another asset.`;
    }
    if (Object.keys(conflictErrors).length) {
      throw new ApiError({
        status: 409, code: 'DUPLICATE_ASSET',
        message: 'Duplicate asset tag or serial number detected.',
        fieldErrors: conflictErrors,
      });
    }

    asset.assetTag = assetTag;
    asset.serialNumber = serialNumber;
    asset.categoryId = input.categoryId;
    asset.make = cleanText(input.make);
    asset.model = cleanText(input.model);
    asset.locationId = input.locationId;
    asset.purchaseDate = input.purchaseDate;
    asset.warrantyEndDate = input.warrantyEndDate;
    asset.condition = input.condition;
    asset.notes = cleanText(input.notes ?? '');
    asset.qrRef = `AMS:ASSET:${asset.id}:${assetTag}`;
    asset.updatedAt = new Date().toISOString();

    addEvent(db, asset.id, 'UPDATED', 'Asset details updated', `Master data updated (condition: ${asset.condition}, tag: ${asset.assetTag}). Status unchanged (${asset.status}).`, user);
    saveDb(db);
    return enrichAsset(db, asset);
  },

  async getAssetHistory(assetId: string): Promise<AssetEvent[]> {
    await delay(50);
    requireAuth(`GET /assets/${assetId}/history`);
    const db = loadDb();
    return db.events
      .filter((e) => e.assetId === assetId)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp)); // chronological oldest → newest
  },

  // ---------------- ALLOCATIONS (SHYAM) ----------------
  async listAllocations(): Promise<
    Array<Allocation & { assetTag: string; assetModel: string; assetStatus: AssetStatus; employeeName: string; employeeEmail: string; coordinatorName: string; overdue: boolean }>
  > {
    await delay(70);
    requireAuth('GET /allocations');
    const db = loadDb();
    return db.allocations
      .map((alc) => {
        const asset = db.assets.find((a) => a.id === alc.assetId);
        const emp = db.employees.find((e) => e.id === alc.employeeId);
        const coord = DEMO_ACCOUNTS.find((u) => u.user.id === alc.coordinatorId)?.user;
        return {
          ...alc,
          assetTag: asset?.assetTag ?? 'Unknown',
          assetModel: asset?.model ?? 'Unknown',
          assetStatus: asset?.status ?? 'Available',
          employeeName: emp?.name ?? 'Unknown',
          employeeEmail: emp?.email ?? '',
          coordinatorName: coord?.name ?? 'IT Coordinator',
          overdue: isOverdue(alc.expectedReturnDate, alc.status),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async allocateAsset(input: {
    assetId: string;
    employeeId: string;
    issueDate: string;
    expectedReturnDate: string;
    notes?: string;
  }): Promise<Allocation> {
    await delay(110);
    const user = requireAuth('POST /allocations');
    requireRole(user, canUseLifecycleActions, 'Only the IT Coordinator can allocate assets.');

    const fieldErrors: Record<string, string> = {};
    if (!isNonEmpty(input.assetId)) fieldErrors.assetId = 'Please select an Available asset.';
    if (!isNonEmpty(input.employeeId)) fieldErrors.employeeId = 'Please select an employee.';
    if (!isNonEmpty(input.issueDate)) fieldErrors.issueDate = 'Issue date is required.';
    if (!isNonEmpty(input.expectedReturnDate)) fieldErrors.expectedReturnDate = 'Expected return date is required.';
    if (!validateDateOrder(input.issueDate, input.expectedReturnDate)) {
      fieldErrors.expectedReturnDate = 'Expected return date cannot be before the issue date.';
    }
    if (Object.keys(fieldErrors).length) {
      throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Please correct the highlighted fields.', fieldErrors });
    }

    const db = loadDb();
    const asset = db.assets.find((a) => a.id === input.assetId);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });

    if (asset.status !== 'Available') {
      throw new ApiError({
        status: 409,
        code: 'ASSET_NOT_AVAILABLE',
        message: `Conflict (409): ${asset.assetTag} is currently "${asset.status}" and cannot be allocated. Someone else may have allocated it first — status has been refreshed.`,
      });
    }

    const emp = db.employees.find((e) => e.id === input.employeeId);
    if (!emp) throw new ApiError({ status: 404, code: 'EMPLOYEE_NOT_FOUND', message: 'Selected employee not found.' });

    const alc: Allocation = {
      id: uid('alc'),
      assetId: asset.id,
      employeeId: emp.id,
      coordinatorId: user.id,
      issueDate: input.issueDate,
      expectedReturnDate: input.expectedReturnDate,
      actualReturnDate: null,
      acknowledgementStatus: 'Waiting for acknowledgement',
      acknowledgedAt: null,
      acknowledgedByName: null,
      notes: cleanText(input.notes ?? ''),
      status: 'Active',
      createdAt: new Date().toISOString(),
    };

    db.allocations.push(alc);
    asset.status = 'Allocated';
    asset.currentCustodianId = emp.id;
    asset.currentAllocationId = alc.id;
    asset.updatedAt = new Date().toISOString();

    addEvent(
      db,
      asset.id,
      'ALLOCATED',
      `Allocated to ${emp.name}`,
      `Issued ${input.issueDate}, expected return ${input.expectedReturnDate}. Waiting for employee acknowledgement in the Android app.`,
      user
    );
    saveDb(db);
    return alc;
  },

  /** Simulates the employee confirming receipt in the Android app (for E2E demo/testing) */
  async simulateEmployeeAcknowledge(allocationId: string): Promise<Allocation> {
    await delay(90);
    requireAuth(`POST /allocations/${allocationId}/acknowledge`);
    const db = loadDb();
    const alc = db.allocations.find((a) => a.id === allocationId);
    if (!alc) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Allocation not found.' });
    if (alc.status !== 'Active') {
      throw new ApiError({ status: 409, code: 'ALLOCATION_CLOSED', message: 'This allocation is no longer active.' });
    }
    if (alc.acknowledgementStatus === 'Acknowledged') {
      throw new ApiError({ status: 409, code: 'ALREADY_ACKNOWLEDGED', message: 'This allocation has already been acknowledged.' });
    }
    const emp = db.employees.find((e) => e.id === alc.employeeId);
    const now = new Date().toISOString();
    alc.acknowledgementStatus = 'Acknowledged';
    alc.acknowledgedAt = now;
    alc.acknowledgedByName = emp?.name ?? 'Employee';

    addEvent(
      db,
      alc.assetId,
      'ACKNOWLEDGED',
      'Receipt acknowledged',
      `${alc.acknowledgedByName} confirmed receipt (simulated Android app acknowledgement).`,
      {
        id: alc.employeeId,
        name: alc.acknowledgedByName,
        email: emp?.email ?? 'employee@ams.demo',
        role: 'EMPLOYEE',
        department: emp?.department ?? 'Staff',
        title: 'Employee',
        avatarInitials: 'EM',
      }
    );
    saveDb(db);
    return alc;
  },

  // ---------------- RETURNS (SHYAM) ----------------
  async returnAsset(input: {
    assetId: string;
    returnDate: string;
    condition: AssetCondition;
    notes: string;
  }): Promise<ReturnRecord> {
    await delay(110);
    const user = requireAuth('POST /returns');
    requireRole(user, canUseLifecycleActions, 'Only the IT Coordinator can process asset returns.');

    const fieldErrors: Record<string, string> = {};
    if (!isNonEmpty(input.returnDate)) fieldErrors.returnDate = 'Return date is required.';
    if (Object.keys(fieldErrors).length) {
      throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Please correct the highlighted fields.', fieldErrors });
    }

    const db = loadDb();
    const asset = db.assets.find((a) => a.id === input.assetId);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });
    if (asset.status !== 'Allocated' || !asset.currentAllocationId) {
      throw new ApiError({
        status: 409,
        code: 'ASSET_NOT_ALLOCATED',
        message: `${asset.assetTag} is currently "${asset.status}" and cannot be returned.`,
      });
    }

    const alc = db.allocations.find((a) => a.id === asset.currentAllocationId);
    const resultingStatus = getStatusAfterReturn(input.condition); // NEVER Retired!

    const rec: ReturnRecord = {
      id: uid('ret'),
      allocationId: asset.currentAllocationId,
      assetId: asset.id,
      coordinatorId: user.id,
      returnDate: input.returnDate,
      condition: input.condition,
      resultingStatus,
      notes: cleanText(input.notes),
      createdAt: new Date().toISOString(),
    };

    if (alc) {
      alc.status = 'Returned';
      alc.actualReturnDate = input.returnDate;
    }

    asset.condition = input.condition;
    asset.status = resultingStatus;
    asset.currentCustodianId = null;
    asset.currentAllocationId = null;
    asset.updatedAt = new Date().toISOString();

    db.returns.push(rec);
    addEvent(
      db,
      asset.id,
      'RETURNED',
      `Returned as ${input.condition}`,
      `Resulting status: ${resultingStatus}.${rec.notes ? ` Notes: ${rec.notes}` : ''}`,
      user
    );
    saveDb(db);
    return rec;
  },

  // ---------------- MAINTENANCE (SHYAM) ----------------
  async listMaintenance(): Promise<
    Array<MaintenanceRecord & { assetTag: string; assetModel: string; assetStatus: AssetStatus; assetCondition: AssetCondition; hasPendingDisposal: boolean }>
  > {
    await delay(60);
    requireAuth('GET /maintenance');
    const db = loadDb();
    return db.maintenance
      .map((m) => {
        const asset = db.assets.find((a) => a.id === m.assetId);
        const hasPendingDisposal = db.approvals.some(
          (r) => r.assetId === m.assetId && r.type === 'DISPOSAL' && r.status === 'Pending'
        );
        return {
          ...m,
          assetTag: asset?.assetTag ?? 'Unknown',
          assetModel: asset?.model ?? 'Unknown',
          assetStatus: asset?.status ?? 'Under Maintenance',
          assetCondition: asset?.condition ?? 'Damaged',
          hasPendingDisposal,
        };
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async sendForRepair(input: {
    assetId: string;
    issueDescription: string;
    serviceDate: string;
    vendorRef?: string;
    cost?: number | null;
  }): Promise<MaintenanceRecord> {
    await delay(100);
    const user = requireAuth('POST /maintenance');
    requireRole(user, canUseLifecycleActions, 'Only the IT Coordinator can send assets for repair.');

    const issue = cleanText(input.issueDescription);
    const fieldErrors: Record<string, string> = {};
    if (!isNonEmpty(issue)) fieldErrors.issueDescription = 'Describe the issue to repair.';
    if (!isNonEmpty(input.serviceDate)) fieldErrors.serviceDate = 'Service date is required.';
    if (Object.keys(fieldErrors).length) {
      throw new ApiError({ status: 400, code: 'VALIDATION_ERROR', message: 'Please correct the highlighted fields.', fieldErrors });
    }

    const db = loadDb();
    const asset = db.assets.find((a) => a.id === input.assetId);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });
    if (asset.status !== 'Available' && asset.status !== 'Under Maintenance') {
      throw new ApiError({
        status: 409,
        code: 'INVALID_STATUS',
        message: `${asset.assetTag} is "${asset.status}". Return the asset first before sending it for repair.`,
      });
    }

    const now = new Date().toISOString();
    const rec: MaintenanceRecord = {
      id: uid('mnt'),
      assetId: asset.id,
      issueDescription: issue,
      serviceDate: input.serviceDate,
      vendorRef: cleanText(input.vendorRef ?? '') || undefined,
      cost: input.cost ?? null,
      completed: false,
      completedAt: null,
      reportedById: user.id,
      createdAt: now,
      updatedAt: now,
    };

    asset.status = 'Under Maintenance';
    asset.updatedAt = now;
    db.maintenance.push(rec);

    addEvent(
      db,
      asset.id,
      'MAINTENANCE_STARTED',
      'Sent for repair',
      `${issue}${rec.vendorRef ? ` (Ref: ${rec.vendorRef})` : ''}`,
      user
    );
    saveDb(db);
    return rec;
  },

  async completeRepair(input: {
    assetId: string;
    recordId?: string;
    resolutionNotes?: string;
    vendorRef?: string;
    cost?: number | null;
    newCondition?: AssetCondition;
  }): Promise<MaintenanceRecord> {
    await delay(100);
    const user = requireAuth('POST /maintenance/complete');
    requireRole(user, canUseLifecycleActions, 'Only the IT Coordinator can complete repairs.');

    const db = loadDb();
    const asset = db.assets.find((a) => a.id === input.assetId);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });
    if (asset.status !== 'Under Maintenance') {
      throw new ApiError({ status: 409, code: 'INVALID_STATUS', message: `${asset.assetTag} is not currently Under Maintenance.` });
    }

    const now = new Date().toISOString();
    let rec =
      (input.recordId ? db.maintenance.find((m) => m.id === input.recordId) : null) ??
      db.maintenance.find((m) => m.assetId === asset.id && !m.completed);

    if (!rec) {
      rec = {
        id: uid('mnt'),
        assetId: asset.id,
        issueDescription: 'Maintenance inspection & repair',
        serviceDate: todayIsoDate(),
        vendorRef: cleanText(input.vendorRef ?? '') || undefined,
        cost: input.cost ?? null,
        completed: true,
        completedAt: now,
        resolutionNotes: cleanText(input.resolutionNotes ?? ''),
        reportedById: user.id,
        createdAt: now,
        updatedAt: now,
      };
      db.maintenance.push(rec);
    } else {
      rec.completed = true;
      rec.completedAt = now;
      rec.updatedAt = now;
      if (input.vendorRef !== undefined) rec.vendorRef = cleanText(input.vendorRef) || undefined;
      if (input.cost !== undefined) rec.cost = input.cost;
      rec.resolutionNotes = cleanText(input.resolutionNotes ?? rec.resolutionNotes ?? '');
    }

    // Complete repair moves asset back to Available
    asset.status = 'Available';
    asset.condition = input.newCondition ?? (asset.condition === 'Beyond Repair' ? 'Fair' : 'Good');
    asset.updatedAt = now;

    addEvent(
      db,
      asset.id,
      'MAINTENANCE_COMPLETED',
      'Repair completed',
      `Returned to Available (${asset.condition}).${rec.resolutionNotes ? ` Notes: ${rec.resolutionNotes}` : ''}`,
      user
    );
    saveDb(db);
    return rec;
  },

  // ---------------- TRANSFERS & DISPOSALS & APPROVALS (SHYAM) ----------------
  async listRequests(): Promise<
    Array<
      ApprovalRequest & {
        assetTag: string;
        assetModel: string;
        assetStatus: AssetStatus;
        requestedByName: string;
        approverName: string | null;
        sourceLocationName?: string;
        destinationLocationName?: string;
      }
    >
  > {
    await delay(60);
    requireAuth('GET /approvals');
    const db = loadDb();
    return db.approvals
      .map((r) => {
        const asset = db.assets.find((a) => a.id === r.assetId);
        const reqUser = DEMO_ACCOUNTS.find((a) => a.user.id === r.requestedById)?.user;
        const appUser = r.approverId ? DEMO_ACCOUNTS.find((a) => a.user.id === r.approverId)?.user : null;
        return {
          ...r,
          assetTag: asset?.assetTag ?? 'Unknown',
          assetModel: asset?.model ?? 'Unknown',
          assetStatus: asset?.status ?? 'Available',
          requestedByName: reqUser?.name ?? 'IT Coordinator',
          approverName: appUser?.name ?? null,
          sourceLocationName: r.sourceLocationId
            ? db.locations.find((l) => l.id === r.sourceLocationId)?.name
            : undefined,
          destinationLocationName: r.destinationLocationId
            ? db.locations.find((l) => l.id === r.destinationLocationId)?.name
            : undefined,
        };
      })
      .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  },

  async requestTransfer(input: { assetId: string; destinationLocationId: string; reason?: string }): Promise<ApprovalRequest> {
    await delay(100);
    const user = requireAuth('POST /transfers');
    requireRole(user, canUseLifecycleActions, 'Only the IT Coordinator can request asset transfers.');

    const db = loadDb();
    const asset = db.assets.find((a) => a.id === input.assetId);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });

    if (asset.status !== 'Available') {
      throw new ApiError({
        status: 409,
        code: 'INVALID_STATUS',
        message: `Only Available assets can be transferred. ${asset.assetTag} is currently "${asset.status}". Return it first to reassign.`,
      });
    }
    if (db.approvals.some((r) => r.assetId === asset.id && r.status === 'Pending')) {
      throw new ApiError({
        status: 409,
        code: 'PENDING_REQUEST_EXISTS',
        message: `${asset.assetTag} already has a Pending approval request.`,
      });
    }
    if (!isNonEmpty(input.destinationLocationId) || input.destinationLocationId === asset.locationId) {
      throw new ApiError({
        status: 400,
        code: 'VALIDATION_ERROR',
        message: 'Choose a destination location different from the current location.',
        fieldErrors: { destinationLocationId: 'Destination must be different from current location.' },
      });
    }

    const srcName = db.locations.find((l) => l.id === asset.locationId)?.name ?? 'Unknown';
    const dstName = db.locations.find((l) => l.id === input.destinationLocationId)?.name ?? 'Unknown';

    const req: ApprovalRequest = {
      id: uid('req'),
      type: 'TRANSFER',
      assetId: asset.id,
      requestedById: user.id,
      requestedAt: new Date().toISOString(),
      status: 'Pending',
      sourceLocationId: asset.locationId,
      destinationLocationId: input.destinationLocationId,
      reason: cleanText(input.reason ?? '') || undefined,
      approverId: null,
      decidedAt: null,
      approverComment: null,
    };

    db.approvals.push(req);
    addEvent(
      db,
      asset.id,
      'TRANSFER_REQUESTED',
      'Transfer requested',
      `${srcName} → ${dstName} (Pending approval). Asset stays at ${srcName} until approved.${req.reason ? ` Reason: ${req.reason}` : ''}`,
      user
    );
    saveDb(db);
    return req;
  },

  async requestDisposal(input: { assetId: string; reason: string }): Promise<ApprovalRequest> {
    await delay(100);
    const user = requireAuth('POST /disposals');
    requireRole(user, canUseLifecycleActions, 'Only the IT Coordinator can request asset disposal.');

    const reason = cleanText(input.reason);
    if (!isNonEmpty(reason)) {
      throw new ApiError({
        status: 400, code: 'VALIDATION_ERROR', message: 'A disposal reason is required.',
        fieldErrors: { reason: 'Please explain why this asset should be retired.' },
      });
    }

    const db = loadDb();
    const asset = db.assets.find((a) => a.id === input.assetId);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });

    if (asset.status !== 'Available' && asset.status !== 'Under Maintenance') {
      throw new ApiError({
        status: 409,
        code: 'INVALID_STATUS',
        message: `Only Available or Under Maintenance assets can be requested for disposal. ${asset.assetTag} is "${asset.status}".`,
      });
    }
    if (db.approvals.some((r) => r.assetId === asset.id && r.status === 'Pending')) {
      throw new ApiError({
        status: 409,
        code: 'PENDING_REQUEST_EXISTS',
        message: `${asset.assetTag} already has a Pending request. Wait for the approver decision first.`,
      });
    }

    const req: ApprovalRequest = {
      id: uid('req'),
      type: 'DISPOSAL',
      assetId: asset.id,
      requestedById: user.id,
      requestedAt: new Date().toISOString(),
      status: 'Pending',
      reason,
      approverId: null,
      decidedAt: null,
      approverComment: null,
    };

    db.approvals.push(req);
    addEvent(
      db,
      asset.id,
      'DISPOSAL_REQUESTED',
      'Disposal requested',
      `Pending approval. Reason: ${reason}`,
      user
    );
    saveDb(db);
    return req;
  },

  async decideApproval(input: { requestId: string; decision: 'Approved' | 'Rejected'; comment: string }): Promise<ApprovalRequest> {
    await delay(110);
    const user = requireAuth(`POST /approvals/${input.requestId}/decision`);
    requireRole(user, canDecideApprovals, 'Only an Approver can approve or reject transfer and disposal requests.');

    const db = loadDb();
    const req = db.approvals.find((r) => r.id === input.requestId);
    if (!req) throw new ApiError({ status: 404, code: 'REQUEST_NOT_FOUND', message: 'Approval request not found.' });
    if (req.status !== 'Pending') {
      throw new ApiError({ status: 409, code: 'ALREADY_DECIDED', message: `This request was already ${req.status}.` });
    }
    const asset = db.assets.find((a) => a.id === req.assetId);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });

    const comment = cleanText(input.comment);
    const now = new Date().toISOString();
    req.status = input.decision;
    req.approverId = user.id;
    req.decidedAt = now;
    req.approverComment = comment || (input.decision === 'Approved' ? 'Approved.' : 'Rejected.');

    if (req.type === 'TRANSFER') {
      const srcName = db.locations.find((l) => l.id === req.sourceLocationId)?.name ?? 'Unknown';
      const dstName = db.locations.find((l) => l.id === req.destinationLocationId)?.name ?? 'Unknown';
      if (input.decision === 'Approved' && req.destinationLocationId) {
        asset.locationId = req.destinationLocationId;
        asset.updatedAt = now;
        addEvent(db, asset.id, 'TRANSFER_APPROVED', 'Transfer approved', `Moved ${srcName} → ${dstName}. Comment: ${req.approverComment}`, user);
      } else {
        addEvent(db, asset.id, 'TRANSFER_REJECTED', 'Transfer rejected', `Stays at ${srcName}. Comment: ${req.approverComment}`, user);
      }
    } else {
      if (input.decision === 'Approved') {
        asset.status = 'Retired';
        asset.currentCustodianId = null;
        asset.currentAllocationId = null;
        asset.updatedAt = now;
        // Close any open maintenance record automatically
        db.maintenance
          .filter((m) => m.assetId === asset.id && !m.completed)
          .forEach((m) => {
            m.completed = true;
            m.completedAt = now;
            m.resolutionNotes = 'Closed upon approved disposal / retirement.';
            m.updatedAt = now;
          });
        addEvent(db, asset.id, 'DISPOSAL_APPROVED', 'Disposal approved → Retired', `Asset permanently retired. Comment: ${req.approverComment}`, user);
      } else {
        addEvent(db, asset.id, 'DISPOSAL_REJECTED', 'Disposal rejected', `Asset status remains ${asset.status}. Comment: ${req.approverComment}`, user);
      }
    }

    saveDb(db);
    return req;
  },

  // ---------------- LOST & FOUND (SHYAM — COORDINATOR ONLY) ----------------
  async listLostReports(): Promise<
    Array<LostReport & { assetTag: string; assetModel: string; assetStatus: AssetStatus; markedLostByName: string; foundByName: string | null }>
  > {
    await delay(60);
    const user = requireAuth('GET /lost');
    requireRole(user, canManageLost, 'Only the IT Coordinator can access the Lost & Found console.');
    const db = loadDb();
    return db.lostReports
      .map((l) => {
        const asset = db.assets.find((a) => a.id === l.assetId);
        const lostBy = DEMO_ACCOUNTS.find((a) => a.user.id === l.markedLostById)?.user;
        const foundBy = l.foundById ? DEMO_ACCOUNTS.find((a) => a.user.id === l.foundById)?.user : null;
        return {
          ...l,
          assetTag: asset?.assetTag ?? 'Unknown',
          assetModel: asset?.model ?? 'Unknown',
          assetStatus: asset?.status ?? 'Lost',
          markedLostByName: lostBy?.name ?? 'IT Coordinator',
          foundByName: foundBy?.name ?? null,
        };
      })
      .sort((a, b) => b.markedLostAt.localeCompare(a.markedLostAt));
  },

  async markAsLost(input: { assetId: string; note: string }): Promise<LostReport> {
    await delay(100);
    const user = requireAuth('POST /assets/lost');
    requireRole(user, canManageLost, 'Only the IT Coordinator can mark assets as Lost.');

    const note = cleanText(input.note);
    if (!isNonEmpty(note)) {
      throw new ApiError({
        status: 400, code: 'VALIDATION_ERROR', message: 'A note is required when marking an asset as Lost.',
        fieldErrors: { note: 'Please enter where/when the asset was last seen.' },
      });
    }

    const db = loadDb();
    const asset = db.assets.find((a) => a.id === input.assetId);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });
    if (asset.status === 'Retired' || asset.status === 'Lost') {
      throw new ApiError({ status: 409, code: 'INVALID_STATUS', message: `${asset.assetTag} is already "${asset.status}".` });
    }

    let closedAllocationId: string | null = null;
    if (asset.currentAllocationId) {
      const alc = db.allocations.find((a) => a.id === asset.currentAllocationId);
      if (alc && alc.status === 'Active') {
        alc.status = 'Closed (Lost)';
        alc.actualReturnDate = todayIsoDate();
        closedAllocationId = alc.id;
      }
    }

    const now = new Date().toISOString();
    const report: LostReport = {
      id: uid('lost'),
      assetId: asset.id,
      markedLostById: user.id,
      markedLostAt: now,
      lostNote: note,
      closedAllocationId,
      foundAt: null,
      foundById: null,
      foundResultingStatus: null,
      foundNote: null,
    };

    asset.status = 'Lost';
    asset.currentCustodianId = null;
    asset.currentAllocationId = null;
    asset.updatedAt = now;

    db.lostReports.push(report);
    addEvent(
      db,
      asset.id,
      'MARKED_LOST',
      'Marked as Lost',
      `${closedAllocationId ? `Closed open allocation ${closedAllocationId}. ` : ''}Note: ${note}`,
      user
    );
    saveDb(db);
    return report;
  },

  async markAsFound(input: {
    assetId: string;
    resultingStatus: 'Available' | 'Under Maintenance';
    note: string;
  }): Promise<Asset> {
    await delay(100);
    const user = requireAuth('POST /assets/found');
    requireRole(user, canManageLost, 'Only the IT Coordinator can mark assets as found.');

    const db = loadDb();
    const asset = db.assets.find((a) => a.id === input.assetId);
    if (!asset) throw new ApiError({ status: 404, code: 'ASSET_NOT_FOUND', message: 'Asset not found.' });
    if (asset.status !== 'Lost') {
      throw new ApiError({ status: 409, code: 'INVALID_STATUS', message: `${asset.assetTag} is currently "${asset.status}", not Lost.` });
    }

    const now = new Date().toISOString();
    const openLost = db.lostReports.find((l) => l.assetId === asset.id && !l.foundAt);
    if (openLost) {
      openLost.foundAt = now;
      openLost.foundById = user.id;
      openLost.foundResultingStatus = input.resultingStatus;
      openLost.foundNote = cleanText(input.note) || 'Recovered and verified by coordinator.';
    }

    asset.status = input.resultingStatus;
    if (input.resultingStatus === 'Under Maintenance') {
      db.maintenance.push({
        id: uid('mnt'),
        assetId: asset.id,
        issueDescription: `Post-recovery inspection: ${cleanText(input.note) || 'Check condition after Lost recovery.'}`,
        serviceDate: todayIsoDate(),
        completed: false,
        completedAt: null,
        reportedById: user.id,
        createdAt: now,
        updatedAt: now,
      });
    }
    asset.updatedAt = now;

    addEvent(
      db,
      asset.id,
      'MARKED_FOUND',
      `Marked as found → ${input.resultingStatus}`,
      cleanText(input.note) || 'Asset recovered and returned to inventory.',
      user
    );
    saveDb(db);
    return asset;
  },

  // ---------------- DASHBOARD & REPORTS ----------------
  async getDashboardSummary(): Promise<DashboardSummary> {
    await delay(60);
    requireAuth('GET /reports/dashboard');
    const db = loadDb();

    const byStatus: Record<AssetStatus, number> = {
      Available: 0,
      Allocated: 0,
      'Under Maintenance': 0,
      Retired: 0,
      Lost: 0,
    };
    db.assets.forEach((a) => {
      byStatus[a.status] += 1;
    });

    const sumOfStatusCounts = Object.values(byStatus).reduce((sum, n) => sum + n, 0);

    const byLocation = db.locations.map((loc) => {
      const inLoc = db.assets.filter((a) => a.locationId === loc.id);
      return {
        locationId: loc.id,
        locationName: loc.name,
        count: inLoc.length,
        availableCount: inLoc.filter((a) => a.status === 'Available').length,
      };
    });

    const byCategory = db.categories.map((cat) => ({
      categoryId: cat.id,
      categoryName: cat.name,
      count: db.assets.filter((a) => a.categoryId === cat.id).length,
    }));

    const pendingTransfersCount = db.approvals.filter((r) => r.status === 'Pending' && r.type === 'TRANSFER').length;
    const pendingDisposalsCount = db.approvals.filter((r) => r.status === 'Pending' && r.type === 'DISPOSAL').length;

    const overdueAllocationsCount = db.allocations.filter((alc) => isOverdue(alc.expectedReturnDate, alc.status)).length;
    const awaitingAckCount = db.allocations.filter(
      (alc) => alc.status === 'Active' && alc.acknowledgementStatus === 'Waiting for acknowledgement'
    ).length;

    const recentEvents = [...db.events]
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 8)
      .map((evt) => {
        const asset = db.assets.find((a) => a.id === evt.assetId);
        return {
          ...evt,
          assetTag: asset?.assetTag ?? '—',
          model: asset?.model ?? '—',
        };
      });

    return {
      totalAssets: db.assets.length,
      byStatus,
      byLocation,
      byCategory,
      pendingApprovalsCount: pendingTransfersCount + pendingDisposalsCount,
      pendingTransfersCount,
      pendingDisposalsCount,
      overdueAllocationsCount,
      awaitingAckCount,
      recentEvents,
      reconciled: sumOfStatusCounts === db.assets.length,
      sumOfStatusCounts,
    };
  },

  // ---------------- E2E TEST MATRIX ----------------
  async getTestCases(): Promise<E2ETestCase[]> {
    requireAuth('GET /qa/test-cases');
    return loadDb().testCases;
  },

  async updateTestCase(id: string, patch: Partial<Pick<E2ETestCase, 'status' | 'severity' | 'notes'>>): Promise<E2ETestCase> {
    requireAuth(`PATCH /qa/test-cases/${id}`);
    const db = loadDb();
    const tc = db.testCases.find((t) => t.id === id);
    if (!tc) throw new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Test case not found.' });
    Object.assign(tc, patch, { updatedAt: new Date().toISOString() });
    saveDb(db);
    return tc;
  },
};
