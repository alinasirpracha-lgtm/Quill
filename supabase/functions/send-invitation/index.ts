import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// POST /functions/v1/send-invitation
// Body: { email: string, role: string }
// Called by Admin users to invite new team members.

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

  // Verify caller is Admin
  const { data: { user }, error: authErr } = await supabaseUser.auth.getUser()
  if (authErr || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 })
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (profile?.role !== 'Admin') {
    return new Response(JSON.stringify({ error: 'Forbidden: Admin role required' }), { status: 403 })
  }

  const body = await req.json()
  const { email, role } = body as { email: string; role: string }

  if (!email || !role) {
    return new Response(JSON.stringify({ error: 'email and role are required' }), { status: 400 })
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  if (!emailRegex.test(email)) {
    return new Response(JSON.stringify({ error: 'invalid email address' }), { status: 400 })
  }

  const validRoles = ['Admin', 'Manager', 'Member', 'Client']
  if (!validRoles.includes(role)) {
    return new Response(JSON.stringify({ error: `role must be one of: ${validRoles.join(', ')}` }), { status: 400 })
  }

  // Insert invitation record
  const { data: invite, error: inviteErr } = await supabaseAdmin
    .from('invitations')
    .insert({ email, role, invited_by: user.id })
    .select()
    .single()

  if (inviteErr) {
    return new Response(JSON.stringify({ error: inviteErr.message }), { status: 500 })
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
    return new Response(JSON.stringify({ error: emailErr.message }), { status: 500 })
  }

  return new Response(
    JSON.stringify({ success: true, invitation_id: invite.id }),
    { headers: { 'Content-Type': 'application/json' } },
  )
})
