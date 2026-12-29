import { describe, it, expect } from 'vitest';
import { getVisibleAssetActions, getStatusAfterReturn } from '../utils/rules';
import { mockApi } from '../api/mockDb';
import { ApiError } from '../api/client';

describe('Role-Based Action Buttons & Return Rules (Shyam)', () => {
  it('hides ALL lifecycle action buttons for Administrator and Approver', () => {
    for (const role of ['ADMIN', 'APPROVER'] as const) {
      for (const status of ['Available', 'Allocated', 'Under Maintenance', 'Lost', 'Retired'] as const) {
        const actions = getVisibleAssetActions(role, status, false);
        expect(Object.values(actions).some(Boolean)).toBe(false);
      }
    }
  });

  it('shows correct actions for Coordinator on Available asset', () => {
    const actions = getVisibleAssetActions('COORDINATOR', 'Available', false);
    expect(actions.allocate).toBe(true);
    expect(actions.transfer).toBe(true);
    expect(actions.sendForRepair).toBe(true);
    expect(actions.requestDisposal).toBe(true);
    expect(actions.markAsLost).toBe(true);
    expect(actions.returnAsset).toBe(false);
    expect(actions.markAsFound).toBe(false);
  });

  it('hides Transfer and Request disposal when a Pending request already exists', () => {
    const actions = getVisibleAssetActions('COORDINATOR', 'Available', true);
    expect(actions.transfer).toBe(false);
    expect(actions.requestDisposal).toBe(false);
    expect(actions.allocate).toBe(true);
  });

  it('shows NO action buttons on Retired assets even for Coordinator', () => {
    const actions = getVisibleAssetActions('COORDINATOR', 'Retired', false);
    expect(Object.values(actions).some(Boolean)).toBe(false);
  });

  it('maps return condition to Available or Under Maintenance and never Retired', () => {
    expect(getStatusAfterReturn('New')).toBe('Available');
    expect(getStatusAfterReturn('Good')).toBe('Available');
    expect(getStatusAfterReturn('Fair')).toBe('Available');
    expect(getStatusAfterReturn('Damaged')).toBe('Under Maintenance');
    expect(getStatusAfterReturn('Beyond Repair')).toBe('Under Maintenance');
  });

  it('enforces Lost & Found strictly for Coordinator at the API layer (403 for Admin)', async () => {
    await mockApi.login('admin@ams.demo', 'Admin@123');
    await expect(
      mockApi.markAsLost({ assetId: 'ast-1', note: 'Unauthorized attempt' })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 403);
  });
});
