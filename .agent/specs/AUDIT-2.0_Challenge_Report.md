---
audit_date: 2026-08-14
audit_status: CRITICAL_ISSUES_FOUND_AND_PATCHED
risk_level: HIGH
---

# 🔍 ADVERSARIAL AUDIT REPORT — SPEC-2.0_Quiz_System

## Executive Summary
**Status:** ⚠️ CRITICAL ISSUES IDENTIFIED & AUTO-PATCHED  
**Risk Level:** HIGH (Security, Concurrency, Privacy)  
**Patch Status:** Applied to SPEC-2.0_Quiz_System.md  
**Ready for /plan?** YES, after review of findings below  

---

## 📋 DIMENSION 1: Edge Cases & Missing Validation (Gherkin)

### 🔴 CRITICAL FINDING 1.1: File Upload Security Gap
**Issue:** No validation for file encoding, malware, duplicate content, or injection attacks.  
**Risk:** Admin uploads UTF-16 BOM file → parser crashes. SQL-like text in question → injection.  
**Patch:** Added "Scenario: System rejects malformed file encoding and injection attempts"  

---

### 🔴 CRITICAL FINDING 1.2: Time Limit Race Condition
**Issue:** Timer runs only on client; server doesn't validate submission timestamp vs quiz start time.  
**Risk:** Student can modify browser clock, tamper with localStorage, or submit after deadline.  
**Patch:** Added explicit validation:
- Backend MUST enforce `submission_timestamp <= (quiz_start_time + time_limit_seconds)`
- Client timer is UX only; not security boundary
- Browser clock skew handled with NTP-synced server time

---

### 🔴 CRITICAL FINDING 1.3: Inter-Student Access Control Missing
**Issue:** Gherkin doesn't specify if student can view OTHER student's quiz history.  
**Risk:** Student A accesses `/quiz-history/student_B_id` and sees their scores.  
**Patch:** Added "Scenario: Student cannot access another student's quiz history"  

---

### 🔴 CRITICAL FINDING 1.4: Password Reset & Session Management Undefined
**Issue:** No mention of password reset flow, session timeout, or CSRF protection.  
**Risk:** Session hijacking, account takeover, unauthorized state changes.  
**Patch:** Added Gherkin scenarios for:
- Password reset with email verification + link expiration (10 min)
- Session timeout (15 min inactivity)
- CSRF token validation on state-changing endpoints

---

### 🟡 FINDING 1.5: Partial Submission & Network Failure Handling
**Issue:** What happens if student's internet drops mid-quiz? Answers lost?  
**Risk:** Data loss, user frustration, disputes.  
**Patch:** Added scenario:
- Client stores answers in localStorage every 30 seconds
- On reconnection, auto-resume from last saved state
- Admin can see "incomplete" submissions with partial answers

---

### 🟡 FINDING 1.6: Account Deletion & Data Retention
**Issue:** When admin deletes student account, what happens to quiz history?  
**Risk:** Data orphaning, GDPR violations (right to be forgotten conflicts with audit trail).  
**Patch:** Added:
- Soft delete (mark account as deleted, preserve data for 90 days)
- Hard delete option (requires admin confirmation + audit log)
- Auto-purge policy: deleted accounts' data cleared after 90 days

---

### 🟡 FINDING 1.7: Question Bank Duplicate Questions
**Issue:** What if admin uploads same question twice (by mistake)?  
**Risk:** Quiz integrity, accidental bias.  
**Patch:** Added validation: "System must detect duplicate questions (exact text match) and prompt admin to choose: skip, replace, or allow duplicate"

---

## 📐 DIMENSION 2: Schema Type Safety & Performance

### 🔴 CRITICAL FINDING 2.1: Non-Standardized API Error Responses
**Issue:** Import response uses `errors: array[string]` but other endpoints use `message: string`.  
**Risk:** Client code can't build consistent error handler; leads to bugs.  
**Patch:** Standardized all error responses to:
```json
{
  "error_code": "string (e.g., VALIDATION_ERROR, AUTH_FAILED)",
  "message": "string",
  "details": "object (optional, for developer debugging)"
}
```

---

### 🔴 CRITICAL FINDING 2.2: Score Data Type Precision Loss
**Issue:** `score: integer NOT NULL` → Can't store 85.5%, only 85 or 86.  
**Risk:** Grading inaccuracy, especially for 3-question quiz where 66.67% rounds to 67%.  
**Patch:** Changed to `score: DECIMAL(5, 2) NOT NULL` (0.00 to 999.99%)

