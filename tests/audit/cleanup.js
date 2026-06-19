const { createClient } = require('@supabase/supabase-js');

require('dotenv').config({ path: '../../.env' });

const PREFIX = process.argv[2];
if (!PREFIX) {
  console.error('Usage: node cleanup.js <AUDIT_PREFIX>');
  process.exit(1);
}

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function cleanup() {
  console.log('Cleaning up records with prefix:', PREFIX);

  // Find audit project IDs
  const { data: projects } = await sb.from('projects').select('id').ilike('name', `${PREFIX}%`);
  const projectIds = (projects || []).map(p => p.id);
  console.log('Audit projects:', projectIds.length);

  // Find audit client IDs
  const { data: clients } = await sb.from('clients').select('id').ilike('name', `${PREFIX}%`);
  const clientIds = (clients || []).map(c => c.id);
  console.log('Audit clients:', clientIds.length);

  // Delete child records by project id
  if (projectIds.length) {
    for (const table of ['agreements', 'change_requests', 'documents', 'invoices', 'tasks', 'milestones']) {
      const { error } = await sb.from(table).delete().in('project_id', projectIds);
      if (error) console.error(`Failed to delete from ${table}:`, error.message);
      else console.log(`Deleted from ${table}`);
    }
  }

  // Delete audit tasks that might not be linked to audit projects (defensive)
  const { error: taskErr } = await sb.from('tasks').delete().ilike('title', `${PREFIX}%`);
  if (taskErr) console.error('Failed to delete tasks by title:', taskErr.message);

  // Delete projects
  if (projectIds.length) {
    const { error } = await sb.from('projects').delete().in('id', projectIds);
    if (error) console.error('Failed to delete projects:', error.message);
    else console.log('Deleted audit projects');
  }

  // Delete clients
  if (clientIds.length) {
    const { error } = await sb.from('clients').delete().in('id', clientIds);
    if (error) console.error('Failed to delete clients:', error.message);
    else console.log('Deleted audit clients');
  }

  // Delete invitations
  const { error: invErr } = await sb.from('invitations').delete().ilike('email', `audit-invite-${PREFIX.replace('AUDIT-', '')}%`);
  if (invErr) console.error('Failed to delete invitations:', invErr.message);
  else console.log('Deleted audit invitations');

  // Delete profiles created for audit clients (by email)
  const { data: users } = await sb.auth.admin.listUsers();
  const auditUsers = (users?.users || []).filter(u => u.email && u.email.startsWith(`audit-client-${PREFIX.replace('AUDIT-', '')}`));
  for (const u of auditUsers) {
    const { error } = await sb.auth.admin.deleteUser(u.id);
    if (error) console.error('Failed to delete user:', u.email, error.message);
    else console.log('Deleted auth user:', u.email);
  }

  console.log('Cleanup complete.');
}

cleanup().catch(console.error);
