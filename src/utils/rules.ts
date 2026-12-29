import type { AssetCondition, AssetStatus, UserRole, ApprovalRequest } from '../types/ams';

/**
 * Single source of truth for all AMS business & RBAC rules.
 * Mirrors backend Spring Security + Service-layer validation.
 */

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrator',
  COORDINATOR: 'IT Coordinator',
  APPROVER: 'Approver / Manager',
  EMPLOYEE: 'Employee',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  ADMIN: 'Registers assets, manages categories & locations, monitors totals.',
  COORDINATOR: 'Allocates, returns, transfers, repairs, disposes & manages Lost assets.',
  APPROVER: 'Reviews and approves or rejects transfer & disposal requests.',
  EMPLOYEE: 'Uses the AMS Android app to view and acknowledge assigned assets.',
};

/** Determines resulting asset status from return condition. NEVER returns Retired. */
export function getStatusAfterReturn(condition: AssetCondition): 'Available' | 'Under Maintenance' {
  switch (condition) {
    case 'New':
    case 'Good':
    case 'Fair':
      return 'Available';
    case 'Damaged':
    case 'Beyond Repair':
      return 'Under Maintenance';
  }
}

export function getConditionGuidance(condition: AssetCondition): string {
  switch (condition) {
    case 'New':
      return 'Asset returns to stock as Available immediately.';
    case 'Good':
      return 'Ready for reuse — status becomes Available.';
    case 'Fair':
      return 'Usable with normal wear — status becomes Available.';
    case 'Damaged':
      return 'Requires inspection/repair — moves to Under Maintenance.';
    case 'Beyond Repair':
      return 'Moves to Under Maintenance. Request disposal to retire it after approval.';
  }
}

/** RBAC helpers */
export const canRegisterOrEditAssets = (role: UserRole): boolean => role === 'ADMIN';
export const canManageCategoriesAndLocations = (role: UserRole): boolean => role === 'ADMIN';
export const canUseLifecycleActions = (role: UserRole): boolean => role === 'COORDINATOR';
export const canManageLost = (role: UserRole): boolean => role === 'COORDINATOR';
export const canDecideApprovals = (role: UserRole): boolean => role === 'APPROVER';
export const canViewRequests = (role: UserRole): boolean =>
  role === 'APPROVER' || role === 'COORDINATOR';
export const canAccessWebPortal = (role: UserRole): boolean => role !== 'EMPLOYEE';

export interface AssetActionVisibility {
  allocate: boolean;
  returnAsset: boolean;
  transfer: boolean;
  sendForRepair: boolean;
  completeRepair: boolean;
  requestDisposal: boolean;
  markAsLost: boolean;
  markAsFound: boolean;
}

/**
 * Exact action button visibility matrix per Shyam's PDF (pages 2–3, 7, 8–9).
 * Admin and Approver see NONE of these buttons.
 * Retired assets have NO action buttons left.
 * Transfer & Request disposal are hidden while a Pending request already exists.
 */
export function getVisibleAssetActions(
  role: UserRole,
  status: AssetStatus,
  hasPendingRequest: boolean
): AssetActionVisibility {
  const none: AssetActionVisibility = {
    allocate: false,
    returnAsset: false,
    transfer: false,
    sendForRepair: false,
    completeRepair: false,
    requestDisposal: false,
    markAsLost: false,
    markAsFound: false,
  };

  if (role !== 'COORDINATOR') return none;

  switch (status) {
    case 'Available':
      return {
        ...none,
        allocate: true,
        transfer: !hasPendingRequest,
        sendForRepair: true,
        requestDisposal: !hasPendingRequest,
        markAsLost: true,
      };
    case 'Allocated':
      return {
        ...none,
        returnAsset: true,
        markAsLost: true,
      };
    case 'Under Maintenance':
      return {
        ...none,
        completeRepair: true,
        requestDisposal: !hasPendingRequest,
        markAsLost: true,
      };
    case 'Lost':
      return {
        ...none,
        markAsFound: true,
      };
    case 'Retired':
      return none;
  }
}

export function describePendingRequest(req: ApprovalRequest | null): string | null {
  if (!req || req.status !== 'Pending') return null;
  return req.type === 'TRANSFER'
    ? 'A transfer request is currently Pending approval. New transfer or disposal requests are blocked until decided.'
    : 'A disposal request is currently Pending approval. New transfer or disposal requests are blocked until decided.';
}
