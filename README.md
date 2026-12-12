# AlumniConnect

> **Final-year B.Tech Major Project — Shree Vaishnav Vidyapeeth Vishwavidyalaya (SVVV), Indore**
> A centralized alumni data management and engagement platform.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Tech Stack](#tech-stack)
3. [Architecture](#architecture)
4. [Repository Structure](#repository-structure)
5. [Quick Start — Docker Compose](#quick-start--docker-compose-recommended)
6. [Manual Setup](#manual-setup)
   - [Database](#1-database)
   - [Backend (Spring Boot)](#2-backend-spring-boot)
   - [Analytics Service (Python)](#3-analytics-service-python)
   - [Frontend (React)](#4-frontend-react)
7. [Environment Variables](#environment-variables)
8. [Demo Credentials](#demo-credentials)
9. [Feature Map](#feature-map)
10. [API Reference](#api-reference)
11. [Database Schema](#database-schema)
12. [Design System](#design-system)
13. [Known Issues & Follow-ups](#known-issues--follow-ups)

---

## Project Overview

AlumniConnect solves a real problem at SVVV: alumni data lives in spreadsheets, engagement happens on WhatsApp, and the placement office has no direct line to alumni for student mentoring or job referrals. This platform replaces all of that with a single web application that:

- Gives **admins** a structured alumni database with CSV import, search, filtering, and audit logging.
- Lets **alumni** claim their own profiles, post jobs, mentor students, and interact with the community feed.
- Lets **students** browse the alumni directory, request mentorship, browse job listings, and attend events.
- Provides **real-time messaging** (STOMP/WebSocket) — department group chats and direct DMs.
- Surfaces **analytics** (alumni by industry, location, department, batch) via a dedicated Python/Pandas service.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite 8, React Router v6, Tailwind CSS v4, Axios, Recharts, STOMP.js |
| Backend | Spring Boot 3.3.4, Java 21, Spring Data JPA, Spring Security 6, JWT, WebSocket/STOMP |
| Database | MySQL 8.0 |
| Analytics | Python 3.11, FastAPI, Pandas, SQLAlchemy |
| Infrastructure | Docker, Docker Compose, Nginx (serves the React build) |

---

## Architecture

```
Browser (React SPA)
        │  HTTPS REST + WebSocket/STOMP
        ▼
Spring Boot API  (:8080/api)
        │  Internal HTTP only (never reached from browser)
        ▼
Python/FastAPI Analytics  (:8000)
        │
        ▼
MySQL 8.0  (:3306)
```

**One backend from the browser's perspective.** The frontend only ever talks to Spring Boot. The analytics service is an internal dependency — Spring Boot calls it when it needs Pandas-computed statistics or company-name normalisation and exposes the results as ordinary REST endpoints. The browser never touches FastAPI.

**JWT authentication** is stateless. Tokens are stored in `sessionStorage` (not `localStorage`) so a closed tab doesn't leave a live session. A 401 from any request clears the session and redirects to `/login` exactly once, centrally in `axiosClient.js`.

**Role enforcement** happens at two levels: the frontend `ProtectedRoute` (UX gating) and Spring Boot `@PreAuthorize` / `SecurityConfig` (actual enforcement). Both must pass.

---

## Repository Structure

```
alumniconnect-backend/          Spring Boot project
├── src/main/java/...           Controllers, services, repositories, DTOs, entities
├── src/test/java/...           Unit tests (AuthService, EventService, AlumniService)
├── database/
│   ├── schema.sql              Full DDL — run this first
│   ├── demo_data.sql           Seed data (demo accounts, sample records)
│   └── ER_DIAGRAM.md           Entity relationship diagram + design notes
├── docs/API_CONTRACT.md        Full REST + WebSocket API reference
├── Dockerfile
├── docker-compose.yml          ← start the whole stack from here
└── pom.xml

alumniconnect-analytics/        Python/FastAPI service
├── app/                        FastAPI routes + Pandas analytics logic
├── tests/
├── requirements.txt
└── Dockerfile

alumniconnect-frontend/         React + Vite SPA
├── src/
│   ├── api/                    One file per resource (authApi, alumniApi, ...)
│   ├── app/                    App.jsx + router.jsx
│   ├── components/
│   │   ├── ui/                 Design-system primitives (Button, Card, Badge, ...)
│   │   ├── layout/             AppShell, Sidebar, Topbar, AuthLayout
│   │   └── common/             PageHeader, DepartmentPicker, PersonRow, ...
│   ├── context/                AuthContext (session state)
│   ├── features/               One folder per module — each owns its page(s)
│   │   ├── auth/               Login, Register, ClaimProfile
│   │   ├── dashboard/          StudentDashboard, AlumniDashboard, AdminDashboard
│   │   ├── directory/          AlumniDirectoryPage, AlumniCard, AlumniProfileDetailPage
│   │   ├── mentorship/         MentorshipPage
│   │   ├── events/             EventsPage
│   │   ├── jobs/               JobsPage
│   │   ├── feed/               FeedPage (social posts, comments, likes)
│   │   ├── groups/             GroupsPage, GroupDetailPage
│   │   ├── chat/               MessagesPage, ChatProvider (STOMP)
│   │   ├── announcements/      AnnouncementsPage
│   │   ├── notifications/      NotificationsPage
│   │   ├── profile/            ProfileSettingsPage
│   │   └── admin/              AlumniManagementPage, CsvImportPage, EventManagement,
│   │                           JobModerationPage, AnalyticsPage, AuditLogPage,
│   │                           AdminDashboard
│   ├── hooks/                  useAuth
│   ├── routes/                 ProtectedRoute
│   └── utils/                  constants, formatters, cn, chartTheme
├── public/
├── .env.example
├── Dockerfile
├── nginx.conf
├── package.json
└── vite.config.js
```

---

## Quick Start — Docker Compose (Recommended)

**Prerequisites:** Docker and Docker Compose installed.

```bash
# 1. Place the three project folders as siblings:
#    alumniconnect-backend/
#    alumniconnect-analytics/
#    alumniconnect-frontend/

# 2. From the backend folder:
cd alumniconnect-backend
docker compose up --build
```

That single command:
- Starts MySQL 8.0, loads `schema.sql` and `demo_data.sql` automatically
- Builds and starts the Spring Boot backend (`:8080`)
- Builds and starts the Python analytics service (`:8000`)
- Builds and serves the React frontend via Nginx (`:5173`)

Once all four containers are healthy, open **http://localhost:5173**.

> **First run note:** The MySQL health-check waits for the schema to load before the backend starts. This takes ~30 seconds on first run. Watch the logs — when you see `Started AlumniConnectApplication`, everything is ready.

---

## Manual Setup

### 1. Database

```bash
# Create the database and load the schema
mysql -u root -p < alumniconnect-backend/database/schema.sql

# Load demo data (optional but recommended for testing)
mysql -u root -p alumniconnect < alumniconnect-backend/database/demo_data.sql
```

### 2. Backend (Spring Boot)

**Requirements:** Java 21, Maven 3.9+

```bash
cd alumniconnect-backend

# Set environment variables (see Environment Variables section below)
export DB_HOST=localhost
export DB_USERNAME=root
export DB_PASSWORD=yourpassword
export JWT_SECRET=$(openssl rand -base64 64)
export FRONTEND_ORIGIN=http://localhost:5173
export ANALYTICS_SERVICE_URL=http://localhost:8000

# Run
mvn spring-boot:run
```

The API starts at **http://localhost:8080/api**.
Swagger UI: **http://localhost:8080/api/swagger-ui.html**

### 3. Analytics Service (Python)

**Requirements:** Python 3.11+

```bash
cd alumniconnect-analytics
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The analytics service starts at **http://localhost:8000**.
(The backend calls it internally — you don't need to interact with it directly.)

### 4. Frontend (React)

**Requirements:** Node.js 20+

```bash
cd alumniconnect-frontend
npm install
cp .env.example .env
# Edit .env: set VITE_API_BASE_URL=http://localhost:8080/api
npm run dev
```

The dev server starts at **http://localhost:5173**.

**Production build:**
```bash
npm run build    # output in dist/
npm run preview  # preview the production build locally
```

---

## Environment Variables

### Backend (`alumniconnect-backend`)

| Variable | Required | Default | Description |
|---|---|---|---|
| `DB_HOST` | Yes | `localhost` | MySQL host |
| `DB_PORT` | No | `3306` | MySQL port |
| `DB_USERNAME` | Yes | — | MySQL username |
| `DB_PASSWORD` | Yes | — | MySQL password |
| `JWT_SECRET` | Yes | — | HS256 signing key (min 32 chars; use `openssl rand -base64 64` in prod) |
| `JWT_EXPIRY_HOURS` | No | `24` | Token lifetime in hours |
| `FRONTEND_ORIGIN` | Yes | — | CORS allowed origin (e.g. `http://localhost:5173`) |
| `ANALYTICS_SERVICE_URL` | No | `http://localhost:8000` | Internal URL of the Python analytics service |

### Frontend (`alumniconnect-frontend`)

| Variable | Required | Description |
|---|---|---|
| `VITE_API_BASE_URL` | Yes | Full URL of the Spring Boot API (e.g. `http://localhost:8080/api`) |

---

## Demo Credentials

These accounts are created by `demo_data.sql`:

| Role | Email | Password |
|---|---|---|
| **Admin** | admin@svvv.edu.in | `Password@123` |
| **Alumni** | rahul.sharma@gmail.com | `Password@123` |
| **Alumni** | vikram.singh@hotmail.com | `Password@123` |
| **Student** | arjun.meena@svvv.edu.in | `Password@123` |
| **Student** | kavya.patel@svvv.edu.in | `Password@123` |

---

## Feature Map

### Authentication
- Login (all roles)
- Student self-registration
- Alumni profile claim (two-step: lookup by enrollment number → verify → set password)
- JWT-based session, stored in `sessionStorage`

### Admin
| Feature | Description |
|---|---|
| Dashboard | Stat tiles (total alumni, students, events, jobs) + charts |
| Alumni Records | Search/filter/paginate alumni database; invite unclaimed profiles; activate/deactivate accounts |
| CSV Import | Upload → column mapping → preview → confirm; company-name normalisation via analytics service. CSV only (export Excel sheets as CSV UTF-8) |
| Event Management | Create, publish, and cancel institutional events |
| Job Moderation | Approve or reject alumni job postings |
| Analytics | Alumni by industry, location, department, and batch (Recharts + Python/Pandas backend) |
| Audit Log | Immutable log of every admin action with timestamp and details |
| User Accounts | Account list with role filter and deactivation controls |

### Alumni
| Feature | Description |
|---|---|
| Dashboard | Pending mentorship requests, own job postings, registered events |
| Directory | Browse and search all alumni profiles |
| Profile | Edit professional details (company, title, location, LinkedIn, GitHub, skills, summary); institution-controlled fields shown read-only |
| Mentorship | Accept or decline student mentorship requests |
| Events | Browse and register for events |
| Jobs | Post job listings (pending admin approval); manage own listings |
| Feed | Post updates, like and comment; visibility controls (Public / Alumni only / Department / Connections) |
| Groups | Department group chats and feeds |
| Messages | Real-time direct messaging (STOMP/WebSocket) |
| Notifications | Platform notifications with read/unread state |

### Student
| Feature | Description |
|---|---|
| Dashboard | Recommended alumni, upcoming events, available jobs, mentorship counts |
| Directory | Browse alumni directory; request mentorship from open-to-mentor alumni |
| Profile | Edit skills and career interests; view institution-controlled fields read-only |
| Mentorship | Track sent mentorship requests and their status |
| Events | Browse and register/cancel registration |
| Jobs | Browse and apply for alumni-posted jobs |
| Announcements | Role-filtered announcement feed |
| Feed | View and post to the community feed |
| Groups | Browse department groups; view member lists and group feeds |
| Messages | Real-time direct messaging |
| Notifications | Platform notifications |

---

## API Reference

The full REST + WebSocket contract is in `alumniconnect-backend/docs/API_CONTRACT.md`.

**Base URL:** `http://localhost:8080/api`

**Authentication:** Pass `Authorization: Bearer <token>` on every request except `/auth/**`.

| Module | Base Path |
|---|---|
| Auth | `/auth` |
| Alumni Directory | `/alumni` |
| Alumni (self) | `/alumni/me` |
| Admin — Alumni | `/admin/alumni` |
| Admin — Users | `/admin/users` |
| Admin — Dashboard | `/admin/dashboard` |
| Admin — Analytics | `/admin/analytics` |
| Admin — Audit Log | `/admin/audit-log` |
| Admin — CSV Import | `/admin/alumni/import` |
| Events | `/events` |
| Jobs | `/jobs` |
| Mentorship | `/mentorship` |
| Feed (posts) | `/feed` |
| Announcements | `/announcements` |
| Notifications | `/notifications` |
| Groups | `/groups` |
| Chat (REST) | `/chat` |
| Chat (WebSocket) | `ws://localhost:8080/api/ws` |

**WebSocket events (STOMP):**

| Destination | Direction | Payload |
|---|---|---|
| `/app/chat.send` | Client → Server | `{ conversationId, content, clientId? }` |
| `/app/chat.read` | Client → Server | `{ conversationId, messageId }` |
| `/user/queue/messages` | Server → Client | `{ type: "MESSAGE" \| "READ", ... }` |
| `/user/queue/errors` | Server → Client | `{ code, message }` |

---

## Database Schema

Full DDL is in `alumniconnect-backend/database/schema.sql`. Key tables:

| Table | Description |
|---|---|
| `users` | Auth accounts for all roles |
| `alumni_records` | Institution-controlled alumni data; linked to `users` on claim |
| `student_profiles` | Student academic + career data |
| `events` | Institutional events with capacity tracking |
| `event_registrations` | Join table: user ↔ event |
| `mentorship_requests` | Student → alumni requests with status lifecycle |
| `job_postings` | Alumni-posted jobs with admin approval state |
| `job_applications` | Join table: user ↔ job_posting |
| `posts` | Feed posts with visibility enum |
| `post_likes` | Like/unlike tracking |
| `post_comments` | Threaded comments on posts |
| `announcements` | Role + department + batch targeted announcements |
| `notifications` | Per-user notification inbox |
| `conversations` | Chat threads (DEPARTMENT or DIRECT type) |
| `conversation_participants` | Members of each conversation |
| `messages` | Chat messages with `sentAt` timestamp |
| `alumni_import_batches` | CSV import staging (raw content + column mapping) |
| `admin_audit_log` | Immutable admin action log |

The **institution-controlled / alumni-controlled split** is enforced structurally: `AlumniSelfUpdateRequest` doesn't have fields for `enrollmentNumber`, `department`, or `batch` — the class doesn't define them, so they can't be submitted accidentally. `AdminAlumniUpdateRequest` is the mirror.

---

## Design System

Light and clean — white cards on a soft warm-gray canvas, one blue accent.

- **Tokens** live in `alumniconnect-frontend/src/styles/tokens.css`. Change them there — they propagate everywhere via Tailwind v4's `@theme`.
- **Fonts:** IBM Plex Sans (UI text) + IBM Plex Mono (records: enrollment numbers, batch years, stat counts).
- **Charts:** Recharts can't read CSS variables directly, so `utils/chartTheme.js` mirrors the relevant token values as a plain JS object. Update it alongside `tokens.css` if the palette changes.

---

## Known Issues & Follow-ups

### Backend

- The backend builds with `mvn package` and runs under Docker Compose. Unit tests (`AuthServiceTest`, `EventServiceTest`, `AlumniServiceTest`) cover the JWT claim flow, event capacity enforcement, and directory visibility rules; run them with `mvn test`.
- Email delivery is out of scope (matches the SRS "Optional: Email service" note). `adminInviteToClaim` sets status to `INVITED` but doesn't send an email.
- CSV import stages the raw file content in the database (`alumni_import_batches.staged_content`). Fine for academic import volumes; a production deployment would use object storage.

### Frontend

- Bundle size is ~818 KB uncompressed (~220 KB gzipped), mostly Recharts. Route-level `React.lazy()` on the four admin screens that pull it in would help first-load time.
- `AuthContext` and its hook live in the same file; a Vite fast-refresh lint rule flags this. Harmless but easy to split.

---

## Project Info

| Field | Value |
|---|---|
| **Project Title** | AlumniConnect — Alumni Data Management & Engagement Platform |
| **Institution** | Shree Vaishnav Vidyapeeth Vishwavidyalaya (SVVV), Indore |
| **Programme** | B.Tech — Computer Science & Engineering |
| **Type** | Final Year Major Project |
| **Academic Year** | 2025–2026 |

---

*Built with Spring Boot 3.3.4 · React 19 · MySQL 8 · Python/FastAPI · Docker*
