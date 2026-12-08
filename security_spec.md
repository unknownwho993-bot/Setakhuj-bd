# SEATKHOJ BD Security Specification

## 1. Data Invariants
1. **Published Gate**: Draft or unverified examinations (`isPublished == false`) and their seat plan ranges, individual seats, and documents are readable only by verified administrators.
2. **Valid Roll Ranges**: Every `SeatPlanRange` must enforce `rollStart is int`, `rollEnd is int`, `rollStart > 0`, `rollStart <= rollEnd`, `candidateCount >= 0`, and `examId` matching the parent path `{examId}`.
3. **Admin Identity Integrity**: Admin writes require `request.auth != null`, `request.auth.token.email_verified == true`, and verified membership in `/admins/{uid}` or the bootstrapped admin email.
4. **No PII Exposure**: Public search queries never expose candidate names, phone numbers, emails, or personal records.
5. **Strict Key & Size Enforcement**: Every collection validates exact required and allowed keys (`hasAll` + `hasOnly`) and bounds all strings and arrays to prevent payload exhaustion.
6. **Immutable Audit Logs**: `admin_activity_logs` can only be created by verified admins and can never be updated or deleted.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Exam Creation**: Anonymous `create` on `/examinations/fake-exam` -> Denied.
2. **Self-Assigned Admin Privilege**: Authenticated non-admin writing `/admins/{uid}` with `role: 'super_admin'` -> Denied.
3. **Spoofed Unverified Email**: Token with admin email and `email_verified: false` -> Denied.
4. **Shadow Field Injection on Examination**: Admin `create` with extra field `isBypassed: true` -> Denied by `hasOnly`.
5. **Inverted Roll Range**: Admin `create` on `/examinations/{examId}/ranges/{id}` with `rollStart: 2000, rollEnd: 1000` -> Denied.
6. **Path-Mismatched Range**: `create` on `/examinations/examA/ranges/r1` with `data.examId = 'examB'` -> Denied.
7. **Oversized Document ID**: `create` with 200-char ID -> Denied by `isValidId`.
8. **Oversized String Payload**: `create` with 50KB `titleBn` -> Denied by `.size()`.
9. **Unbounded Category Organizations Array**: `create` on `/categories/{id}` with 100 organization items -> Denied by `organizations.size() <= 20`.
10. **Draft Seat Plan Scraping**: Unauthenticated `list` on `/examinations/draft-exam/ranges` where `draft-exam.isPublished == false` -> Denied.
11. **Timestamp Forgery**: Admin `create` with backdated `createdAt` not equal to `request.time` -> Denied.
12. **Audit Log Tampering**: Admin `update` or `delete` on `/admin_activity_logs/{logId}` -> Denied.
