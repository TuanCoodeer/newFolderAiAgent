# PROJECT ARCHITECTURE & DESIGN SPECIFICATION

> **Agent Instruction**: This document is the Single Source of Truth for system architecture. Populate and update the sections below during `/init` or `/spec` based on the ACTUAL project codebase.

---

## 1. Core Tech Stack
- **Language(s)**: TypeScript (strict mode, Node >= 18)
- **Framework(s)**: Express 4 + Sequelize 6 (ORM) for the backend (`backend/`); React + Vite planned for the frontend (`frontend/`, Phase 2c)
- **Storage & Caching**: PostgreSQL (sequelize `postgres` dialect, pool 2-10); no cache layer yet
- **Test Runner**: Jest + ts-jest (`rootDir: ./src`), ESLint 8 + @typescript-eslint 6, `tsc --noEmit` for typecheck

## 2. Directory Layout & Module Boundaries

```text
backend/
├── src/
│   ├── config/          # database (sequelize), jwt, encryption (AES-256-GCM), winston logger
│   ├── middleware/      # auth (JWT + requireRole), rateLimiter, auditLogger, csrf, errorHandler
│   ├── models/          # Sequelize models: User, Question(+Option), Quiz(+Question), QuizSession/Submission, StudentAnswer, AuditLog
│   ├── controllers/     # HTTP handlers -> standardized { error_code, message, details } (Phase 2b)
│   ├── services/        # business logic: auth, question import, quiz, submission/grading, student, admin (Phase 2b)
│   ├── routes/          # express routers per resource (Phase 2b)
│   ├── utils/           # txtParser, duplicate detection (Phase 2b)
│   ├── database/        # migrations/ + seeders/ (Phase 2a Task 2)
│   └── index.ts         # app bootstrap: helmet, cors, rate limits, route mounting, errorHandler
└── tests/               # integration/ + security/ suites (Phase 2d; jest rootDir is ./src so suites live in src/**/__tests__)
```

**Layer rules**: Controllers call services; services use models; routes only wire middleware + controllers; security decisions live in middleware/services, never in client code.

## 3. System Data Flow & Topology

```mermaid
graph TD
    A["Client (React)"] -->|HTTPS + Bearer JWT| B["Express App (helmet, cors, rate limit)"]
    B --> C["Middleware Chain (csrf -> authenticate -> requireRole)"]
    C --> D["Controllers"]
    D --> E["Services (auth, question, quiz, submission, student, admin)"]
    E --> F["Sequelize Models"]
    F --> G["PostgreSQL"]
    E -->|audit middleware| H["AuditLog table"]
    E -->|encryptData/decryptData| I["AES-256-GCM for student answers"]
```

Key flows: Login issues JWT (1h) + refresh (30d). Quiz submission goes through a DB transaction: insert `quiz_submissions` -> grade via `grading.service` -> encrypt + insert `student_answers` -> commit; server-side deadline check `submitted_at <= started_at + time_limit_seconds`.

## 4. Key Architectural Invariants
- API layer must never import DB entities directly (controllers -> services -> models).
- All security decisions are server-enforced only: deadlines, access control (403 on cross-student access), rate limits, CSRF. Client timers/validation are UX only.
- All text inputs go through parameterized queries (Sequelize) and are rendered escaped; no string-concatenated SQL, no innerHTML rendering of question text.
- Security-relevant mutations (CREATE_USER, DELETE_ACCOUNT, MODIFY_SCORE, DELETE_QUIZ) MUST emit an AuditLog row with actor, reason, and changes.
- Student answers are encrypted at rest with AES-256-GCM (config/encryption.ts), key from `ENCRYPTION_KEY` (exactly 32 chars).
- All error responses use the standardized shape `{ error_code, message, details? }` via middleware/errorHandler.
