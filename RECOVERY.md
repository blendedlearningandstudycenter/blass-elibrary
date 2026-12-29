# BLASS College E-Library recovery preview
- Original main branch remains intact. Recovery brings back public learning resource discovery with no student-account data collection.
- No Firebase configuration was present in the Vercel project. Restore the original Firebase project's configuration securely; never create a replacement database without confirming ownership and data migration.
- Remove all localStorage-based privilege checks; use Firebase Auth plus verified server-side authorization and Firestore/Storage rules. Revoke the former hardcoded administrator credential anywhere it was reused. Do not restore old login logic.
- Audit uploads, copyright licenses, visibility, age appropriateness, and privacy before enabling user accounts or private collections. Use approved provider links, not unauthorized file copies.
- The existing static directory stores reading-list IDs only in the browser. It is not a synchronized account service.
- Upgrade dependency lockfile from the actual install resolution, restore clean type-check and lint, test authentication and storage authorization with emulators, and obtain administrator review before production migration.
