/**
 * Phase 0 Security Rules Verification Specification (Dirty Dozen Adversarial Suite)
 * Designed for @firebase/rules-unit-testing against firestore.rules.
 */

export const DIRTY_DOZEN_CASES = [
  {
    name: '1. Unverified Admin Spoof',
    auth: { uid: 'admin_fake', email: 'akai905149657@gmail.com', email_verified: false },
    operation: 'create',
    path: 'animes/anime1',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Regular User Admin Privilege Escalation',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    operation: 'create',
    path: 'users/user_1',
    payload: { role: 'admin' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Shadow Field Injection on Anime',
    auth: { uid: 'admin_1', email: 'akai905149657@gmail.com', email_verified: true },
    operation: 'create',
    path: 'animes/anime1',
    payload: { isFeaturedHack: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Non-Admin Episode Server Hijack',
    auth: { uid: 'user_1', email: 'user1@example.com', email_verified: true },
    operation: 'update',
    path: 'animes/anime1/episodes/ep1',
    payload: { servers: [{ name: 'Evil', url: 'https://evil.example', type: 'embed', status: 'active' }] },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. PII Cross-Read',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'get',
    path: 'users/user_b',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. PII Collection Scrape',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'list',
    path: 'users',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Rating Update Without Rating Doc (Sync Vulnerability)',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'update',
    path: 'animes/anime1',
    payload: { ratingSum: 999, ratingCount: 1, averageRating: 10 },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Comment Identity Spoofing',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'comments/c1',
    payload: { userId: 'user_b', text: 'spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Orphaned Comment Creation',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'comments/c1',
    payload: { animeId: 'missing_anime', userId: 'user_a', text: 'orphan' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Fake Client Timestamp on Comment',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'comments/c1',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Oversized / Invalid ID Poisoning',
    auth: { uid: 'admin_1', email: 'akai905149657@gmail.com', email_verified: true },
    operation: 'create',
    path: 'animes/bad$id_poison',
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Cross-User Watchlist Tampering',
    auth: { uid: 'user_a', email: 'a@example.com', email_verified: true },
    operation: 'create',
    path: 'users/user_b/watchlist/anime1',
    expected: 'PERMISSION_DENIED',
  },
];
