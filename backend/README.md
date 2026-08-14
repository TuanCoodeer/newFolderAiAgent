# Quiz System Backend

Online Quiz & Assessment Platform built with Node.js, Express, TypeScript, and PostgreSQL.

## Overview

A comprehensive backend API for managing quizzes, student submissions, and admin operations with features including:

- **User Management**: Registration, login, role-based access control (student, teacher, admin)
- **Quiz Management**: Create, publish, and manage quizzes with questions and options
- **Question Bank**: Upload questions from TXT files, manage categories and difficulty levels
- **Quiz Submission**: Student quiz taking with server-side deadline enforcement
- **Auto-Grading**: Automatic grading of student submissions
- **Audit Logging**: Track all admin actions for compliance
- **Security**: JWT authentication, encryption at rest for sensitive data, rate limiting

## Prerequisites

- **Node.js**: 18.0.0 or higher
- **npm**: 9.0.0 or higher
- **PostgreSQL**: 14 or higher
- **TypeScript**: 5.3.3 or higher

## Quick Start

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Environment Configuration

Copy the example environment file and update with your values:

```bash
cp .env.example .env
```

Edit `.env` with your configuration:

```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=quiz_system_db
DB_USER=postgres
DB_PASSWORD=your_password

# JWT
JWT_ACCESS_SECRET=your_access_secret_change_in_production
JWT_REFRESH_SECRET=your_refresh_secret_change_in_production

# Encryption
ENCRYPTION_KEY=your_32_character_encryption_key_here_

# Email (optional)
SMTP_HOST=smtp.gmail.com
SMTP_USER=your_email@gmail.com
SMTP_PASSWORD=your_app_password

# Other
NODE_ENV=development
PORT=3000
```

### 3. Database Setup

PostgreSQL must be running. Create the database:

```sql
CREATE DATABASE quiz_system_db;
```

### 4. Run Development Server

```bash
npm run dev
```

The server will start on `http://localhost:3000`

Check health endpoint:

```bash
curl http://localhost:3000/api/v1/health
```

## Project Structure

```
backend/
├── src/
│   ├── config/           # Configuration files (DB, logger, encryption, JWT)
│   ├── middleware/       # Express middleware (error handling, auth, etc.)
│   ├── models/           # Sequelize database models
│   ├── routes/           # API route definitions
│   ├── controllers/      # Request handlers and business logic
│   ├── services/         # Business logic and external service integration
│   ├── utils/            # Utility functions and helpers
│   ├── database/
│   │   ├── migrations/   # Database schema migrations
│   │   └── seeders/      # Database seed data
│   └── index.ts          # Express app entry point
├── tests/
│   ├── unit/             # Unit tests
│   ├── integration/      # Integration tests
│   └── security/         # Security tests
├── package.json          # Dependencies and scripts
├── tsconfig.json         # TypeScript configuration
├── jest.config.js        # Test runner configuration
├── .eslintrc.json        # Code linting rules
├── .env.example          # Environment variables template
└── README.md             # This file
```

## Available Scripts

```bash
# Development
npm run dev              # Start dev server with hot reload (ts-node-dev)

# Production
npm run build            # Compile TypeScript to JavaScript
npm start                # Run compiled JavaScript

# Testing
npm test                 # Run all tests with coverage report
npm run test:integration # Run integration tests only
npm run test:security    # Run security tests only

# Code Quality
npm run lint             # Check code with ESLint
npm run lint:fix         # Auto-fix ESLint violations
npm run typecheck        # TypeScript type checking

# Database
npm run db:migrate       # Run pending database migrations
npm run db:migrate:undo  # Undo all migrations
npm run db:seed          # Run database seeders
```

## Database Schema

### Core Tables

- **users**: User accounts with authentication
- **questions**: Question bank with metadata
- **question_options**: Multiple choice options for questions
- **quizzes**: Quiz definitions and settings
- **quiz_questions**: Join table mapping questions to quizzes
- **quiz_sessions**: User quiz sessions with deadline tracking
- **quiz_submissions**: Student submissions and scores
- **student_answers**: Individual student answers (encrypted)
- **audit_logs**: Audit trail of admin actions

### Key Relationships

```
User
├── has many Quiz (created by)
├── has many QuizSession (taken by student)
└── has many AuditLog (actor)

Question
├── has many QuestionOption
└── belongs to many Quiz (through QuizQuestion)

Quiz
└── belongs to many Question (through QuizQuestion)

QuizSession
└── has one QuizSubmission

QuizSubmission
└── has many StudentAnswer
```

## Security Features

