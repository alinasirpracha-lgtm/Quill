const { createClient } = require('@supabase/supabase-js');
require('dotenv').config({ path: '../../.env' });

const sb = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

async function cleanup() {
  console.log('Cleaning up ALL audit records');

  const { data: projects } = await sb.from('projects').select('id').ilike('name', 'AUDIT-%');
  const projectIds = (projects || []).map(p => p.id);
  console.log('Audit projects:', projectIds.length);

  const { data: clients } = await sb.from('clients').select('id').ilike('name', 'AUDIT-%');
  const clientIds = (clients || []).map(c => c.id);
  console.log('Audit clients:', clientIds.length);

  if (projectIds.length) {
    for (const table of ['agreements', 'change_requests', 'documents', 'invoices', 'tasks', 'milestones']) {
      const { error } = await sb.from(table).delete().in('project_id', projectIds);
      if (error) console.error(`Failed to delete from ${table}:`, error.message);
      else console.log(`Deleted from ${table}`);
    }
    const { error } = await sb.from('projects').delete().in('id', projectIds);
    if (error) console.error('Failed to delete projects:', error.message);
    else console.log('Deleted audit projects');
  }

  if (clientIds.length) {
    const { error } = await sb.from('clients').delete().in('id', clientIds);
    if (error) console.error('Failed to delete clients:', error.message);
    else console.log('Deleted audit clients');
  }

  const { error: invErr } = await sb.from('invitations').delete().ilike('email', 'audit-%');
  if (invErr) console.error('Failed to delete invitations:', invErr.message);
  else console.log('Deleted audit invitations');

  const { data: users } = await sb.auth.admin.listUsers();
  const auditUsers = (users?.users || []).filter(u => u.email && u.email.startsWith('audit-client-'));
  for (const u of auditUsers) {
    const { error } = await sb.auth.admin.deleteUser(u.id);
    if (error) console.error('Failed to delete user:', u.email, error.message);
    else console.log('Deleted auth user:', u.email);
  }

  console.log('Cleanup complete.');
}

cleanup().catch(console.error);
