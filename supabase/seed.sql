-- =============================================================
-- seed.sql — Demo data matching Quill mock state
-- Run after migrations: supabase db reset
-- =============================================================

-- Demo users in auth.users (Supabase local dev only — passwords: "password123")
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
VALUES
  ('00000000-0000-0000-0000-000000000001', 'alex@quill.dev',
   crypt('password123', gen_salt('bf')),
   now(), '{"full_name":"Alex Rivera","role":"Admin"}', now(), now()),
  ('00000000-0000-0000-0000-000000000002', 'sam@quill.dev',
   crypt('password123', gen_salt('bf')),
   now(), '{"full_name":"Sam Chen","role":"Manager"}', now(), now()),
  ('00000000-0000-0000-0000-000000000003', 'jordan@quill.dev',
   crypt('password123', gen_salt('bf')),
   now(), '{"full_name":"Jordan Park","role":"Member"}', now(), now()),
  ('00000000-0000-0000-0000-000000000004', 'taylor@quill.dev',
   crypt('password123', gen_salt('bf')),
   now(), '{"full_name":"Taylor Kim","role":"Member"}', now(), now()),
  ('00000000-0000-0000-0000-000000000005', 'client@acme.com',
   crypt('password123', gen_salt('bf')),
   now(), '{"full_name":"Morgan Lee","role":"Client"}', now(), now())
ON CONFLICT (id) DO NOTHING;

-- Profiles (trigger normally handles this, seed explicitly for determinism)
INSERT INTO public.profiles (id, full_name, initials, color, role, title) VALUES
  ('00000000-0000-0000-0000-000000000001', 'Alex Rivera',  'AR', '#6366f1', 'Admin',   'Product Lead'),
  ('00000000-0000-0000-0000-000000000002', 'Sam Chen',     'SC', '#10b981', 'Manager', 'Project Manager'),
  ('00000000-0000-0000-0000-000000000003', 'Jordan Park',  'JP', '#f59e0b', 'Member',  'Designer'),
  ('00000000-0000-0000-0000-000000000004', 'Taylor Kim',   'TK', '#ef4444', 'Member',  'Developer'),
  ('00000000-0000-0000-0000-000000000005', 'Morgan Lee',   'ML', '#8b5cf6', 'Client',  'Client')
ON CONFLICT (id) DO NOTHING;

-- Clients
INSERT INTO public.clients (id, name, contact_name, initials, color) VALUES
  ('10000000-0000-0000-0000-000000000001', 'Acme Corp',      'Morgan Lee',  'AC', '#8b5cf6'),
  ('10000000-0000-0000-0000-000000000002', 'Bright Media',   'Dana White',  'BM', '#06b6d4'),
  ('10000000-0000-0000-0000-000000000003', 'Horizon Group',  'Casey Brown', 'HG', '#f97316')
ON CONFLICT (id) DO NOTHING;

-- Projects
INSERT INTO public.projects (id, name, client_id, manager_id, status, start_date, end_date, budget, progress) VALUES
  ('20000000-0000-0000-0000-000000000001', 'Acme Rebrand',
   '10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002',
   'Active', '2026-01-01', '2026-06-30', 45000, 62),
  ('20000000-0000-0000-0000-000000000002', 'Bright Media Website',
   '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002',
   'Active', '2026-03-01', '2026-08-31', 28000, 35),
  ('20000000-0000-0000-0000-000000000003', 'Horizon Dashboard',
   '10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001',
   'On Hold', '2025-11-01', '2026-07-31', 62000, 18)
ON CONFLICT (id) DO NOTHING;

-- Project members
INSERT INTO public.project_members (project_id, user_id) VALUES
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001'),
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002'),
  ('20000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002'),
  ('20000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003'),
  ('20000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004')
ON CONFLICT DO NOTHING;

-- Tasks
INSERT INTO public.tasks (id, project_id, title, assignee_id, status, priority, due_date, recurrence) VALUES
  ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
   'Finalize brand guidelines', '00000000-0000-0000-0000-000000000003',
   'In Progress', 'High', '2026-06-20', 'None'),
  ('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001',
   'Review logo concepts', '00000000-0000-0000-0000-000000000002',
   'Review', 'Medium', '2026-06-18', 'None'),
  ('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001',
   'Client presentation deck', '00000000-0000-0000-0000-000000000001',
   'Todo', 'Urgent', '2026-06-17', 'None'),
  ('30000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002',
   'Homepage wireframes', '00000000-0000-0000-0000-000000000003',
   'Done', 'Medium', '2026-06-10', 'None'),
  ('30000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000002',
   'Set up CMS', '00000000-0000-0000-0000-000000000004',
   'In Progress', 'High', '2026-06-25', 'None'),
  ('30000000-0000-0000-0000-000000000006', '20000000-0000-0000-0000-000000000003',
   'Weekly standup notes', '00000000-0000-0000-0000-000000000002',
   'Todo', 'Low', '2026-06-17', 'Weekly')
ON CONFLICT (id) DO NOTHING;

-- Milestones
INSERT INTO public.milestones (id, project_id, title, due_date, status) VALUES
  ('40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
   'Brand Identity Complete', '2026-04-30', 'Completed'),
  ('40000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001',
   'Style Guide Delivered', '2026-05-31', 'In Progress'),
  ('40000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001',
   'Final Handoff', '2026-06-30', 'Pending'),
  ('40000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002',
   'Design Approval', '2026-05-15', 'Completed'),
  ('40000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000002',
   'Development Complete', '2026-08-01', 'Pending')
ON CONFLICT (id) DO NOTHING;

-- Invoices
INSERT INTO public.invoices (id, project_id, amount, status, issued_date, due_date) VALUES
  ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
   12500, 'Paid', '2026-04-01', '2026-04-30'),
  ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001',
   12500, 'Sent', '2026-05-01', '2026-05-31'),
  ('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002',
   8000, 'Overdue', '2026-05-01', '2026-05-15'),
  ('50000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000003',
   15000, 'Draft', '2026-06-01', '2026-06-30')
ON CONFLICT (id) DO NOTHING;

-- Change requests
INSERT INTO public.change_requests (id, project_id, title, summary, cost_delta, days_delta, status) VALUES
  ('60000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
   'Add motion design to brand kit', 'Client requested animated logo variants for digital use.',
   3500, 7, 'Approved'),
  ('60000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002',
   'Multilingual support', 'Add French and Spanish versions of all pages.',
   6000, 14, 'Pending')
ON CONFLICT (id) DO NOTHING;

-- Agreements
INSERT INTO public.agreements (id, project_id, type, title, value, status) VALUES
  ('70000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001',
   'SOW', 'Statement of Work — Acme Rebrand', 45000, 'Active'),
  ('70000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001',
   'Amendment', 'CR-001 Motion Design Amendment', 3500, 'Active')
ON CONFLICT (id) DO NOTHING;