- **JWT Authentication**: Access tokens (1h) and refresh tokens (30d)
- **Password Hashing**: bcryptjs with cost factor 12+
- **Data Encryption**: AES-256-GCM encryption for student answers
- **Rate Limiting**: 10 failed logins per username in 15 minutes → account lockout
- **Input Validation**: Strict validation for all user inputs
- **Audit Logging**: All admin actions logged for compliance
- **CORS**: Explicitly configured origin whitelist
- **Security Headers**: Helmet.js for HTTP security headers

## API Endpoints (Phases 2b-2c)

### Authentication (Phase 2b)

- `POST /api/v1/auth/register` - Register new user
- `POST /api/v1/auth/login` - User login
- `POST /api/v1/auth/refresh` - Refresh access token
- `POST /api/v1/auth/password-reset` - Request password reset
- `POST /api/v1/auth/password-reset/confirm` - Confirm password reset
- `POST /api/v1/auth/verify-email` - Verify email address

### Questions (Phase 2b)

- `POST /api/v1/questions` - Create question
- `GET /api/v1/questions` - List questions (paginated)
- `GET /api/v1/questions/:id` - Get question details
- `PUT /api/v1/questions/:id` - Update question
- `DELETE /api/v1/questions/:id` - Delete question
- `POST /api/v1/questions/import` - Import questions from TXT file

### Quizzes (Phase 2b)

- `POST /api/v1/quizzes` - Create quiz
- `GET /api/v1/quizzes` - List quizzes
- `GET /api/v1/quizzes/:id` - Get quiz details
- `PUT /api/v1/quizzes/:id` - Update quiz
- `DELETE /api/v1/quizzes/:id` - Delete quiz
- `POST /api/v1/quizzes/:id/publish` - Publish quiz

### Quiz Submissions (Phase 2b)

- `POST /api/v1/quizzes/:id/start` - Start a quiz session
- `POST /api/v1/quizzes/:id/submit` - Submit quiz answers
- `GET /api/v1/submissions` - Get user's submissions (paginated)
- `GET /api/v1/submissions/:id` - Get submission details
- `GET /api/v1/submissions/:id/answers` - Get submitted answers

### Admin (Phase 2c)

- `GET /api/v1/admin/users` - List all users
- `PUT /api/v1/admin/users/:id/role` - Update user role
- `DELETE /api/v1/admin/users/:id` - Delete user account
- `PUT /api/v1/admin/submissions/:id/score` - Manually adjust score
- `GET /api/v1/admin/audit-logs` - View audit logs

## Error Handling

All API responses follow a consistent error format:

```json
{
  "error_code": "INVALID_INPUT",
  "message": "Description of the error"
}
```

Common error codes:

- `INVALID_INPUT` - Validation error
- `UNAUTHORIZED` - Missing or invalid authentication
- `FORBIDDEN` - User lacks required permission
- `NOT_FOUND` - Resource not found
- `CONFLICT` - Resource already exists
- `SUBMISSION_EXPIRED` - Quiz submission deadline exceeded
- `INTERNAL_ERROR` - Server error

## Development Workflow

### File Structure Conventions

- Models: `src/models/<ModelName>.ts`
- Controllers: `src/controllers/<featureName>Controller.ts`
- Services: `src/services/<featureName>Service.ts`
- Routes: `src/routes/<featureName>Routes.ts`
- Middleware: `src/middleware/<middlewareName>.ts`

### Testing

Place tests in corresponding directories:

```
tests/
├── unit/[feature]/ → Tests for single functions
├── integration/[feature]/ → Tests for API endpoints
└── security/[feature]/ → Tests for security concerns
```

Run tests before commits:

```bash
npm test
```

Target 80%+ code coverage.

## Contributing

1. Create a feature branch: `git checkout -b feature/your-feature`
2. Make changes and ensure tests pass: `npm test`
3. Commit with descriptive message: `git commit -m "feat: your feature"`
4. Push to branch: `git push origin feature/your-feature`
5. Open pull request

## Deployment

### Production Build

```bash
npm run build
npm start
```

### Environment Variables

Ensure all required variables are set in production `.env` file.

### Database Migrations

Run migrations before starting:

```bash
npm run db:migrate
```

## Troubleshooting

### Database Connection Issues

- Verify PostgreSQL is running
- Check DB_HOST, DB_PORT, DB_USER, DB_PASSWORD in .env
- Ensure database exists: `CREATE DATABASE quiz_system_db;`

### Port Already in Use

Change PORT in `.env` file or kill process using the port

### Dependencies Installation Fails

Delete `node_modules` and `package-lock.json`, then run:

```bash
npm install
```

## License

MIT

## Support

For issues or questions, please contact the development team.
