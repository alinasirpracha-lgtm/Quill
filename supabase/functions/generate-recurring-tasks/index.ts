import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Runs on a daily cron (configured in supabase/config.toml)
// Generates recurring task instances for the next 7 days.

const LOOKAHEAD_DAYS = 7

Deno.serve(async (_req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  )

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const lookahead = new Date(today)
  lookahead.setDate(today.getDate() + LOOKAHEAD_DAYS)

  // Fetch all recurring task templates (parent_task_id IS NULL, recurrence != 'None')
  const { data: templates, error } = await supabase
    .from('tasks')
    .select('*')
    .is('parent_task_id', null)
    .neq('recurrence', 'None')

  if (error) {
    return new Response(JSON.stringify({ error: error.message }), { status: 500 })
  }

  const created: string[] = []

  for (const template of templates ?? []) {
    const endDate = template.recurrence_end_date
      ? new Date(template.recurrence_end_date)
      : lookahead

    const instances = generateDates(
      template.recurrence,
      today,
      new Date(Math.min(lookahead.getTime(), endDate.getTime())),
      template.skip_weekends,
    )

    for (const instanceDate of instances) {
      const dateStr = instanceDate.toISOString().split('T')[0]

      // Check if instance already exists for this date
      const { data: existing } = await supabase
        .from('tasks')
        .select('id')
        .eq('parent_task_id', template.id)
        .eq('due_date', dateStr)
        .maybeSingle()

      if (existing) continue

      const { error: insertErr } = await supabase.from('tasks').insert({
        project_id: template.project_id,
        title: template.title,
        assignee_id: template.assignee_id,
        status: 'Todo',
        priority: template.priority,
        due_date: dateStr,
        due_rank: dateStr,
        recurrence: 'None',
        parent_task_id: template.id,
        notes: template.notes,
      })

      if (!insertErr) created.push(`${template.title} @ ${dateStr}`)
    }
  }

  return new Response(
    JSON.stringify({ generated: created.length, tasks: created }),
    { headers: { 'Content-Type': 'application/json' } },
  )
})

function generateDates(
  recurrence: string,
  from: Date,
  to: Date,
  skipWeekends: boolean,
): Date[] {
  const dates: Date[] = []
  const cursor = new Date(from)

  while (cursor <= to) {
    const day = cursor.getDay()
    const isWeekend = day === 0 || day === 6

    if (!skipWeekends || !isWeekend) {
      dates.push(new Date(cursor))
    }

    if (recurrence === 'Daily') {
      cursor.setDate(cursor.getDate() + 1)
    } else if (recurrence === 'Weekly') {
      cursor.setDate(cursor.getDate() + 7)
    } else if (recurrence === 'Monthly') {
      cursor.setMonth(cursor.getMonth() + 1)
    } else {
      break
    }
  }

  return dates
}
