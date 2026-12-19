-- Medical Report Analyzer — Supabase Postgres Schema & Row Level Security
-- Run this script once in your Supabase Dashboard -> SQL Editor.

-- 1. User Consent Records
create table if not exists public.consents (
  user_id uuid primary key references auth.users(id) on delete cascade,
  version text not null,
  accepted_at timestamptz not null default now(),
  authorized_patient boolean not null default false,
  informational_only boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.consents enable row level security;

drop policy if exists "Users read own consent" on public.consents;
create policy "Users read own consent"
  on public.consents for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own consent" on public.consents;
create policy "Users insert own consent"
  on public.consents for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own consent" on public.consents;
create policy "Users update own consent"
  on public.consents for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own consent" on public.consents;
create policy "Users delete own consent"
  on public.consents for delete
  using (auth.uid() = user_id);

-- 2. Saved Medical Reports (Blood, X-ray printed text, ECG printed text)
create table if not exists public.reports (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  modality text not null check (modality in ('blood', 'xray', 'ecg')),
  status text not null,
  mode text,
  document_meta jsonb,
  metadata jsonb,
  file_meta jsonb not null,
  items jsonb,
  printed_measurements jsonb,
  report_text_sections jsonb,
  unreadable_sections jsonb,
  explanation jsonb,
  review_flags jsonb,
  quality_checks jsonb,
  needs_clinician_review boolean not null default false,
  reviewed_by_clinician boolean not null default false,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists reports_user_created_idx
  on public.reports (user_id, created_at desc);

alter table public.reports enable row level security;

drop policy if exists "Users read own reports" on public.reports;
create policy "Users read own reports"
  on public.reports for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own reports" on public.reports;
create policy "Users insert own reports"
  on public.reports for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own reports" on public.reports;
create policy "Users update own reports"
  on public.reports for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own reports" on public.reports;
create policy "Users delete own reports"
  on public.reports for delete
  using (auth.uid() = user_id);

-- 3. Feedback Entries
create table if not exists public.feedback (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  report_id text,
  category text not null check (
    category in (
      'Extraction error',
      'Unclear explanation',
      'Safety concern',
      'Other'
    )
  ),
  message text not null check (char_length(message) <= 4000),
  created_at timestamptz not null default now()
);

create index if not exists feedback_user_created_idx
  on public.feedback (user_id, created_at desc);

alter table public.feedback enable row level security;

drop policy if exists "Users read own feedback" on public.feedback;
create policy "Users read own feedback"
  on public.feedback for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own feedback" on public.feedback;
create policy "Users insert own feedback"
  on public.feedback for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own feedback" on public.feedback;
create policy "Users delete own feedback"
  on public.feedback for delete
  using (auth.uid() = user_id);
