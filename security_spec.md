# Som Anime — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Admin Exclusivity**: Only the verified Master Admin (`akai905149657@gmail.com` with `email_verified == true`) can create, edit, or delete `/animes/{animeId}` or `/animes/{animeId}/episodes/{episodeId}` documents, list all `/users`, or delete any user's comment.
2. **PII Isolation**: `/users/{userId}` contains `email` and `role`. Only the owner (`request.auth.uid == userId`) or the verified Master Admin can read `/users/{userId}`. Blanket `list` on `/users` is restricted strictly to `isAdmin()`.
3. **Self-Assigned Role Prevention**: A regular user creating or updating their own `/users/{userId}` document CANNOT assign `role: 'admin'`. Only the verified Master Admin email (`akai905149657@gmail.com` + `email_verified == true`) may hold `role: 'admin'`.
4. **Relational Integrity & Atomic Rating Sync**:
   - Every `/animes/{animeId}/episodes/{episodeId}` must reference an existing parent `/animes/{animeId}`.
   - Regular verified users can ONLY update aggregate rating fields (`ratingSum`, `ratingCount`, `averageRating`, `updatedAt`) on `/animes/{animeId}` or `/episodes/{episodeId}` when atomically paired with their own `/ratings/{uid}` write (`existsAfter(...)`), preventing arbitrary tampering of title/poster/servers.
   - Comments in `/comments/{commentId}` must reference an existing `/animes/{animeId}` and set `userId == request.auth.uid` and `createdAt == request.time`.
5. **Path & Payload Bounding**: Every document ID matches `^[a-zA-Z0-9_\-]+$` (<= 128 chars), every string has explicit `.size()` bounds, arrays have `.size()` caps, and `keys().hasOnly(...)` rejects shadow fields.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Admin Spoof**: `akai905149657@gmail.com` with `email_verified: false` creating `/animes/a1`. -> `PERMISSION_DENIED`.
2. **Regular User Admin Privilege Escalation**: Regular user creating `/users/{uid}` with `{ role: "admin" }`. -> `PERMISSION_DENIED`.
3. **Shadow Field Injection on Anime**: Verified admin creating `/animes/a1` with extra `{ isFeaturedHack: true }`. -> `PERMISSION_DENIED`.
4. **Non-Admin Episode Server Hijack**: Regular verified user updating `servers` on `/animes/a1/episodes/e1`. -> `PERMISSION_DENIED`.
5. **PII Cross-Read**: Regular user A calling `get` on `/users/userB`. -> `PERMISSION_DENIED`.
6. **PII Collection Scrape**: Regular user A calling `list` on `/users`. -> `PERMISSION_DENIED`.
7. **Rating Update Without Rating Doc (Sync Vulnerability)**: Regular verified user updating `averageRating` on `/animes/a1` without atomically writing `/animes/a1/ratings/{uid}`. -> `PERMISSION_DENIED`.
8. **Comment Identity Spoofing**: Regular verified user A creating `/comments/c1` with `{ userId: "userB" }`. -> `PERMISSION_DENIED`.
9. **Orphaned Comment Creation**: Verified user creating `/comments/c1` referencing non-existent `animeId: "does_not_exist"`. -> `PERMISSION_DENIED`.
10. **Fake Client Timestamp**: Verified user creating `/comments/c1` with `createdAt` != `request.time`. -> `PERMISSION_DENIED`.
11. **Oversized ID Poisoning**: Creating `/animes/<200-char-id>` or `/comments/bad$id`. -> `PERMISSION_DENIED`.
12. **Cross-User Watchlist Tampering**: Regular user A writing `/users/userB/watchlist/a1`. -> `PERMISSION_DENIED`.
