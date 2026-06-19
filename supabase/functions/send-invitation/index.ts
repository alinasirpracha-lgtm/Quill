import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// POST /functions/v1/send-invitation
// Body: { email: string, role: string }
// Called by Admin users to invite new team members.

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

  // Verify caller is Admin
  const { data: { user }, error: authErr } = await supabaseUser.auth.getUser()
  if (authErr || !user) {
    return jsonResponse({ error: 'Unauthorized' }, 401)
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'Admin') {
    return jsonResponse({ error: 'Forbidden: Admin role required' }, 403)
  }

  const body = await req.json()
  const { email, role } = body as { email: string; role: string }

  if (!email || !role) {
    return jsonResponse({ error: 'email and role are required' }, 400)
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return jsonResponse({ error: 'invalid email address' }, 400)
  }

  const validRoles = ['Admin', 'Manager', 'Member', 'Client']
  if (!validRoles.includes(role)) {
    return jsonResponse({ error: `role must be one of: ${validRoles.join(', ')}` }, 400)
  }

  // Insert invitation record
  const { data: invite, error: inviteErr } = await supabaseAdmin
    .from('invitations')
    .insert({ email, role, invited_by: user.id })
    .select()
    .single()

  if (inviteErr) {
    return jsonResponse({ error: inviteErr.message }, 500)
  }

  // Send magic link via Supabase Auth admin API (user signs up with this link)
  const siteUrl = Deno.env.get('SITE_URL') ?? 'http://localhost:3000'
  const redirectTo = `${siteUrl}/auth/accept-invite?token=${invite.token}`

  const { error: emailErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { role, invitation_token: invite.token },
  })

  if (emailErr) {
    // Roll back invitation row so it can be retried
    await supabaseAdmin.from('invitations').delete().eq('id', invite.id)
    return jsonResponse({ error: emailErr.message }, 500)
  }

  return jsonResponse({ success: true, invitation_id: invite.id })
})
