# Quill Live Website Audit Report

**URL:** https://7114cb4d.quil-eaq.pages.dev/Quill.dc  
**Date:** 2026-06-20  
**Method:** Playwright end-to-end automation against the live Supabase backend  
**Test users audited:** Admin, Manager, Member, Client

---

## Executive Summary

| Module | Admin | Manager | Member | Client | Notes |
|--------|-------|---------|--------|--------|-------|
| Sign in / Auth | ✅ | ✅ | ✅ | ✅ | All roles land on the correct default screen |
| Dashboard | ✅ | ✅ | N/A | N/A | Stats, attention list, overdue tasks, workload, recent invoices render |
| Projects list | ✅ | ✅ | ✅ (empty) | ✅ (My Projects) | Manager/Member see empty list unless added to a project |
| Create project | ✅ | ✅ | N/A | N/A | Both Admin and Manager can create |
| Project detail / milestones | ✅ | ✅ | ✅ | ✅ read-only | Client view correctly hides edit controls |
| Documents | ✅ | ✅ | N/A | N/A | Create document record works |
| Change requests | ✅ | N/A | N/A | N/A | Admin can create; tab visible to Manager but no create button |
| Agreements | ✅ | N/A | N/A | N/A | Admin-only creation per RLS |
| My Tasks | ✅ | ✅ | ✅ | N/A | Empty for Manager/Member without project membership |
| Create task | ✅ | ❌ | ❌ | N/A | Fails for Manager/Member because they have no visible projects |
| Team / invites | ✅ | N/A | N/A | N/A | UI works, but invitation Edge Function has CORS issues |
| Invoices | ✅ | ✅ | N/A | N/A | Create works, but "mark paid" sends invalid temp ID to Supabase |
| Clients | ✅ | N/A | N/A | N/A | Create works; client user creation Edge Function has CORS issues |
| Theme / appearance | ✅ | ✅ | ✅ | ✅ | Light/dark and accent toggles work |
| Role-based access | ✅ | ✅ | ✅ | ✅ | Client portal correctly restricted |

**Overall:** Core CRUD for projects, invoices, clients, and documents works for Admin/Manager. The biggest issues are (1) **Edge Function CORS misconfiguration** breaking invitations, role edits, and client-user creation; (2) **Manager/Member cannot create tasks** because new projects are not auto-assigning the creator/members; (3) **Invoice/task status updates use temporary string IDs** causing Supabase 400 errors; (4) a **recurring SVG icon parsing error** in the document list.

---

## Credentials Used

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@quill.test | Test@Quill1 |
| Manager | manager@quill.test | Test@Quill2 |
| Member | member@quill.test | Test@Quill3 |
| Client | client@quill.test | Test@Quill4 |

---

## Detailed Findings by Role

### Admin

- **Sign-in:** Lands on Dashboard as expected.
- **Dashboard:** Renders stat cards, "Projects needing attention", overdue tasks, team workload, and recent invoices.
- **Projects:** Creates a project with client, manager, budget, man-days, start/end dates, and milestones. Project appears in list.
- **Project detail:** Overview, Documents, Change Requests, and Agreements tabs all accessible.
- **Documents:** Creates a document record successfully.
- **Change requests:** Creates a change request with cost/timeline impact.
- **Agreements:** Creates an agreement.
- **My Tasks:** Creates a task, toggles completion.
- **Team:** Sends and cancels an invitation; edits and reverts a team member's role.
- **Invoices:** Creates an invoice and marks it paid in the UI.
- **Clients:** Creates a client.
- **Theme toggle:** Switches to dark mode successfully.

**Admin issues found:**
1. `send-invitation` Edge Function is blocked by CORS — the UI shows "Sent" optimistically, but the actual email/invitation record may not be created on the server.
2. `update-user-role` Edge Function is blocked by CORS — role changes are UI-only and revert on reload.
3. `create-client-user` Edge Function is blocked by CORS — portal password is not actually created for the client.
4. "Mark invoice paid" updates Supabase using the temporary `INV-{timestamp}` ID instead of the real UUID, returning HTTP 400.
5. SVG icon path error in document list: `<path> attribute d: Expected moveto path command ('M' or 'm'), "{{ d.iconPath }}"`.

### Manager

- **Sign-in:** Lands on Dashboard as expected.
- **Dashboard:** Renders correctly.
- **Projects:** Can create a project.
- **Project detail:** Can view and create documents.
- **Invoices:** Can create an invoice and mark it paid in the UI.
- **Theme toggle:** Works.

**Manager issues found:**
1. **Cannot create tasks** — the task modal project select is empty because the Manager is not a member of any project they can see.
2. Projects list occasionally returns HTTP 403 (race with session initialization or RLS evaluation).
3. Same invoice temp-ID bug as Admin (HTTP 400 on mark-paid).
4. Same SVG icon path error.

### Member

- **Sign-in:** Lands on My Tasks as expected.
- **Projects:** Nav item visible but list is empty.
- **My Tasks:** Renders empty state.
- **Theme toggle:** Works.

