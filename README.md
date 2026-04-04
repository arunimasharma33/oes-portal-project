# OES Portal – Online Examination System
### VIT Vellore · Arunima (23BIT0099)

---

## Quick Start (3 steps)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure Supabase
Open `src/supabase.js` and replace the two placeholder values:
```js
const supabaseUrl = 'https://YOUR_PROJECT_ID.supabase.co';
const supabaseKey = 'YOUR_ANON_PUBLIC_KEY';
```
Get these from: **Supabase Dashboard → Settings → API**

### 3. Run the app
```bash
npm start
```
Opens at http://localhost:3000

---

## Supabase Database Setup

Run this SQL in **Supabase → SQL Editor → New Query**:

```sql
-- Create tables
create table users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique not null,
  password text not null,
  role text check (role in ('admin','examiner','student')) default 'student',
  reg_no text,
  created_at timestamptz default now()
);

create table questions (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  text text not null,
  options jsonb not null,
  answer int,
  difficulty text check (difficulty in ('Easy','Medium','Hard')) default 'Medium',
  marks int default 2,
  created_by uuid references users(id),
  created_at timestamptz default now()
);

create table exams (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subject text,
  duration int not null,
  total_marks int default 0,
  scheduled_at timestamptz not null,
  question_ids uuid[] default '{}',
  allowed_students uuid[] default '{}',
  status text default 'upcoming',
  created_by uuid references users(id),
  created_at timestamptz default now()
);

create table results (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references exams(id),
  student_id uuid references users(id),
  student_name text,
  score int not null,
  total_marks int not null,
  answers jsonb,
  status text check (status in ('pass','fail','pending_review')),
  submitted_at timestamptz default now()
);

-- Disable RLS for development
alter table users disable row level security;
alter table questions disable row level security;
alter table exams disable row level security;
alter table results disable row level security;

-- Seed demo users
insert into users (name, email, password, role) values
  ('Admin', 'admin@oes.edu', 'admin123', 'admin'),
  ('Dr. Smith', 'smith@oes.edu', 'exam123', 'examiner'),
  ('Arunima', 'arunima@oes.edu', 'student123', 'student');
```

**Existing database:** if you already applied an older schema, run:

```sql
alter table questions alter column answer drop not null;

-- If this fails, open results → Constraints in Supabase and drop the check on `status`, then:
alter table results add constraint results_status_check check (status in ('pass', 'fail', 'pending_review'));
```

---

## Demo Login Credentials

| Role     | Email                 | Password    |
|----------|-----------------------|-------------|
| Admin    | admin@oes.edu         | admin123    |
| Examiner | smith@oes.edu         | exam123     |
| Student  | arunima@oes.edu       | student123  |

---

## Features by Role

**Admin**
- Dashboard with system-wide stats
- Create / edit / delete exams
- Manage question bank
- View all results
- User management
- Reports & analytics

**Examiner / Faculty**
- Create and manage own exams
- Add / edit / delete questions
- View results for own exams
- Subject-wise analytics

**Student**
- View available exams
- Take timed exams with live countdown
- Auto-submit on timer expiry
- Instant results with answer review
- View result history

---

## Tech Stack
- React 18
- Supabase (PostgreSQL)
- Google Fonts (Playfair Display + DM Sans)
- Zero external UI libraries
