import { describe, it, expect } from 'vitest';
import { mockApi } from '../api/mockDb';
import { ApiError } from '../api/client';

describe('Full End-to-End Lifecycle & Conflict Handling', () => {
  it('completes main path: register -> allocate -> acknowledge -> return -> allocate again', async () => {
    // 1. Admin registers unique asset
    await mockApi.login('admin@ams.demo', 'Admin@123');
    const created = await mockApi.registerAsset({
      assetTag: 'LAP-9901',
      serialNumber: 'SN-E2E-9901',
      categoryId: 'cat-laptop',
      make: 'Lenovo',
      model: 'ThinkPad E14 Test',
      locationId: 'loc-chn',
      purchaseDate: '2026-01-01',
      warrantyEndDate: '2029-01-01',
      condition: 'New',
    });
    expect(created.status).toBe('Available');

    // Duplicate tag refused with 409
    await expect(
      mockApi.registerAsset({
        assetTag: 'LAP-9901',
        serialNumber: 'SN-E2E-9902',
        categoryId: 'cat-laptop',
        make: 'Dell',
        model: 'Latitude',
        locationId: 'loc-chn',
        purchaseDate: '2026-01-01',
        warrantyEndDate: '2029-01-01',
        condition: 'New',
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 409 && Boolean(err.fieldErrors?.assetTag));

    // 2. Coordinator allocates asset
    await mockApi.login('coordinator@ams.demo', 'Coord@123');
    const alc1 = await mockApi.allocateAsset({
      assetId: created.id,
      employeeId: 'emp-1',
      issueDate: '2026-01-05',
      expectedReturnDate: '2026-02-05',
    });
    expect(alc1.acknowledgementStatus).toBe('Waiting for acknowledgement');

    // Second allocation while Allocated is refused with 409
    await expect(
      mockApi.allocateAsset({
        assetId: created.id,
        employeeId: 'emp-2',
        issueDate: '2026-01-06',
        expectedReturnDate: '2026-02-06',
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 409);

    // 3. Employee acknowledges receipt (simulated Android app)
    const acked = await mockApi.simulateEmployeeAcknowledge(alc1.id);
    expect(acked.acknowledgementStatus).toBe('Acknowledged');
    expect(acked.acknowledgedAt).toBeTruthy();

    // 4. Coordinator returns as Damaged -> Under Maintenance
    const retDamaged = await mockApi.returnAsset({
      assetId: created.id,
      returnDate: '2026-01-10',
      condition: 'Damaged',
      notes: 'Trackpad glitch',
    });
    expect(retDamaged.resultingStatus).toBe('Under Maintenance');

    // Cannot allocate while Under Maintenance
    await expect(
      mockApi.allocateAsset({
        assetId: created.id,
        employeeId: 'emp-2',
        issueDate: '2026-01-11',
        expectedReturnDate: '2026-02-11',
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 409);

    // 5. Complete repair -> Available again
    await mockApi.completeRepair({ assetId: created.id, resolutionNotes: 'Trackpad replaced' });
    const afterRepair = await mockApi.getAssetById(created.id);
    expect(afterRepair.status).toBe('Available');

    // 6. Re-allocate to another employee
    const alc2 = await mockApi.allocateAsset({
      assetId: created.id,
      employeeId: 'emp-2',
      issueDate: '2026-01-12',
      expectedReturnDate: '2026-02-12',
    });
    expect(alc2.employeeId).toBe('emp-2');

    // 7. Full immutable history verified
    const hist = await mockApi.getAssetHistory(created.id);
    expect(hist.length).toBeGreaterThanOrEqual(6);
    expect(hist[0].type).toBe('REGISTERED');
  });

  it('rejects return date before issue date with 400 validation error', async () => {
    await mockApi.login('coordinator@ams.demo', 'Coord@123');
    await expect(
      mockApi.allocateAsset({
        assetId: 'ast-1',
        employeeId: 'emp-1',
        issueDate: '2026-02-10',
        expectedReturnDate: '2026-02-01',
      })
    ).rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 400 && Boolean(err.fieldErrors?.expectedReturnDate));
  });

  it('runs transfer approval, disposal retirement, and Lost/Found closing open allocation', async () => {
    // Transfer approved updates location; rejected leaves unchanged
    await mockApi.login('coordinator@ams.demo', 'Coord@123');
    const trReq = await mockApi.requestTransfer({ assetId: 'ast-12', destinationLocationId: 'loc-blr' });
    await expect(mockApi.requestDisposal({ assetId: 'ast-12', reason: 'Duplicate pending test' }))
      .rejects.toSatisfy((err: unknown) => err instanceof ApiError && err.status === 409);

    await mockApi.login('approver@ams.demo', 'Approve@123');
    await mockApi.decideApproval({ requestId: trReq.id, decision: 'Approved', comment: 'Move approved' });
    const moved = await mockApi.getAssetById('ast-12');
    expect(moved.locationId).toBe('loc-blr');

    // Approving pending disposal request req-2 retires ast-11 permanently
    await mockApi.decideApproval({ requestId: 'req-2', decision: 'Approved', comment: 'Approved for e-waste' });
    const retired = await mockApi.getAssetById('ast-11');
    expect(retired.status).toBe('Retired');

    // Coordinator marks Allocated ast-2 Lost -> closes its open allocation
    await mockApi.login('coordinator@ams.demo', 'Coord@123');
    const lostRep = await mockApi.markAsLost({ assetId: 'ast-2', note: 'Missing from transit locker' });
    expect(lostRep.closedAllocationId).toBe('alc-1');
    expect((await mockApi.getAssetById('ast-2')).status).toBe('Lost');

    // Mark found -> Available
    await mockApi.markAsFound({ assetId: 'ast-2', resultingStatus: 'Available', note: 'Found in conference room' });
    expect((await mockApi.getAssetById('ast-2')).status).toBe('Available');
  });
});
