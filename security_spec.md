# MERCHGRID Firestore Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants

1. **Workspace Ownership Invariant**: A `/workspaces/{workspaceId}` document can only be created, read, or updated by an authenticated user with a verified email (`request.auth.token.email_verified == true`) whose `request.auth.uid == workspaceId` and whose payload `ownerId == request.auth.uid`.
2. **Master Gate Subcollection Invariant**: Every subcollection record (`fabricRows/{rowId}`, `trimsRows/{rowId}`, `entityProfiles/{profileId}`, `testReports/{reportId}`) under `/workspaces/{workspaceId}` can only be read, created, updated, or deleted if the parent `/workspaces/{workspaceId}` document exists and its `ownerId == request.auth.uid`.
3. **Immutable Ownership & Temporal Invariant**: Across all documents, `ownerId`, `workspaceId` (for subcollections), and `createdAt` are strictly immutable after creation. On creation, `createdAt == request.time && updatedAt == request.time`; on update, `updatedAt == request.time`.
4. **Strict Key & Size Bound Invariant**: Every `create` and `update` must pass its standalone `isValid[Entity]` helper enforcing `keys().hasAll(...)`, `keys().hasOnly(...)`, type safety, and exact `maxLength` bounds declared in `firebase-blueprint.json` (including `buyer` `<= 80`, `season` `<= 40`, and `sampling` `<= 40` across `FabricRow`, `TrimsRow`, and `TestReportRow`).
5. **Query Enforcer Invariant**: Every `allow list` rule on subcollections explicitly validates `resource.data.ownerId == request.auth.uid && resource.data.workspaceId == workspaceId` in addition to the parent Master Gate check.

## 2. The "Dirty Dozen" Payloads

1. **Payload 1 (Identity Spoofing on Workspace Create)**: Authenticated user `uid_attacker` creates `/workspaces/uid_victim` with `{ "ownerId": "uid_victim", ... }` -> `PERMISSION_DENIED`.
2. **Payload 2 (Unverified Email Write)**: Authenticated user with `email_verified: false` attempts to create `/workspaces/uid_unverified` -> `PERMISSION_DENIED`.
3. **Payload 3 (Shadow / Ghost Field Injection)**: Authenticated owner creates `/workspaces/uid_owner` with extra field `{ ..., "isAdmin": true }` -> `PERMISSION_DENIED` (`hasOnly` rejection).
4. **Payload 4 (Orphaned Subcollection Write)**: Authenticated owner creates `/workspaces/uid_owner/fabricRows/fab_1` when parent `/workspaces/uid_owner` does not exist -> `PERMISSION_DENIED` (Master Gate failure).
5. **Payload 5 (Path Variable ID Poisoning)**: Authenticated owner creates `/workspaces/uid_owner/fabricRows/bad$id!with spaces` -> `PERMISSION_DENIED` (`isValidId` regex failure).
6. **Payload 6 (Denial-of-Wallet String Overflow)**: Authenticated owner updates `contentDesc` on `/workspaces/uid_owner/fabricRows/fab_1` with a 500-character string (`maxLength: 300`) -> `PERMISSION_DENIED`.
7. **Payload 7 (Enum Bypass on Receiving Quality)**: Authenticated owner updates `receivingQuality` on `/workspaces/uid_owner/fabricRows/fab_1` to `"Super Pass"` -> `PERMISSION_DENIED`.
8. **Payload 8 (Immutable Field Tampering on Update)**: Authenticated owner updates `/workspaces/uid_owner/trimsRows/trim_1` changing `ownerId` or `createdAt` -> `PERMISSION_DENIED`.
9. **Payload 9 (Client Timestamp Forgery)**: Authenticated owner updates `/workspaces/uid_owner/entityProfiles/prof_1` with a forged past/future `updatedAt != request.time` -> `PERMISSION_DENIED`.
10. **Payload 10 (Cross-Tenant Subcollection Read / List)**: Authenticated user `uid_attacker` attempts `get` or `list` on `/workspaces/uid_victim/entityProfiles` -> `PERMISSION_DENIED`.
11. **Payload 11 (Value Poisoning on Whitelisted Update Key)**: Authenticated owner updates whitelisted key `bookingQty` on `/workspaces/uid_owner/fabricRows/fab_1` with a string `"4200"` instead of a number -> `PERMISSION_DENIED`.
12. **Payload 12 (Cross-Workspace Payload Mismatch)**: Authenticated owner `uid_owner` creates `/workspaces/uid_owner/trimsRows/trim_1` with payload `workspaceId: "other_ws"` -> `PERMISSION_DENIED`.
13. **Payload 13 (Named Drive Enumeration / List Scrape)**: Any client attempts `list` on `/drives` root collection -> `PERMISSION_DENIED` (only exact `get` by known `driveId` is permitted).
14. **Payload 14 (History Tampering / Overwrite)**: Client attempts `update` on `/drives/drive_rahat/history/evt_1` -> `PERMISSION_DENIED` (history audit logs are append-only).
15. **Payload 15 (Orphaned Named Drive Record)**: Client attempts to create `/drives/drive_nonexistent/fabricRows/fab_1` when parent `/drives/drive_nonexistent` does not exist -> `PERMISSION_DENIED` (Master Gate failure).

