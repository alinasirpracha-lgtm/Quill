import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// POST /functions/v1/update-user-role
// Body: { user_id: string, role: string }
// Called by Admin users to change another user's role.

Deno.serve(async (req) => {
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 })
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Missing Authorization header' }), { status: 401 })
  }

  const supabaseUser = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    { global: { headers: { Authorization: authHeader } } },
  )

  const supabaseAdmin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SERVICE_ROLE_KEY')!,
  )

  // Verify caller is authenticated
  const { data: { user }, error: authErr } = await supabaseUser.auth.getUser()
  if (authErr || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
  }

  // Verify caller is Admin
  const { data: caller } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (caller?.role !== 'Admin') {
    return new Response(JSON.stringify({ error: 'Forbidden: Admin role required' }), { status: 403 })
  }

  const body = await req.json()
  const { user_id, role } = body as { user_id: string; role: string }

  if (!user_id || !role) {
    return new Response(JSON.stringify({ error: 'user_id and role are required' }), { status: 400 })
  }

  const validRoles = ['Admin', 'Manager', 'Member', 'Client']
  if (!validRoles.includes(role)) {
    return new Response(JSON.stringify({ error: `role must be one of: ${validRoles.join(', ')}` }), { status: 400 })
  }

  if (user_id === user.id) {
    return new Response(JSON.stringify({ error: 'You cannot change your own role' }), { status: 403 })
  }

  const { error: updateErr } = await supabaseAdmin
    .from('profiles')
    .update({ role })
    .eq('id', user_id)

  if (updateErr) {
    return new Response(JSON.stringify({ error: updateErr.message }), { status: 500 })
  }

  return new Response(
    JSON.stringify({ success: true }),
    { headers: { 'Content-Type': 'application/json' } },
  )
})
