import { API_CONFIG, httpRequest } from './client';
import { mockApi } from './mockDb';
import type {
  Allocation,
  ApprovalRequest,
  Asset,
  AssetCondition,
  AssetEnriched,
  AssetEvent,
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
} from '../types/ams';

export type EnrichedAllocation = Allocation & {
  assetTag: string;
  assetModel: string;
  assetStatus: AssetStatus;
  employeeName: string;
  employeeEmail: string;
  coordinatorName: string;
  overdue: boolean;
};

export type EnrichedMaintenance = MaintenanceRecord & {
  assetTag: string;
  assetModel: string;
  assetStatus: AssetStatus;
  assetCondition: AssetCondition;
  hasPendingDisposal: boolean;
};

export type EnrichedApprovalRequest = ApprovalRequest & {
  assetTag: string;
  assetModel: string;
  assetStatus: AssetStatus;
  requestedByName: string;
  approverName: string | null;
  sourceLocationName?: string;
  destinationLocationName?: string;
};

export type EnrichedLostReport = LostReport & {
  assetTag: string;
  assetModel: string;
  assetStatus: AssetStatus;
  markedLostByName: string;
  foundByName: string | null;
};

/**
 * Unified API facade. Automatically routes to:
 *  - Built-in mock backend (VITE_USE_MOCK_API !== 'false') for instant standalone demos & tests
 *  - Sumedh's real Spring Boot REST API (VITE_USE_MOCK_API === 'false') with zero UI code changes
 */
const useMock = () => API_CONFIG.useMock;