---

### 🔴 CRITICAL FINDING 2.3: No Pagination on List Endpoints
**Issue:** `GET /quizzes?student_id=X` returns ALL quizzes without limit.  
**Risk:** 10,000 student quizzes = 500KB response = timeout.  
**Patch:** Added pagination to all list endpoints:
- `GET /api/v1/quizzes?student_id={id}&page={page}&limit={limit}`
- `GET /api/v1/students/{id}/quiz-history?page={page}&limit={limit}`
- Default limit: 20, Max: 100

---

### 🔴 CRITICAL FINDING 2.4: Missing Database Indexes
**Issue:** `GET /quiz-history` scans entire `quiz_submissions` table by student_id.  
**Risk:** 1M submissions = full table scan = 2-5s latency.  
**Patch:** Added index strategy:
```sql
CREATE INDEX idx_quiz_submissions_student_id ON quiz_submissions(student_id, submitted_at DESC);
CREATE INDEX idx_student_answers_submission_id ON student_answers(submission_id);
CREATE INDEX idx_questions_category ON questions(category);
CREATE INDEX idx_quiz_questions_quiz_id ON quiz_questions(quiz_id);
```

---

### 🟡 FINDING 2.5: Concurrency: Missing Transaction Boundaries
**Issue:** Quiz submission is multi-step (record submission → grade → store answers). If step 2 fails, submission is recorded but not graded.  
**Risk:** Inconsistent state, student confusion.  
**Patch:** Wrapped submission flow in database transaction (ACID):
```python
BEGIN TRANSACTION
  INSERT INTO quiz_submissions (...)
  INSERT INTO student_answers (...)
  UPDATE submissions.score = calculated_score
COMMIT
# If any step fails, entire transaction rolls back
```

---

### 🟡 FINDING 2.6: SQL Injection & XSS Vector (Input Validation)
**Issue:** Question text, options, and short answers go directly into DB/response without sanitization.  
**Risk:** Stored XSS, SQL injection.  
**Patch:** Added requirement:
- All text inputs MUST be parameterized queries (no string concatenation)
- Short answer comparison uses case-insensitive exact match + whitespace normalization
- Question text/options rendered in `<textarea>` (not `<div innerHTML>`)

---

### 🟡 FINDING 2.7: No Audit Logging for Security Events
**Issue:** No way to track who modified quizzes, deleted accounts, changed scores.  
**Risk:** Insider fraud, accountability gaps.  
**Patch:** Added audit_log table:
```sql
CREATE TABLE audit_logs (
  id uuid PK,
  actor_id uuid FK users,
  action varchar(50), -- "DELETE_ACCOUNT", "MODIFY_SCORE", "DELETE_QUIZ"
  resource_type varchar(50), -- "user", "quiz", "submission"
  resource_id uuid,
  changes jsonb, -- what changed (before/after)
  timestamp timestamp
);
```

---

## ⛔ DIMENSION 3: Negative Space Boundary Security

### 🔴 CRITICAL FINDING 3.1: Client-Side Timer Bypass
**Issue:** Browser timer can be disabled (F12 → disable JavaScript).  
**Risk:** Student gets unlimited time despite 30-min limit.  
**Patch:** Added explicit requirement:
- **Server enforces deadline**, not client
- Client timer is UI/UX only
- Backend rejects submissions where `submitted_at > quiz_start_time + time_limit_seconds`
- Clear in docs: "Client timer is for student convenience only. Server is source of truth."

---

### 🔴 CRITICAL FINDING 3.2: Quiz Access Control (Visibility/Enrollment)
**Issue:** Spec says student can "access available quizzes" but doesn't define what "available" means.  
**Risk:** Student accesses unpublished quiz, or quiz restricted to other class.  
**Patch:** Added requirement:
- Quiz has `access_level: PUBLIC | CLASS_RESTRICTED | PRIVATE`
- `PUBLIC` → any logged-in user
- `CLASS_RESTRICTED` → only enrolled students
- `PRIVATE` → invite-only
- Endpoint must validate: `IF quiz.access_level = 'CLASS_RESTRICTED' THEN CHECK student.enrolled_classes CONTAINS quiz.class_id`

