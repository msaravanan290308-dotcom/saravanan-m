# Security Specification — StudyMate AI

## 1. Data Invariants
1. Every document under `/users/{userId}` is strictly private to the authenticated owner (`request.auth.uid == userId`) with verified email (`request.auth.token.email_verified == true`).
2. `UserProfile` contains PII (`email`) and must never be readable or listable by any other authenticated or unauthenticated user.
3. Every `Subject`, `StudyMaterial`, `AnalysisReport`, `PredictedQuestion`, and `SavedQuestion` must carry an immutable `ownerId` matching both `request.auth.uid` and the path `{userId}`.
4. Document creation timestamps (`createdAt`) and update timestamps (`updatedAt`) must match `request.time`.
5. No shadow fields are permitted: `create` uses `hasAll(...) && hasOnly(...)` and `update` uses action-based `diff(existing()).affectedKeys().hasOnly(...)`.
6. Every string field enforces strict `.size()` caps synced with `firebase-blueprint.json`, and every document ID matches `^[a-zA-Z0-9_\-]+$` (max 128 chars).

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-tenant read**: User B attempts `get /users/userA/subjects/subj1`.
2. **Cross-tenant list**: User B attempts `list /users/userA/savedQuestions`.
3. **Unverified email write**: Unverified token (`email_verified: false`) attempts `create /users/userA`.
4. **Identity spoofing**: User A creates a subject with `ownerId: "userB"`.
5. **Shadow field injection on create**: User A creates a subject with extra field `isAdmin: true`.
6. **Shadow field injection on update**: User A updates a saved question with `ownerId: "userB"` and `role: "admin"`.
7. **ID poisoning**: User A creates a subject with ID exceeding 128 chars or containing spaces/`$`.
8. **String resource exhaustion**: User A creates a saved question with `questionText` > 1800 chars.
9. **Spoofed timestamp**: User A creates a subject with client-side past `createdAt` != `request.time`.
10. **Immutable field mutation**: User A updates `createdAt` on an existing `StudyMaterial`.
11. **Oversized array**: User A saves a `Subject` with 25 entries in `syllabusUnits` (max 12).
12. **Invalid enum priority**: User A creates a `SavedQuestion` with `priority: "Guaranteed"`.
