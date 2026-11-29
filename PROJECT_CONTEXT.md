# Student Academic Tracker - Project Context

## Project Purpose
An admin-controlled academic tracking system designed to separate official academic tasks (managed by admins) from student tracking (view-only for students). It helps students manage deadlines, courses, and tasks without giving them edit permissions over official data.

## Tech Stack
- **Frontend**: React.js (Vite), React Router, Plain CSS (Responsive), Lucide React (Icons).
- **Backend**: Node.js, Express.js.
- **Database**: MongoDB Atlas + Mongoose.

## Architecture
Monorepo structure containing two main environments:
- `client/`: The React frontend application.
- `server/`: The Node.js/Express backend API.

## Roles & Permissions (Mandatory Backend Auth)
- **Admin**: Full CRUD capabilities. Can create/edit/delete academic tasks, assignments, deadlines, questions, courses, users, and announcements. Can view system analytics.
- **Student**: Read-only access to official data. Can view tasks, questions, and deadlines. Can track their own personal progress/status (e.g., marking tasks as completed locally).

## Current Development Phase
**Completed: Phase 1 & 2 (UI & Frontend Scaffolding)**
- Frontend routes are fully scaffolded, dividing Admin and Student paths.
- UI components (Cards, Modals, Countdowns, TimeBars) are implemented and styled.
- Application is responsive.

**Completed: Phase 3 (Database & Authentication Foundation)**
- Mongoose schemas implemented for `User`, `Course`, `AcademicTask`, `Question`, `Notification`, and `AdminActivityLog`.
- Atlas MongoDB connection active with indexes.
- JWT authentication and bcrypt password hashing implemented.
- Protected route middleware (`protect`, `authorize`, `adminOnly`) implemented.
- Strict role boundaries enforced on the backend (registration forces `role: 'student'`; admin creation restricted to authenticated admins or server-side CLI).

- Multi-identifier authentication implemented: login via Username, Email, or University Roll.
- React client auth context & UI pages (`/login`, `/register`, Navbar Logout, ProtectedRoute) linked to Express backend.

**Completed: Phase 4 (Academic Core, Separation of Concerns & Admin Analytics)**
- CRUD endpoints for Academic Tasks, Courses, and Questions.
- Student personal task completion/progress tracking with database isolation (`StudentTaskProgress`).
- Course management with safe deactivation & dependency protection against dangling references.
- Multi-dimensional server-side search, filtering, and sorting for both Students and Admins.
- Professional Admin Data Statistics Dashboard backed by dedicated high-performance MongoDB aggregation queries (`/api/admin/stats`), displaying 14 core metrics and 6 dynamic charts.
- Admin-controlled Notification & Announcement System supporting broadcast, targeted delivery, scheduling, status disabling/toggling, per-student read receipt tracking, and automatic deadline modification notice triggers.



