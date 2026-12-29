import { describe, it, expect } from 'vitest';
import { ApiError, setSimulatedFault } from '../api/client';
import { mockApi } from '../api/mockDb';
import { sanitizeCsvCell, getSafeRedirectPath } from '../utils/format';

describe('Security & Request Failure Handling', () => {
  it('neutralizes CSV formula injection payloads (CWE-1236)', () => {
    expect(sanitizeCsvCell('=CMD|"/C calc"!A0')).toBe(`"'=CMD|""/C calc""!A0"`);
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe(`"'+SUM(A1:A2)"`);
    expect(sanitizeCsvCell('@evil')).toBe(`"'@evil"`);
    expect(sanitizeCsvCell('Normal Laptop')).toBe(`"Normal Laptop"`);
  });

  it('prevents open-redirect URLs after login', () => {
    expect(getSafeRedirectPath('https://evil.example/phish')).toBe('/dashboard');
    expect(getSafeRedirectPath('//evil.example')).toBe('/dashboard');
    expect(getSafeRedirectPath('/login')).toBe('/dashboard');
    expect(getSafeRedirectPath('/assets/ast-1')).toBe('/assets/ast-1');
  });

  it('handles simulated 403, 409, 500, timeout, and offline errors gracefully', async () => {
    await mockApi.login('coordinator@ams.demo', 'Coord@123');

    const cases: Array<[Parameters<typeof setSimulatedFault>[0], number]> = [
      ['403_FORBIDDEN', 403],
      ['404_NOT_FOUND', 404],
      ['409_CONFLICT', 409],
      ['500_SERVER_ERROR', 500],
      ['TIMEOUT', 408],
      ['NETWORK_OFFLINE', 0],
    ];

    for (const [fault, expectedStatus] of cases) {
      setSimulatedFault(fault, true);
      await expect(mockApi.getDashboardSummary()).rejects.toSatisfy(
        (err: unknown) => err instanceof ApiError && err.status === expectedStatus
      );
    }
  });

  it('refuses Admin from calling Coordinator-only or Approver-only endpoints', async () => {
    await mockApi.login('admin@ams.demo', 'Admin@123');
    await expect(
      mockApi.allocateAsset({
        assetId: 'ast-1',
        employeeId: 'emp-1',
        issueDate: '2026-01-10',
        expectedReturnDate: '2026-02-10',
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 403);

    await expect(
      mockApi.decideApproval({ requestId: 'req-1', decision: 'Approved', comment: 'Forged' })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 403);
  });

  it('reconciles dashboard status counts with total assets', async () => {
    await mockApi.login('admin@ams.demo', 'Admin@123');
    const summary = await mockApi.getDashboardSummary();
    const assets = await mockApi.getAllAssetsUnpaginated();
    expect(summary.totalAssets).toBe(assets.length);
    expect(summary.sumOfStatusCounts).toBe(assets.length);
    expect(summary.reconciled).toBe(true);
  });

  it('ensures QR code reference contains no email or personal details', async () => {
    await mockApi.login('admin@ams.demo', 'Admin@123');
    const allocatedAsset = await mockApi.getAssetById('ast-2');
    expect(allocatedAsset.qrRef).toBe('AMS:ASSET:ast-2:LAP-0002');
    expect(allocatedAsset.qrRef).not.toContain('@');
    expect(allocatedAsset.qrRef).not.toContain('Arjun');
  });
});
