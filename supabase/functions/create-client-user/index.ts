import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// POST /functions/v1/create-client-user
// Body: { email: string, password: string, full_name: string, client_id?: string }
// Called by Admin/Manager users to create a client auth account with a set password.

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

  // Verify caller is Admin or Manager
  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (!profile || !['Admin', 'Manager'].includes(profile.role)) {
    return jsonResponse({ error: 'Forbidden: Admin or Manager role required' }, 403)
  }

  const body = await req.json()
  const { email, password, full_name, client_id } = body as {
    email: string
    password: string
    full_name: string
    client_id?: string
  }

  if (!email || !password || !full_name) {
    return jsonResponse(
      { error: 'email, password, and full_name are required' },
      400,
    )
  }

  if (password.length < 6) {
    return jsonResponse(
      { error: 'Password must be at least 6 characters' },
      400,
    )
  }

  // Create the user with admin API (auto-confirmed, email confirmed)
  const { data: newUser, error: createErr } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      full_name,
      role: 'Client',
    },
  })

  if (createErr || !newUser?.user) {
    return jsonResponse(
      { error: createErr?.message || 'Failed to create user' },
      500,
    )
  }

  // Update profile to ensure role is Client and name is set
  const { error: profileErr } = await supabaseAdmin
    .from('profiles')
    .update({
      full_name,
      role: 'Client',
      initials: full_name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .slice(0, 2)
        .toUpperCase(),
    })
    .eq('id', newUser.user.id)

  if (profileErr) {
    console.error('Profile update error:', profileErr)
  }

  // If client_id is provided, link the auth user to the clients record
  if (client_id) {
    const { error: linkErr } = await supabaseAdmin
      .from('clients')
      .update({ user_id: newUser.user.id })
      .eq('id', client_id)

    if (linkErr) {
      console.error('Client link error:', linkErr)
    }
  }

  return jsonResponse({ success: true, user_id: newUser.user.id })
})