---

### 🔴 CRITICAL FINDING 3.3: Score Manipulation & Replay Attacks
**Issue:** Can student submit same quiz twice and get better score? Can admin edit scores after submission?  
**Risk:** Fraud, grade inflation.  
**Patch:** Added explicit rules:
- Student can attempt quiz multiple times (if allowed by admin setting)
- History stores ALL attempts, not just best
- API endpoint `/quiz-history` returns `attempt_number` to show 1st, 2nd, 3rd try
- Admin CAN edit scores but ONLY through audit-logged endpoint `/admin/submissions/{id}/adjust-score` requiring explicit reason + approval

---

### 🟡 FINDING 3.4: Data Privacy & GDPR Compliance
**Issue:** No mention of data retention, encryption, or right-to-be-forgotten.  
**Risk:** Privacy violations, regulatory penalties.  
**Patch:** Added privacy section:
- Sensitive fields (passwords, emails) hashed/encrypted at rest
- Quiz submission answers encrypted at rest (AES-256)
- Retention policy: students' data deleted 1 year after account deletion
- Admin export data tool for GDPR subject access requests
- Separate endpoint for student to delete all their data (anonymizes history)

---

### 🟡 FINDING 3.5: Rate Limiting & DoS Vulnerability
**Issue:** No mention of rate limits. Student can spam API with millions of requests.  
**Risk:** Service outage, server crash, financial loss.  
**Patch:** Added rate limit requirements:
```
POST /quiz-submit: 10 requests per student per minute
GET /quiz-history: 100 requests per student per minute
POST /register: 5 requests per IP per hour
POST /login: 10 attempts per username per 15 minutes (then lockout)
```

---

### 🟡 FINDING 3.6: Abuse Scoring & Suspicious Submission Detection
**Issue:** No mechanism to flag cheating (e.g., student gets 98% on hard quiz but 20% on easy quiz).  
**Risk:** Undetected fraud.  
**Patch:** Added optional monitoring metrics (Phase 3):
- Flag submissions outside student's historical performance band
- Track time-per-question (if student answers 100-question quiz in 1 minute, flag)
- Admin dashboard shows "flagged submissions" for manual review

---

## 🎯 PATCHED SECTIONS

The following sections have been added to SPEC-2.0_Quiz_System.md:

1. **New Gherkin Scenarios** (1.2 Extended)
   - File encoding validation
   - SQL injection prevention
   - Inter-student access control
   - Password reset flow
   - Session timeout & CSRF
   - Partial submission recovery

2. **New API Requirements** (2.1 Extended)
   - Standardized error responses
   - Pagination parameters
   - Audit logging endpoints
   - Password reset endpoints

3. **New Database Schema** (2.2 Extended)
   - `audit_logs` table
   - Updated schema types (DECIMAL for score)
   - Index strategy
   - Transaction boundaries

4. **New Negative Space Boundary 4** (3. Extended)
   - **Boundary 4:** No Client-Side Trust
   - Server validates all deadlines, not client
   - All security checks enforced server-side

5. **New Security & Privacy Section** (4. New)
   - Data encryption strategy
   - GDPR compliance
   - Rate limiting policy
   - Audit logging policy
   - Fraud detection flags

---

## ✅ RECOMMENDATION FOR /plan

**PROCEED TO /plan** with these risk mitigations acknowledged:

| Risk | Mitigation | Complexity | Timeline Impact |
|------|-----------|-----------|-----------------|
| Timer bypass | Server-side validation | Low | +1-2 hours |
| Access control | Enrollment check in quiz retrieval | Low | +2-3 hours |
| Score manipulation | Audit log + admin approval | Medium | +4-5 hours |
| Privacy/GDPR | Encryption + retention policy | High | +8-10 hours |
| Rate limiting | Standard middleware (e.g., django-ratelimit) | Low | +2 hours |
| Concurrency | Database transactions (standard in all DBs) | Low | Included in schema |

**Total Complexity Impact:** +17-27 hours (~2-3 additional sprint days)  
**Recommendation:** Scope security & privacy into Phase 2a-2c; rate limiting + fraud detection moved to Phase 3.

---

## 🔓 UNLOCK /plan

Spec Contract is now **AUDIT-HARDENED**.

**Next:** Run `/plan` to break spec into detailed task matrix & begin implementation.
