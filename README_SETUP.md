# Private Grievance Management System — Setup & Architecture Guide

## Built-In Full-Stack Runtime
This application runs out-of-the-box with an **Express** backend (`server.ts`), a persistent **SQLite relational database** (`data/grievance.db` using Node 22 `node:sqlite`), private local file storage (`data/uploads/`), `scrypt` password hashing, `HttpOnly` signed session cookies, and server-side streaming AI via `@google/genai` (or optional `OPENAI_API_KEY`).

## First-Time Usage Steps
1. **Initialize Administrator**: Open `/login` and click **Initialize Administrator Account** (available only while zero admin accounts exist). Create your admin account.
2. **Create Staff Accounts**: Sign in as Admin -> open **Staff Management** -> create departmental staff accounts.
3. **Register Students**: Open `/register` to create a student account, enter the 6-digit email verification code shown in the verification preview, and sign in to the Student Dashboard.
4. **Submit & Track Grievances**: File a grievance with attachments, print/download the `GRV-YYYY-NNNN` acknowledgement, assign it to staff as Admin, and update its status through the 7-stage timeline as Staff.

## AI Assistant Configuration
- In AI Studio, add `GEMINI_API_KEY` (or optionally `OPENAI_API_KEY`) in **Settings > Secrets**.
- Never place API keys in frontend files or `VITE_*` variables.

## Optional External Supabase PostgreSQL Migration
If you later wish to migrate to an external Supabase PostgreSQL project, the full PostgreSQL table definitions, sequences, indexes, and Row Level Security (RLS) policies are included in `supabase/migrations/001_initial_schema.sql`.
