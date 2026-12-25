# Security Specification — GTA Indian Edition Launcher

## 1. Data Invariants
1. **Owner-Only Mutations**: Only the verified owner account (`rudraparekh2932@gmail.com` with `email_verified == true`) may create, update, or delete documents in `launcherConfig`, `mods`, `gameFiles`, `links`, and `patchNotes`.
2. **Default-Deny Catch-All**: Every unlisted Firestore path is strictly denied (`allow read, write: if false;`).
3. **Strict Schema Enforcement**: Every `create` checks `hasAll` and `hasOnly` against the exact blueprint keys, verifies types and `.size()` limits on every string and array, validates document IDs via `isValidId()`, and binds `ownerId`/`updatedBy` to `request.auth.uid`.
4. **Temporal Integrity**: `createdAt` on create and `updatedAt` on create/update must equal `request.time`. `createdAt` and `ownerId` are immutable on update.
5. **Safe URLs Only**: Every `url` field on `RedirectLink` must match `^https?://.+$`, blocking `javascript:`, `data:`, and `vbscript:` schemes in both Firestore rules and frontend rendering.
6. **Public Non-PII Catalog**: Public reads expose only game launcher metadata, mod entries, config text files, patch notes, and redirect URLs. No user emails, phone numbers, or addresses are stored in Firestore.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Anonymous client writes to `/mods/mod-1`.
2. **Non-Owner Authenticated Write**: Verified user `other@example.com` tries to update `/links/play`.
3. **Unverified Email Spoof**: User claims email `rudraparekh2932@gmail.com` with `email_verified: false`.
4. **Shadow/Ghost Field on Create**: Owner creates `/mods/mod-2` including extra key `isAdmin: true`.
5. **Identity Spoofing**: Owner creates `/gameFiles/cfg-1` with `ownerId: "someone-else"`.
6. **Immutable Field Overwrite**: Owner updates `/gameFiles/cfg-1` changing `ownerId` or `createdAt`.
7. **Forged Timestamp**: Owner creates `/patchNotes/v2` with client timestamp instead of `request.time`.
8. **Malicious Redirect URL**: Owner writes `/links/play` with `url: "javascript:alert(1)"`.
9. **Oversized Payload**: Owner writes `/gameFiles/big` with `content` length > 40,000 chars or `fileName` length > 96 chars.
10. **Path Variable Poisoning**: Owner writes `/mods/../../bad$id!` failing `isValidId()`.
11. **Invalid Enum Value**: Owner creates `/mods/mod-3` with `category: "Malware"`.
12. **Unlisted Collection Access**: Any client reads or writes `/admins/me` or `/secrets/key`.