**Member issues found:**
1. **Cannot create tasks** — same reason as Manager: no visible projects.
2. Projects list is empty despite the nav being visible, so the role has very limited functionality.
3. Same SVG icon path error.

### Client

- **Sign-in:** Lands on My Projects as expected.
- **My Projects:** List renders (projects linked to the client).
- **Portal nav:** Correctly shows only "My Projects" and "My Invoices"; Dashboard, Team, and internal Invoices are hidden.
- **Theme toggle:** Works.

**Client issues found:**
1. Same SVG icon path error in document lists.
2. No functional issues observed for the restricted portal scope.

---

## Console / Network Errors Captured

### Recurring console error (all roles)

```
Error: <path> attribute d: Expected moveto path command ('M' or 'm'), "{{ d.iconPath }}".
```

**Impact:** Document type icons render incorrectly.  
**Root cause:** The template interpolates `{{ d.iconPath }}` inside an SVG `d` attribute, but the runtime does not evaluate template expressions inside SVG path attributes.

### Admin CORS errors

```
Access to fetch at 'https://sdfriqnsjhbqibwfdcrj.supabase.co/functions/v1/send-invitation'
has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present.
```

Same for `update-user-role` and `create-client-user`.

**Impact:** Invitations, role edits, and client portal accounts are not actually created server-side.  
**Root cause:** Supabase Edge Functions are not configured to allow CORS from the deployed Pages.dev origin, or functions are throwing before CORS headers are returned.

### Invoice / task temp-ID errors

```
Failed to load resource: the server responded with a status of 400 ()
https://sdfriqnsjhbqibwfdcrj.supabase.co/rest/v1/invoices?id=eq.INV-1781899389459
```

**Impact:** "Mark paid" and similar status updates do not persist to the database.  
**Root cause:** The app inserts the record using Supabase (which returns a UUID), but then tries to update it using the temporary `INV-{timestamp}` string ID.

### Manager project 403

```
https://sdfriqnsjhbqibwfdcrj.supabase.co/rest/v1/projects?select=*  → 403
```

**Impact:** Intermittent empty project list for Manager.  
**Root cause:** Likely a race condition where the project select fires before the auth session is fully refreshed, or RLS denies access before the `profiles` row is loaded.

---

## Screenshots Captured

All screenshots are saved under `tests/audit/screenshots/`:

- `Admin-landing.png`, `Admin-dashboard.png`, `Admin-projects-list.png`, `Admin-project-created.png`
- `Admin-project-detail-overview.png`, `Admin-project-detail-documents.png`, `Admin-document-created.png`
- `Admin-project-detail-agreements.png`, `Admin-agreement-created.png`
- `Admin-my-tasks.png`, `Admin-task-created.png`, `Admin-task-toggled.png`
- `Admin-team.png`, `Admin-invite-sent.png`, `Admin-invite-cancelled.png`, `Admin-role-edited.png`
- `Admin-invoices.png`, `Admin-invoice-created.png`, `Admin-invoice-paid.png`
- `Admin-clients.png`, `Admin-client-created.png`, `Admin-dark-theme.png`
- `Manager-landing.png`, `Manager-dashboard.png`, `Manager-projects-list.png`, `Manager-project-created.png`
- `Manager-project-detail-overview.png`, `Manager-project-detail-documents.png`, `Manager-document-created.png`
- `Manager-project-detail-agreements.png`, `Manager-my-tasks.png`, `Manager-invoice-created.png`
- `Manager-invoice-paid.png`, `Manager-dark-theme.png`
- `Member-landing.png`, `Member-projects-list.png`, `Member-my-tasks.png`, `Member-dark-theme.png`
- `Client-landing.png`, `Client-projects-list.png`, `Client-dark-theme.png`

---

## Recommendations

1. **Fix Edge Function CORS**  
   Add the deployed Pages.dev origin to the CORS allow-list in `supabase/functions/*/index.ts` or configure `cors` headers in the Supabase dashboard.

2. **Fix temp-ID updates**  
   After inserting invoices/tasks, use the UUID returned by Supabase for subsequent updates instead of the temporary `INV-` / `TASK-` string.

3. **Auto-assign project creator / manager**  
   When a Manager creates a project, add them as a project member so they can see it and create tasks. Alternatively, update RLS so Managers always see projects they manage.

4. **Fix SVG icon path interpolation**  
   Resolve the document icon path server-side or use a mapping object instead of inline template expressions inside SVG attributes.

5. **Resolve Manager project 403 race**  
   Ensure `loadData()` waits for the auth session to be fully established before querying Supabase.

---

## Test Artifacts

- `tests/audit/audit.spec.js` — Playwright test suite
- `tests/audit/audit-results.json` — Raw findings, screenshots list, console/network errors
- `tests/audit/screenshots/` — PNG screenshots per role and screen
- `tests/audit/cleanup.js` — Cleanup script for a single audit run
- `tests/audit/cleanup-all.js` — Cleanup script for all historical audit records

## Cleanup Status

All `AUDIT-*` records (projects, clients, invitations, and child records) created during testing were deleted from the live Supabase project.
