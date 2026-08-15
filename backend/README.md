# ⚡ EURUS QUIZ & ASSESSMENT PLATFORM — BACKEND ENGINE

> **Production Backend Engine for Online Assessments, Auto-Grading, Question Banks, and Security Governance.**  
> Built with **Node.js, Express, TypeScript, PostgreSQL (Sequelize ORM), and AES-256-GCM Cryptography**.

---

## 🏛️ System Architecture Overview

The Eurus Quiz Backend provides high-concurrency, tamper-resistant assessment infrastructure featuring:

- **Strict Cryptographic Boundaries:** AES-256-GCM symmetric encryption for student answers stored at rest in `student_answers`.
- **Authoritative Server-Side Deadlines:** Hard expiration verification (`409 SUBMISSION_EXPIRED`) eliminating client-side clock tampering.
- **Inter-Student Access Isolation:** Strict ownership guards (`403 FORBIDDEN`) preventing cross-student data snooping or GDPR export hijacking.
- **Strict Spec §3 TXT Question Parser:** Fast batch import with duplicate resolution policies (`skip`, `replace`, `allow`), XSS sanitization, and encoding validation.
- **GDPR Article 20 Compliance:** One-click automated data portability exporter packaging user profiles and decrypted submission histories.
- **Immutable Audit Trail:** Automated security logging for administrative actions, student provisioning, soft/hard account purges, and score adjustments.

---

## 📋 Prerequisites

- **Node.js:** `v18.0.0` or higher
- **npm:** `v9.0.0` or higher
- **PostgreSQL:** `v14.0` or higher
- **TypeScript:** `v5.3` or higher

---

## 🚀 Quick Start & Installation

### 1. Clone & Install Dependencies
```bash
cd backend
npm install
```

### 2. Environment Configuration
Copy `.env.example` to `.env` and configure your database and security credentials:
```bash
cp .env.example .env
```

Ensure `ENCRYPTION_KEY` is a secure 32-character string and `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` are properly set.

### 3. Database Initialization & Migrations
Create the PostgreSQL database and execute Sequelize schema migrations:
```bash
# Run database migrations
npm run db:migrate

# Populate demo seed data (Admin, Teacher, Student accounts + sample questions & quiz)
npm run db:seed
```

### 4. Run Development Server
```bash
npm run dev
```
The server will boot on `http://localhost:3000`.

Check health status:
```bash
curl http://localhost:3000/api/v1/health
```

---

## 🧪 Testing & Quality Assurance

The test suite includes **18 test suites and 143 test cases** with complete unit, integration, and security test coverage:

```bash
# Run all 18 test suites (Unit, Integration, and Security)
npm test

# Run End-to-End Integration Flow tests only (<3s)
npm run test:integration

# Run Adversarial Security tests only (<3s)
npm run test:security

# TypeScript Typecheck
npm run typecheck

# Code Quality Linting
npm run lint
```

---

## 📂 Project Topology

```text
backend/
├── src/
│   ├── config/              # Database (Sequelize), JWT, Logger, Encryption (AES-256)
│   ├── controllers/         # Express request handlers (Auth, Question, Quiz, Submission, Student, Admin)
│   ├── database/
│   │   ├── migrations/      # 9 Schema migrations (users, questions, quizzes, submissions, etc.)
│   │   └── seeders/         # Demo users and seed assessment question banks
│   ├── middleware/          # JWT Auth, RBAC requireRole, RateLimiters, CSRF, AuditLogger, ErrorHandler
│   ├── models/              # Sequelize model classes with composite & unique indexes
│   ├── routes/              # Express route routers mounted under /api/v1/*
│   ├── services/            # Core business domain logic (Grading, Auth, Submission, Student, Admin)
│   ├── utils/               # TXT Parser (Spec §3 format), XSS sanitizers
│   └── index.ts             # Express application assembly & security headers (Helmet CSP, CORS)
├── tests/
│   ├── unit/                # 12 unit test suites covering models, services, controllers, migrations
│   ├── integration/         # Auth lifecycle & Quiz lifecycle end-to-end integration flows
│   └── security/            # Time bypass, inter-student isolation, injection/XSS, and rate limiting
├── .env.example             # Documented environment variables blueprint
└── package.json             # NPM dependencies, scripts, and runtime engines
```

---

## 🔒 Security Architecture & Guardrails

| Guardrail | Implementation | Enforcement Status |
| :--- | :--- | :--- |
| **Password Security** | bcrypt (10 rounds), 8+ chars, uppercase, lowercase, special char | **ACTIVE** ✅ |
| **Data at Rest** | AES-256-GCM symmetric encryption for all `StudentAnswer` rows | **ACTIVE** ✅ |
| **Server-Side Deadline** | Calculated server expiration check + 5s grace window (`409 SUBMISSION_EXPIRED`) | **ACTIVE** ✅ |
| **Replay Defense** | Interception of duplicate submits on completed sessions (`409 ALREADY_SUBMITTED`) | **ACTIVE** ✅ |
| **Inter-Student Privacy** | Strict ownership checking on student ledger endpoints (`403 FORBIDDEN`) | **ACTIVE** ✅ |
| **Rate Limiting** | Route-specific limiters (`loginLimiter`, `submitLimiter`, `importLimiter`, etc.) | **ACTIVE** ✅ |
| **Injection / XSS** | Parameterized ORM queries + tag/event handler sanitization | **ACTIVE** ✅ |
| **Audit Trail** | Immutable security logging for provisioning, deletions, and grade changes | **ACTIVE** ✅ |

---

## 📄 Question Bank Import Format (SPEC §3)

Upload questions in the following strict block format:

```text
[Question]
text: What is the output of typeof null in JavaScript?
type: multiple_choice
category: JavaScript
difficulty: medium
[Option]
text: "object"
correct: true
[Option]
text: "null"
correct: false
[Option]
text: "undefined"
correct: false
[Option]
text: "boolean"
correct: false
[Explanation]
text: In JavaScript, typeof null returns "object" due to historical implementation.

[Question]
text: PostgreSQL supports JSONB binary JSON storage.
type: true_false
category: Database
difficulty: easy
[Option]
text: True
correct: true
[Option]
text: False
correct: false
[Explanation]
text: JSONB is stored in a decomposed binary format in PostgreSQL.
```

---

## 🚀 Production Deployment Checklist

1. [ ] Set `NODE_ENV=production`.
2. [ ] Generate strong, random 64-character strings for `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`.
3. [ ] Set `ENCRYPTION_KEY` to a unique 32-character AES secret key.
4. [ ] Set `CORS_ORIGIN` to production frontend domain(s).
5. [ ] Execute `npm run db:migrate` on production database cluster.
6. [ ] Compile production artifacts: `npm run build`.
7. [ ] Boot application with process supervisor (PM2 / Docker / Kubernetes): `npm start`.

---

## 📜 License
MIT License. Developed for the Eurus Assessment Platform.
