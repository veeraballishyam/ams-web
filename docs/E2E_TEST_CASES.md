# AMS End-to-End Test Cases

Matches all 12 scenarios from the AMS Project Documentation & Shyam's Workflow PDF (pp. 11–12).

| ID | Scenario | Steps | Expected Result |
|---|---|---|---|
| **E2E-01** | Main path: register → allocate → acknowledge → return → allocate again | 1. Admin registers `LAP-9901`. 2. Coordinator allocates it to an employee. 3. Employee acknowledges receipt (Android / **Sim Ack**). 4. Coordinator returns it as `Good`. 5. Coordinator allocates it to another employee. | Each step succeeds; status transitions `Available → Allocated → Available → Allocated`. |
| **E2E-02** | Roles & access restrictions | Sign in as Admin, Coordinator, Approver, and Employee. Try opening `/admin/taxonomy` as Coordinator and `/lost` as Admin. | Each role sees only its own actions/menu. Restricted routes show HTTP 403. Employee is directed to Android app. |
| **E2E-03** | Unavailable assets | Inspect `Allocated`, `Under Maintenance`, `Retired`, and `Lost` assets. | `Allocate` button is hidden; direct API calls return `409 Conflict`. |
| **E2E-04** | Search & exact tag lookup | Search by serial/model, combine category + location + status filters, then type `LAP-0001`. | Filters work together; exact tag navigates directly to `/assets/:id`. Empty state shows reset button. |
| **E2E-05** | Asset history audit trail | Open any asset detail page after multiple actions. | Chronological oldest → newest events show actor, role, timestamp, and details; no edit/delete controls. |
| **E2E-06** | Approvals workflow | Sign in as Approver → open Approvals Queue → Approve/Reject with comment. Check as Coordinator. | Approver comment is saved & visible to Coordinator. Other roles cannot decide. |
| **E2E-07** | Duplicate tags & serials refused | As Admin, submit `LAP-0001` or an existing serial number. | HTTP 409 error shown inline beside the field; all typed values preserved. |
| **E2E-08** | Transfer workflow | As Coordinator, request location transfer of an Available asset. Check approval vs rejection. | Allocated assets cannot transfer. Pending blocks duplicate requests. Approved moves location; rejected changes nothing. |
| **E2E-09** | Maintenance workflow | Return an asset as `Damaged`, verify status, then click `Complete repair`. | Damaged return → `Under Maintenance`; completed repair → `Available`. `Beyond Repair` offers `Request disposal`. |
| **E2E-10** | Disposal & retirement | Request disposal on Available/Under Maintenance asset, try submitting a second request, then approve. | Duplicate Pending request refused. Approved disposal sets status to `Retired` with zero action buttons. |
| **E2E-11** | Lost & Found | As Coordinator, mark an Allocated asset Lost with a note, then mark Found as `Available` or `Under Maintenance`. | Admin never sees Lost buttons. Open allocation closes automatically on Lost. |
| **E2E-12** | Dashboard reconciliation | Compare all 5 Dashboard status cards and location counts against the Asset list. | Sum of all 5 statuses equals total assets (`Reconciled` badge green). |