export const amsService = {
  // Auth
  login: (email: string, password: string): Promise<AuthSession> =>
    useMock()
      ? mockApi.login(email, password)
      : httpRequest<AuthSession>('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }),

  logout: (): Promise<void> =>
    useMock() ? mockApi.logout() : httpRequest<void>('/auth/logout', { method: 'POST' }),

  // Categories & Locations
  getCategories: (): Promise<Category[]> =>
    useMock() ? mockApi.getCategories() : httpRequest<Category[]>('/categories'),

  createCategory: (input: { name: string; description: string }): Promise<Category> =>
    useMock()
      ? mockApi.createCategory(input)
      : httpRequest<Category>('/categories', { method: 'POST', body: JSON.stringify(input) }),

  updateCategory: (id: string, input: { name: string; description: string }): Promise<Category> =>
    useMock()
      ? mockApi.updateCategory(id, input)
      : httpRequest<Category>(`/categories/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),

  getLocations: (): Promise<Location[]> =>
    useMock() ? mockApi.getLocations() : httpRequest<Location[]>('/locations'),

  createLocation: (input: {
    name: string;
    building: string;
    city: string;
    description: string;
  }): Promise<Location> =>
    useMock()
      ? mockApi.createLocation(input)
      : httpRequest<Location>('/locations', { method: 'POST', body: JSON.stringify(input) }),

  updateLocation: (
    id: string,
    input: { name: string; building: string; city: string; description: string }
  ): Promise<Location> =>
    useMock()
      ? mockApi.updateLocation(id, input)
      : httpRequest<Location>(`/locations/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),

  getEmployees: (): Promise<EmployeeProfile[]> =>
    useMock() ? mockApi.getEmployees() : httpRequest<EmployeeProfile[]>('/employees'),

  // Assets
  listAssets: (params: AssetFilterParams = {}): Promise<PaginatedResult<AssetEnriched>> => {
    if (useMock()) return mockApi.listAssets(params);
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return httpRequest<PaginatedResult<AssetEnriched>>(`/assets?${qs.toString()}`);
  },

  getAllAssetsUnpaginated: (): Promise<AssetEnriched[]> =>
    useMock()
      ? mockApi.getAllAssetsUnpaginated()
      : httpRequest<AssetEnriched[]>('/assets?pageSize=500'),

  getAssetById: (id: string): Promise<AssetEnriched> =>
    useMock()
      ? mockApi.getAssetById(id)
      : httpRequest<AssetEnriched>(`/assets/${encodeURIComponent(id)}`),

  getAssetByTag: (tag: string): Promise<AssetEnriched | null> =>
    useMock()
      ? mockApi.getAssetByTag(tag)
      : httpRequest<AssetEnriched | null>(`/assets/tag/${encodeURIComponent(tag)}`),

  registerAsset: (input: {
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
  }): Promise<AssetEnriched> =>
    useMock()
      ? mockApi.registerAsset(input)
      : httpRequest<AssetEnriched>('/assets', { method: 'POST', body: JSON.stringify(input) }),

  updateAsset: (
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
  ): Promise<AssetEnriched> =>
    useMock()
      ? mockApi.updateAsset(id, input)
      : httpRequest<AssetEnriched>(`/assets/${encodeURIComponent(id)}`, {
          method: 'PUT',
          body: JSON.stringify(input),
        }),

  getAssetHistory: (assetId: string): Promise<AssetEvent[]> =>
    useMock()
      ? mockApi.getAssetHistory(assetId)
      : httpRequest<AssetEvent[]>(`/assets/${encodeURIComponent(assetId)}/history`),

  // Allocations
  listAllocations: (): Promise<EnrichedAllocation[]> =>
    useMock() ? mockApi.listAllocations() : httpRequest<EnrichedAllocation[]>('/allocations'),

  allocateAsset: (input: {
    assetId: string;
    employeeId: string;
    issueDate: string;
    expectedReturnDate: string;
    notes?: string;
  }): Promise<Allocation> =>
    useMock()
      ? mockApi.allocateAsset(input)
      : httpRequest<Allocation>('/allocations', { method: 'POST', body: JSON.stringify(input) }),

  simulateEmployeeAcknowledge: (allocationId: string): Promise<Allocation> =>
    useMock()
      ? mockApi.simulateEmployeeAcknowledge(allocationId)
      : httpRequest<Allocation>(`/allocations/${encodeURIComponent(allocationId)}/acknowledge`, {
          method: 'POST',
        }),

  // Returns
  returnAsset: (input: {
    assetId: string;
    returnDate: string;
    condition: AssetCondition;
    notes: string;
  }): Promise<ReturnRecord> =>
    useMock()
      ? mockApi.returnAsset(input)
      : httpRequest<ReturnRecord>('/returns', { method: 'POST', body: JSON.stringify(input) }),

  // Maintenance
  listMaintenance: (): Promise<EnrichedMaintenance[]> =>
    useMock() ? mockApi.listMaintenance() : httpRequest<EnrichedMaintenance[]>('/maintenance'),

  sendForRepair: (input: {
    assetId: string;
    issueDescription: string;
    serviceDate: string;
    vendorRef?: string;
    cost?: number | null;
  }): Promise<MaintenanceRecord> =>
    useMock()
      ? mockApi.sendForRepair(input)
      : httpRequest<MaintenanceRecord>('/maintenance', {
          method: 'POST',
          body: JSON.stringify(input),
        }),

  completeRepair: (input: {
    assetId: string;
    recordId?: string;
    resolutionNotes?: string;
    vendorRef?: string;
    cost?: number | null;
    newCondition?: AssetCondition;
  }): Promise<MaintenanceRecord> =>
    useMock()
      ? mockApi.completeRepair(input)
      : httpRequest<MaintenanceRecord>('/maintenance/complete', {
          method: 'POST',
          body: JSON.stringify(input),
        }),

  // Transfers, Disposals, Approvals
  listRequests: (): Promise<EnrichedApprovalRequest[]> =>
    useMock() ? mockApi.listRequests() : httpRequest<EnrichedApprovalRequest[]>('/approvals'),

  requestTransfer: (input: {
    assetId: string;
    destinationLocationId: string;
    reason?: string;
  }): Promise<ApprovalRequest> =>
    useMock()
      ? mockApi.requestTransfer(input)
      : httpRequest<ApprovalRequest>('/transfers', {
          method: 'POST',
          body: JSON.stringify(input),
        }),

  requestDisposal: (input: { assetId: string; reason: string }): Promise<ApprovalRequest> =>
    useMock()
      ? mockApi.requestDisposal(input)
      : httpRequest<ApprovalRequest>('/disposals', {
          method: 'POST',
          body: JSON.stringify(input),
        }),

  decideApproval: (input: {
    requestId: string;
    decision: 'Approved' | 'Rejected';
    comment: string;
  }): Promise<ApprovalRequest> =>
    useMock()
      ? mockApi.decideApproval(input)
      : httpRequest<ApprovalRequest>(`/approvals/${encodeURIComponent(input.requestId)}/decision`, {
          method: 'POST',
          body: JSON.stringify({ decision: input.decision, comment: input.comment }),
        }),

  // Lost & Found
  listLostReports: (): Promise<EnrichedLostReport[]> =>
    useMock() ? mockApi.listLostReports() : httpRequest<EnrichedLostReport[]>('/lost'),

  markAsLost: (input: { assetId: string; note: string }): Promise<LostReport> =>
    useMock()
      ? mockApi.markAsLost(input)
      : httpRequest<LostReport>('/assets/lost', { method: 'POST', body: JSON.stringify(input) }),

  markAsFound: (input: {
    assetId: string;
    resultingStatus: 'Available' | 'Under Maintenance';
    note: string;
  }): Promise<Asset> =>
    useMock()
      ? mockApi.markAsFound(input)
      : httpRequest<Asset>('/assets/found', { method: 'POST', body: JSON.stringify(input) }),

  // Reports / Dashboard
  getDashboardSummary: (): Promise<DashboardSummary> =>
    useMock() ? mockApi.getDashboardSummary() : httpRequest<DashboardSummary>('/reports/dashboard'),

  // QA E2E Matrix
  getTestCases: (): Promise<E2ETestCase[]> => mockApi.getTestCases(),
  updateTestCase: (
    id: string,
    patch: Partial<Pick<E2ETestCase, 'status' | 'severity' | 'notes'>>
  ): Promise<E2ETestCase> => mockApi.updateTestCase(id, patch),
};
