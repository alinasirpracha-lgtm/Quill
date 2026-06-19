import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// POST /functions/v1/delete-user
// Body: { user_id: string }
// Called by Admin users to permanently delete a team member or client account.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
}

function jsonResponse(body: object, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: CORS_HEADERS })
  }

  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405, headers: CORS_HEADERS })
  }

  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return jsonResponse({ error: 'Missing Authorization header' }, 401)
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
    return jsonResponse({ error: 'Unauthorized' }, 401)
  }

  // Verify caller is Admin
  const { data: caller } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (caller?.role !== 'Admin') {
    return jsonResponse({ error: 'Forbidden: Admin role required' }, 403)
  }

  const body = await req.json()
  const { user_id } = body as { user_id: string }

  if (!user_id) {
    return jsonResponse({ error: 'user_id is required' }, 400)
  }

  if (user_id === user.id) {
    return jsonResponse({ error: 'You cannot delete your own account' }, 403)
  }

  // Deleting the auth user cascades to the profile row because of
  // profiles.id REFERENCES auth.users(id) ON DELETE CASCADE.
  const { error: deleteErr } = await supabaseAdmin.auth.admin.deleteUser(user_id)

  if (deleteErr) {
    return jsonResponse({ error: deleteErr.message }, 500)
  }

  return jsonResponse({ success: true })
})
