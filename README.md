# Finance Data Processing and Access Control Backend

A production-quality Node.js REST API for a finance dashboard system, featuring role-based access control, financial record management, and aggregated analytics.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Quick Start](#quick-start)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Role & Permission Model](#role--permission-model)
- [Database Schema](#database-schema)
- [Design Decisions & Assumptions](#design-decisions--assumptions)
- [Running Tests](#running-tests)

---

## Tech Stack

| Layer      | Choice                                    | Reason                                                        |
| ---------- | ----------------------------------------- | ------------------------------------------------------------- |
| Runtime    | Node.js 18+                               | Stable LTS, fast I/O, wide ecosystem                          |
| Framework  | Express 4                                 | Mature, minimal, well-understood                              |
| Database   | SQLite via `sqlite3`               | Zero-config, serverless, synchronous API avoids callback hell |
| Auth       | JWT (access) + hashed refresh tokens (DB) | Stateless access; refresh token rotation prevents replay      |
| Validation | Zod                                       | Type-safe, composable, excellent error messages               |
| Password   | bcryptjs (cost 12)                        | Industry standard; async-safe                                 |
| Rate Limit | express-rate-limit                        | Basic DDoS mitigation                                         |
| Testing    | Jest + Supertest                          | Fast, native ESM support, full HTTP integration tests         |

---

## Architecture

```
src/
├── config/
│   ├── constants.js      # Roles, permissions map, app-wide config
│   └── database.js       # SQLite init, schema creation, WAL mode
├── controllers/
│   ├── auth.controller.js
│   ├── users.controller.js
│   ├── records.controller.js
│   └── dashboard.controller.js
├── middleware/
│   ├── auth.middleware.js    # authenticate() + authorize(permission)
│   ├── error.middleware.js   # Global error handler + 404
│   └── logger.middleware.js  # Request logger
├── models/
│   ├── user.model.js         # All user DB queries
│   └── record.model.js       # All record + analytics DB queries
├── routes/
│   ├── auth.routes.js
│   ├── users.routes.js
│   ├── records.routes.js
│   └── dashboard.routes.js
├── services/
│   └── auth.service.js       # JWT, bcrypt, refresh token logic
├── utils/
│   ├── response.js           # Consistent JSON response helpers
│   └── seed.js               # DB seeder with 6 months of sample data
├── validators/
│   └── schemas.js            # Zod schemas + validate() middleware factory
├── app.js                    # Express app setup (no listen)
└── server.js                 # Entry point (listen + graceful shutdown)
```

**Separation of concerns:**

- `models` handle all database interaction (queries only)
- `services` contain business logic that doesn't belong in controllers (auth crypto)
- `controllers` orchestrate: validate input → call model/service → return response
- `middleware` handles cross-cutting concerns (auth, logging, errors)
- `validators` define input contracts using Zod

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Seed the database (creates users + 6 months of sample data)
npm run seed

# 3. Start the server
npm run dev        # development (nodemon)
npm start          # production
```

The API will be available at `http://localhost:3000`.

Health check: `GET /health`

---

## Environment Variables

| Variable          | Default                | Description                  |
| ----------------- | ---------------------- | ---------------------------- |
| `PORT`            | `3000`                 | Server port                  |
| `DB_PATH`         | `./data/finance.db`    | SQLite database file path    |
| `JWT_SECRET`      | (hardcoded dev secret) | **Change in production!**    |
| `JWT_EXPIRES_IN`  | `15m`                  | Access token TTL             |
| `ALLOWED_ORIGINS` | `*`                    | Comma-separated CORS origins |

---

## API Reference

All protected endpoints require:

```
Authorization: Bearer <accessToken>
```

Responses follow a consistent envelope:

```json
{ "success": true, "data": { ... } }
{ "success": false, "error": "...", "details": [...] }
```

---

### Auth

#### `POST /api/auth/register`

Create a new user account. Without an admin token, role is always `viewer`.

**Body:**

```json
{
  "name": "Alice Admin",
  "email": "alice@example.com",
  "password": "SecurePass@123",
  "role": "admin"
}
```

**Response `201`:**

```json
{
  "success": true,
  "data": {
    "user": {
      "id": "...",
      "name": "Alice Admin",
      "email": "...",
      "role": "admin",
      "status": "active"
    },
    "accessToken": "<jwt>",
    "refreshToken": "<base64>"
  }
}
```

---

#### `POST /api/auth/login`

**Body:** `{ "email": "...", "password": "..." }`
**Response `200`:** Same structure as register.

---

#### `POST /api/auth/refresh`

Exchange a refresh token for a new access + refresh token pair (rotation).

**Body:** `{ "refreshToken": "<base64>" }`

---

#### `POST /api/auth/logout` 🔒

Revokes the provided refresh token.

**Body:** `{ "refreshToken": "<base64>" }`

---

#### `GET /api/auth/me` 🔒

Returns the authenticated user's profile.

---

### Users (Admin only unless noted)

#### `GET /api/users` 🔒 `admin`

List all users with pagination.

**Query params:** `page`, `limit`, `role`, `status`

**Response `200`:**

```json
{
  "success": true,
  "data": [
    {
      "id": "...",
      "name": "...",
      "email": "...",
      "role": "...",
      "status": "..."
    }
  ],
  "pagination": { "total": 3, "page": 1, "limit": 20, "totalPages": 1 }
}
```

---

#### `GET /api/users/:id` 🔒 `admin`

Get a single user by ID.

---

#### `PATCH /api/users/:id` 🔒

Update a user. Admins can update any user including role/status. Regular users can only update their own `name`, `email`, and `password`.

**Body (any subset):**

```json
{
  "name": "New Name",
  "email": "new@email.com",
  "password": "NewPass@123",
  "role": "analyst",
  "status": "inactive"
}
```

---

#### `DELETE /api/users/:id` 🔒 `admin`

Permanently deletes a user and all associated records. Admins cannot delete themselves.

---

### Financial Records

#### `GET /api/records` 🔒 `admin`, `analyst`

List records with filtering and pagination.

**Query params:**
| Param | Type | Example | Description |
|------------|--------|---------------|------------------------------|
| `page` | number | `1` | Page number |
| `limit` | number | `20` | Records per page (max 100) |
| `type` | string | `income` | Filter by type |
| `category` | string | `salary` | Filter by category |
| `startDate` | date | `2024-01-01` | Filter from date (inclusive) |
| `endDate` | date | `2024-03-31` | Filter to date (inclusive) |
| `search` | string | `groceries` | Search in notes/category |

**Response `200`:**

```json
{
  "success": true,
  "data": [
    {
      "id": "...",
      "user_id": "...",
      "user_name": "Alice Admin",
      "amount": 85000,
      "type": "income",
      "category": "salary",
      "date": "2024-01-01",
      "notes": "January salary",
      "created_at": "...",
      "updated_at": "..."
    }
  ],
  "pagination": { "total": 42, "page": 1, "limit": 20, "totalPages": 3 }
}
```

---

#### `GET /api/records/:id` 🔒 `admin`, `analyst`

Get a single record by ID.

---

#### `POST /api/records` 🔒 `admin`

Create a new financial record.

**Body:**

```json
{
  "amount": 85000,
  "type": "income",
  "category": "salary",
  "date": "2024-01-15",
  "notes": "Monthly salary"
}
```

---

#### `PATCH /api/records/:id` 🔒 `admin`

Update any field of a record.

---

#### `DELETE /api/records/:id` 🔒 `admin`

Soft-deletes a record (sets `deleted_at`). Records are excluded from all queries and analytics after deletion but remain in the DB for audit purposes.

---

### Dashboard

All dashboard endpoints require `dashboard:read` permission (all roles).

#### `GET /api/dashboard/overview` 🔒

Single-call convenience endpoint. Returns summary + top 5 categories + recent activity + monthly trends.

```json
{
  "success": true,
  "data": {
    "summary": { "totalIncome": 510000, "totalExpenses": 187400, "netBalance": 322600, "totalRecords": 48 },
    "topCategories": [ { "category": "salary", "type": "income", "total": 510000, "count": 6 } ],
    "recentActivity": [ { ... } ],
    "monthlyTrends": [ { "month": "2024-01", "income": 85000, "expenses": 32000, "net": 53000 } ]
  }
}
```

---

#### `GET /api/dashboard/summary` 🔒

**Query:** `startDate`, `endDate`

```json
{
  "totalIncome": 510000,
  "totalExpenses": 187400,
  "netBalance": 322600,
  "totalRecords": 48
}
```

---

#### `GET /api/dashboard/categories` 🔒

**Query:** `type`, `startDate`, `endDate`

```json
{
  "categories": [
    { "category": "salary", "type": "income", "total": 510000, "count": 6 }
  ]
}
```

---

#### `GET /api/dashboard/trends/monthly` 🔒

**Query:** `year` (default: current year)

```json
{
  "trends": [
    { "month": "2024-01", "income": 85000, "expenses": 32000, "net": 53000 }
  ],
  "year": 2024
}
```

---

#### `GET /api/dashboard/trends/weekly` 🔒

Returns last 12 weeks of data.

---

#### `GET /api/dashboard/recent` 🔒

**Query:** `limit` (default 10, max 50)

---

## Role & Permission Model

| Permission       | admin | analyst | viewer |
| ---------------- | :---: | :-----: | :----: |
| `users:create`   |  ✅   |   ❌    |   ❌   |
| `users:read`     |  ✅   |   ❌    |   ❌   |
| `users:update`   |  ✅   |   ❌    |   ❌   |
| `users:delete`   |  ✅   |   ❌    |   ❌   |
| `records:create` |  ✅   |   ❌    |   ❌   |
| `records:read`   |  ✅   |   ✅    |   ❌   |
| `records:update` |  ✅   |   ❌    |   ❌   |
| `records:delete` |  ✅   |   ❌    |   ❌   |
| `dashboard:read` |  ✅   |   ✅    |   ✅   |

Permissions are enforced via `authorize(permission)` middleware, which reads from a central `PERMISSIONS` map in `constants.js`. Adding a new permission is a two-line change.

Default seeded credentials:

```
admin@finance.dev    / Admin@1234    (role: admin)
analyst@finance.dev  / Analyst@1234  (role: analyst)
viewer@finance.dev   / Viewer@1234   (role: viewer)
```

---

## Database Schema

```sql
users (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  email        TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role         TEXT CHECK(role IN ('admin','analyst','viewer')),
  status       TEXT CHECK(status IN ('active','inactive')),
  created_at   TEXT,
  updated_at   TEXT
)

financial_records (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id),
  amount      REAL CHECK(amount > 0),
  type        TEXT CHECK(type IN ('income','expense')),
  category    TEXT NOT NULL,
  date        TEXT NOT NULL,          -- YYYY-MM-DD
  notes       TEXT,
  deleted_at  TEXT DEFAULT NULL,      -- soft delete
  created_at  TEXT,
  updated_at  TEXT
)

refresh_tokens (
  id          TEXT PRIMARY KEY,
  user_id     TEXT REFERENCES users(id),
  token_hash  TEXT NOT NULL,          -- SHA-256 of raw token
  expires_at  TEXT NOT NULL,
  created_at  TEXT
)
```

Indexes on: `user_id`, `date`, `type`, `category`, `deleted_at`, `email`.

---

## Design Decisions & Assumptions

**SQLite over Postgres/MySQL:**
No external service to spin up. WAL mode gives decent concurrent read throughput. Swapping to Postgres would only require changing `sqlite3` to `pg` and adjusting query syntax minimally.

**Synchronous SQLite API (`sqlite3`):**
Avoids async/await overhead in every model method. SQLite I/O is disk-local and fast enough; for high-concurrency needs, moving to Postgres with an async driver is the natural upgrade path.

**Soft Delete for records:**
Financial data is sensitive. Hard deletes destroy audit trails. `deleted_at` provides a clean "deleted" state while keeping the data for potential recovery or compliance.

**Refresh Token Rotation:**
Each use of a refresh token issues a new one and invalidates the old. This limits the blast radius of a stolen refresh token to one use.

**Records are organisation-wide:**
Any admin can create records attributed to themselves. Analysts can read all records (not filtered by owner) since they're analysing the organisation's finances, not personal accounts.

**Amount is always positive:**
The `type` field (`income`/`expense`) carries the sign semantics. Storing negative amounts would be redundant and error-prone.

**No soft delete for users:**
Users are deleted with cascade to prevent orphaned data. In a stricter audit system, soft-deleting users (with `deleted_at`) would be the right approach.

---

## Running Tests

```bash
npm test
```

Tests use a separate in-memory SQLite database (auto-created, auto-cleaned). Coverage includes:

- Auth flows (register, login, token refresh, rejection of bad credentials)
- Record CRUD and soft delete
- Filter/pagination
- Dashboard summary accuracy
- Role-based access control (403 for forbidden actions, 401 for unauthenticated)
