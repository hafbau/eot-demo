-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Analysis sessions table with CLAUDE.md naming conventions
CREATE TABLE public.analysis_sessions (
  id bigint generated always as identity primary key,
  "userId" uuid not null references auth.users (id),
  "createdAt" timestamp with time zone default now(),
  "updatedAt" timestamp with time zone default now(),
  
  -- File metadata  
  "scheduleFileUrl" text not null,
  "scheduleFileName" text not null,
  "scheduleFileSize" integer not null,
  
  -- Parsed schedule data (cached)
  "scheduleSummary" jsonb,
  "criticalPathCache" jsonb,
  
  -- Analysis state
  "currentStep" text default 'upload-schedule',
  "analysisStatus" text default 'pending',
  
  -- Performance metrics
  "parseDurationMs" integer,
  "analysisDurationMs" integer
);

-- Always add table comment
comment on table public.analysis_sessions is 'Stores user analysis sessions for EOT platform';

-- Create indexes for foreign keys and commonly queried columns
create index idx_analysis_sessions_user on public.analysis_sessions ("userId");
create index idx_analysis_sessions_created on public.analysis_sessions ("createdAt");

-- RLS policies
alter table public.analysis_sessions enable row level security;

create policy "Users can view own sessions"
  on public.analysis_sessions for select
  using (auth.uid() = "userId");

create policy "Users can create own sessions"
  on public.analysis_sessions for insert
  with check (auth.uid() = "userId");

create policy "Users can update own sessions"  
  on public.analysis_sessions for update
  using (auth.uid() = "userId");

-- Delay analyses table with CLAUDE.md naming conventions
CREATE TABLE public.delay_analyses (
  id bigint generated always as identity primary key,
  "sessionId" bigint not null references public.analysis_sessions (id) on delete cascade,
  "userId" uuid not null references auth.users (id),
  "createdAt" timestamp with time zone default now(),
  "updatedAt" timestamp with time zone default now(),
  
  -- User input
  "delayDescription" text not null,
  
  -- AI extracted data
  "extractedData" jsonb not null,
  "confidenceScore" decimal(3,2),
  
  -- Analysis results
  "impactAnalysis" jsonb,
  "eotDays" integer,
  "criticalImpact" boolean,
  
  -- Generated claim
  "claimPdfUrl" text,
  "claimGeneratedAt" timestamp with time zone
);

-- Always add table comment
comment on table public.delay_analyses is 'Stores AI-generated delay impact analyses for construction projects';

-- Create indexes for foreign keys and commonly queried columns
create index idx_delay_analyses_session on public.delay_analyses ("sessionId");
create index idx_delay_analyses_user on public.delay_analyses ("userId");
create index idx_delay_analyses_created on public.delay_analyses ("createdAt");

-- RLS policies
alter table public.delay_analyses enable row level security;

create policy "Users can view own analyses"
  on public.delay_analyses for select
  using (auth.uid() = "userId");

create policy "Users can create own analyses"
  on public.delay_analyses for insert
  with check (auth.uid() = "userId");

create policy "Users can update own analyses"
  on public.delay_analyses for update
  using (auth.uid() = "userId");

-- Storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES 
  ('project-files', 'project-files', false);