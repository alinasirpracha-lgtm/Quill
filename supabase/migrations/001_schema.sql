-- =============================================================
-- 001_schema.sql — Quill core tables
-- =============================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- profiles (extends auth.users 1:1)
CREATE TABLE public.profiles (
  id            uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name     text NOT NULL DEFAULT '',
  initials      text NOT NULL DEFAULT '',
  color         text NOT NULL DEFAULT '#6366f1',
  role          text NOT NULL DEFAULT 'Member' CHECK (role IN ('Admin','Manager','Member','Client')),
  title         text NOT NULL DEFAULT '',
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- clients
CREATE TABLE public.clients (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  contact_name  text NOT NULL DEFAULT '',
  initials      text NOT NULL DEFAULT '',
  color         text NOT NULL DEFAULT '#6366f1',
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- projects
CREATE TABLE public.projects (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  client_id     uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  manager_id    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status        text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active','On Hold','Completed')),
  start_date    date,
  end_date      date,
  budget        numeric(12,2),
  progress      int NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- project_members (join)
CREATE TABLE public.project_members (
  project_id  uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  PRIMARY KEY (project_id, user_id)
);

-- tasks
CREATE TABLE public.tasks (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id           uuid REFERENCES public.projects(id) ON DELETE CASCADE,
  title                text NOT NULL,
  assignee_id          uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status               text NOT NULL DEFAULT 'Todo' CHECK (status IN ('Todo','In Progress','Review','Done')),
  priority             text NOT NULL DEFAULT 'Medium' CHECK (priority IN ('Low','Medium','High','Urgent')),
  due_date             date,
  due_rank             text,
  recurrence           text NOT NULL DEFAULT 'None' CHECK (recurrence IN ('None','Daily','Weekly','Monthly')),
  recurrence_end_date  date,
  skip_weekends        bool NOT NULL DEFAULT false,
  parent_task_id       uuid REFERENCES public.tasks(id) ON DELETE CASCADE,
  notes                text,
  completed_at         timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tasks_project_id_idx   ON public.tasks(project_id);
CREATE INDEX tasks_assignee_id_idx  ON public.tasks(assignee_id);
CREATE INDEX tasks_due_date_idx     ON public.tasks(due_date);
CREATE INDEX tasks_parent_id_idx    ON public.tasks(parent_task_id);

-- milestones
CREATE TABLE public.milestones (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title        text NOT NULL,
  due_date     date,
  status       text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','In Progress','Completed')),
  completed_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX milestones_project_id_idx ON public.milestones(project_id);

-- invoices
CREATE TABLE public.invoices (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  amount       numeric(12,2) NOT NULL,
  status       text NOT NULL DEFAULT 'Draft' CHECK (status IN ('Draft','Sent','Overdue','Paid')),
  issued_date  date,
  due_date     date,
  paid_at      timestamptz,
  storage_path text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX invoices_project_id_idx ON public.invoices(project_id);

-- documents
CREATE TABLE public.documents (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name         text NOT NULL,
  type         text NOT NULL DEFAULT 'Notes' CHECK (type IN ('Contract','SOW','Design','Spec','Notes')),
  size         bigint NOT NULL DEFAULT 0,
  uploaded_by  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  storage_path text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX documents_project_id_idx ON public.documents(project_id);

-- change_requests
CREATE TABLE public.change_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title        text NOT NULL,
  summary      text,
  cost_delta   numeric(12,2) NOT NULL DEFAULT 0,
  days_delta   int NOT NULL DEFAULT 0,
  status       text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending','Approved','Rejected')),
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX change_requests_project_id_idx ON public.change_requests(project_id);

-- agreements
CREATE TABLE public.agreements (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  type         text NOT NULL,
  title        text NOT NULL,
  value        numeric(12,2) NOT NULL DEFAULT 0,
  status       text NOT NULL DEFAULT 'Active',
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX agreements_project_id_idx ON public.agreements(project_id);

-- invitations
CREATE TABLE public.invitations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email        text NOT NULL,
  role         text NOT NULL DEFAULT 'Member' CHECK (role IN ('Admin','Manager','Member','Client')),
  invited_by   uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  token        text NOT NULL UNIQUE DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  accepted_at  timestamptz,
  expires_at   timestamptz NOT NULL DEFAULT (now() + interval '7 days'),
  created_at   timestamptz NOT NULL DEFAULT now()
);
