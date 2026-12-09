# DiasporaPath Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership Isolation**: Every profile (`/users/{uid}`), document (`/users/{uid}/documents/{docId}`), job application (`/users/{uid}/applications/{appId}`), fee record (`/users/{uid}/fees/{feeId}`), and flight booking (`/users/{uid}/flights/{flightId}`) belongs exclusively to `request.auth.uid`. Cross-user reads, lists, creates, updates, and deletes are strictly denied.
2. **Verified Email Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Immutable Ownership & Timestamps**: `uid` / `ownerId` and `createdAt` can never be changed after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Parent Existence (Master Gate)**: Subcollection writes (`documents`, `applications`, `fees`, `flights`) require the parent `/users/{uid}` document to exist.
5. **Terminal State Locking**: Finalized applications (`stage == 'Arrived & Settled'`) and settled fees (`status == 'Paid' || status == 'Waived'`) cannot be modified after completion.
6. **Strict Schema & Size Guards**: Every document uses exact key allowlisting (`hasAll` + `hasOnly` on create; `affectedKeys().hasOnly(...)` per action on update), type checks, enum checks, and `.size()` caps on every string and array.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-User Profile Read**: User B attempts `get(/users/userA)`. Denied (`uid == request.auth.uid` fails).
2. **Blanket User List Scrape**: User B attempts `list(/users)`. Denied (`allow list: if false` on `/users`).
3. **Shadow Field Injection on Create**: User A submits `users/userA` with `{ ...validFields, isAdmin: true }`. Denied (`hasOnly` rejects unknown key `isAdmin`).
4. **UID Spoofing in Payload**: User A writes `/users/userA/applications/app1` with `ownerId: "userB"`. Denied (`data.ownerId == request.auth.uid` fails).
5. **Path ID Poisoning**: User A writes `/users/userA/documents/${'a'.repeat(500)}`. Denied (`isValidId(docId)` requires `<= 128` chars and `^[a-zA-Z0-9_-]+$`).
6. **Client Timestamp Forgery**: User A creates a fee with `createdAt: Timestamp(2020-01-01)`. Denied (`incoming().createdAt == request.time`).
7. **Unverified Email Write**: User with `email_verified: false` attempts to create a document. Denied (`email_verified == true` check).
8. **Orphan Subcollection Write**: User A creates `/users/userA/fees/fee1` before `/users/userA` exists. Denied (`exists(/databases/$(database)/documents/users/$(uid))`).
9. **Immutable Owner Tampering on Update**: User A updates `applications/app1` changing `ownerId` or `createdAt`. Denied (`affectedKeys().hasOnly(...)` + immutability checks).
10. **Terminal State Reversal**: User A attempts to revert a `Paid` fee back to `Pending` or alter an `Arrived & Settled` application. Denied (`existing().status == 'Pending'` and `existing().stage != 'Arrived & Settled'`).
11. **Oversized String / Denial-of-Wallet**: User A injects a 50KB base64 image into `documents/doc1.fileName` or `users/userA.skillsSummary`. Denied (string `.size()` caps).
12. **Unbounded Array Flood**: User A submits an application with 100 items in `visaSteps` or `activityLog`. Denied (`visaSteps.size() == 8`, `activityLog.size() <= 25`).
