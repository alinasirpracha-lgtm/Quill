import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// POST /functions/v1/delete-user
// Body: { user_id: string }
// Called by Admin users to permanently delete a team member or client account.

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
  const { user_id } = body as { user_id: string }

  if (!user_id) {
    return new Response(JSON.stringify({ error: 'user_id is required' }), { status: 400 })
  }

  if (user_id === user.id) {
    return new Response(JSON.stringify({ error: 'You cannot delete your own account' }), { status: 403 })
  }

  // Deleting the auth user cascades to the profile row because of
  // profiles.id REFERENCES auth.users(id) ON DELETE CASCADE.
  const { error: deleteErr } = await supabaseAdmin.auth.admin.deleteUser(user_id)

  if (deleteErr) {
    return new Response(JSON.stringify({ error: deleteErr.message }), { status: 500 })
  }

  return new Response(
    JSON.stringify({ success: true }),
    { headers: { 'Content-Type': 'application/json' } },
  )
})
