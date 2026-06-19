-- Add optional man_days estimate to projects
ALTER TABLE public.projects ADD COLUMN man_days int;

COMMENT ON COLUMN public.projects.man_days IS 'Estimated man days for the project (optional)';
