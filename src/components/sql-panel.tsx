'use client'

import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileJson,
  FileText,
  History,
  Loader2,
  Play,
  Plus,
  Sparkles,
  Terminal,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { MigrationRunner } from '@/components/migration-runner'
import { QueryAnalyzer } from '@/components/query-analyzer'
import { QueryChart } from '@/components/query-chart'
import { SqlSchemaBrowser } from '@/components/sql-schema-browser'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { track } from '@/lib/analytics'
import { apiFetch } from '@/lib/api-auth'
import { DEMO_CONNECTION_ID } from '@/lib/demo-data'
import { firstLine, withAiInstallHint } from '@/lib/sql-error-messages'
import type { SQLQueryResult } from '@/lib/supabase-types'
import { cn } from '@/lib/utils'
import { useSupabaseStore } from '@/store/supabase-store'

// ─── Demo SQL Results ───

const DEMO_SQL_RESULTS: Record<string, Array<Record<string, unknown>>> = {
  'information_schema.tables': [
    { table_name: 'users', table_type: 'BASE TABLE' },
    { table_name: 'posts', table_type: 'BASE TABLE' },
    { table_name: 'comments', table_type: 'BASE TABLE' },
    { table_name: 'likes', table_type: 'BASE TABLE' },
    { table_name: 'categories', table_type: 'BASE TABLE' },
    { table_name: 'post_categories', table_type: 'BASE TABLE' },
    { table_name: 'audit_logs', table_type: 'BASE TABLE' },
    { table_name: 'notifications', table_type: 'BASE TABLE' },
  ],
  pg_policies: [
    {
      schemaname: 'public',
      tablename: 'users',
      policyname: 'Users can view own profile',
      permissive: 'PERMISSIVE',
      roles: '{authenticated}',
      cmd: 'SELECT',
      qual: '(auth.uid() = id)',
      with_check: null,
    },
    {
      schemaname: 'public',
      tablename: 'users',
      policyname: 'Users can update own profile',
      permissive: 'PERMISSIVE',
      roles: '{authenticated}',
      cmd: 'UPDATE',
      qual: '(auth.uid() = id)',
      with_check: '(auth.uid() = id)',
    },
    {
      schemaname: 'public',
      tablename: 'posts',
      policyname: 'Anyone can view posts',
      permissive: 'PERMISSIVE',
      roles: '{authenticated,anon}',
      cmd: 'SELECT',
      qual: 'true',
      with_check: null,
    },
    {
      schemaname: 'public',
      tablename: 'comments',
      policyname: 'Authenticated users can view comments',
      permissive: 'PERMISSIVE',
      roles: '{authenticated}',
      cmd: 'SELECT',
      qual: 'true',
      with_check: null,
    },
    {
      schemaname: 'public',
      tablename: 'likes',
      policyname: 'Authenticated users can view likes',
      permissive: 'PERMISSIVE',
      roles: '{authenticated}',
      cmd: 'SELECT',
      qual: 'true',
      with_check: null,
    },
  ],
  pg_stat_user_tables: [
    { schemaname: 'public', relname: 'users', n_live_tup: 1247 },
    { schemaname: 'public', relname: 'posts', n_live_tup: 8432 },
    { schemaname: 'public', relname: 'comments', n_live_tup: 23456 },
    { schemaname: 'public', relname: 'likes', n_live_tup: 45678 },
    { schemaname: 'public', relname: 'categories', n_live_tup: 15 },
    { schemaname: 'public', relname: 'post_categories', n_live_tup: 3456 },
    { schemaname: 'public', relname: 'audit_logs', n_live_tup: 89234 },
    { schemaname: 'public', relname: 'notifications', n_live_tup: 5678 },
  ],
  table_sizes: [
    {
      table_name: 'audit_logs',
      total_size: '8192 kB',
      table_size: '7168 kB',
      index_size: '1024 kB',
    },
    { table_name: 'likes', total_size: '4096 kB', table_size: '3584 kB', index_size: '512 kB' },
    { table_name: 'comments', total_size: '2048 kB', table_size: '1792 kB', index_size: '256 kB' },
    { table_name: 'posts', total_size: '1024 kB', table_size: '896 kB', index_size: '128 kB' },
    {
      table_name: 'notifications',
      total_size: '512 kB',
      table_size: '448 kB',
      index_size: '64 kB',
    },
    { table_name: 'users', total_size: '256 kB', table_size: '224 kB', index_size: '32 kB' },
    {
      table_name: 'post_categories',
      total_size: '128 kB',
      table_size: '112 kB',
      index_size: '16 kB',
    },
    { table_name: 'categories', total_size: '32 kB', table_size: '24 kB', index_size: '8 kB' },
  ],
  index_usage: [
    {
      schemaname: 'public',
      table_name: 'users',
      index_name: 'users_pkey',
      index_scans: 45231,
      tuples_read: 45231,
      tuples_fetched: 45231,
    },
    {
      schemaname: 'public',
      table_name: 'posts',
      index_name: 'posts_pkey',
      index_scans: 23890,
      tuples_read: 23890,
      tuples_fetched: 23890,
    },
    {
      schemaname: 'public',
      table_name: 'posts',
      index_name: 'posts_user_id_idx',
      index_scans: 18432,
      tuples_read: 82340,
      tuples_fetched: 18432,
    },
    {
      schemaname: 'public',
      table_name: 'comments',
      index_name: 'comments_pkey',
      index_scans: 12045,
      tuples_read: 12045,
      tuples_fetched: 12045,
    },
    {
      schemaname: 'public',
      table_name: 'comments',
      index_name: 'comments_post_id_idx',
      index_scans: 9823,
      tuples_read: 45123,
      tuples_fetched: 9823,
    },
    {
      schemaname: 'public',
      table_name: 'likes',
      index_name: 'likes_pkey',
      index_scans: 8901,
      tuples_read: 8901,
      tuples_fetched: 8901,
    },
    {
      schemaname: 'public',
      table_name: 'notifications',
      index_name: 'notifications_user_id_idx',
      index_scans: 3456,
      tuples_read: 15234,
      tuples_fetched: 3456,
    },
    {
      schemaname: 'public',
      table_name: 'audit_logs',
      index_name: 'audit_logs_pkey',
      index_scans: 1234,
      tuples_read: 1234,
      tuples_fetched: 1234,
    },
  ],
  foreign_keys: [
    {
      table_name: 'posts',
      column_name: 'user_id',
      foreign_table_name: 'users',
      foreign_column_name: 'id',
    },
    {
      table_name: 'comments',
      column_name: 'post_id',
      foreign_table_name: 'posts',
      foreign_column_name: 'id',
    },
    {
      table_name: 'comments',
      column_name: 'user_id',
      foreign_table_name: 'users',
      foreign_column_name: 'id',
    },
    {
      table_name: 'likes',
      column_name: 'post_id',
      foreign_table_name: 'posts',
      foreign_column_name: 'id',
    },
    {
      table_name: 'likes',
      column_name: 'user_id',
      foreign_table_name: 'users',
      foreign_column_name: 'id',
    },
    {
      table_name: 'post_categories',
      column_name: 'post_id',
      foreign_table_name: 'posts',
      foreign_column_name: 'id',
    },
    {
      table_name: 'post_categories',
      column_name: 'category_id',
      foreign_table_name: 'categories',
      foreign_column_name: 'id',
    },
    {
      table_name: 'audit_logs',
      column_name: 'user_id',
      foreign_table_name: 'users',
      foreign_column_name: 'id',
    },
    {
      table_name: 'notifications',
      column_name: 'user_id',
      foreign_table_name: 'users',
      foreign_column_name: 'id',
    },
  ],
  active_connections: [
    {
      pid: 12345,
      usename: 'supabase_admin',
      application_name: 'psql',
      client_addr: '10.0.0.1',
      state: 'active',
      query: 'SELECT * FROM users WHERE id = $1',
      query_start: new Date(Date.now() - 120000).toISOString(),
    },
    {
      pid: 12346,
      usename: 'authenticated',
      application_name: 'PostgREST',
      client_addr: '10.0.0.2',
      state: 'active',
      query: 'SELECT posts.* FROM posts ORDER BY created_at DESC LIMIT 10',
      query_start: new Date(Date.now() - 45000).toISOString(),
    },
  ],
}

function getDemoSQLResult(query: string): SQLQueryResult {
  const q = query.toLowerCase()
  if (q.includes('pg_policies') || (q.includes('rls') && q.includes('policy'))) {
    return { success: true, data: DEMO_SQL_RESULTS['pg_policies'] }
  }
  if (
    q.includes('pg_statio_user_tables') ||
    (q.includes('total_size') && q.includes('table_size'))
  ) {
    return { success: true, data: DEMO_SQL_RESULTS['table_sizes'] }
  }
  if (q.includes('pg_stat_user_indexes') || q.includes('index_scans') || q.includes('idx_scan')) {
    return { success: true, data: DEMO_SQL_RESULTS['index_usage'] }
  }
  if (q.includes('pg_stat_activity') || q.includes('active connections')) {
    return { success: true, data: DEMO_SQL_RESULTS['active_connections'] }
  }
  if (q.includes('pg_stat_user_tables') || q.includes('n_live_tup')) {
    return { success: true, data: DEMO_SQL_RESULTS['pg_stat_user_tables'] }
  }
  if (
    q.includes('information_schema.table_constraints') ||
    q.includes('foreign_table_name') ||
    (q.includes('constraint_type') && q.includes('foreign key'))
  ) {
    return { success: true, data: DEMO_SQL_RESULTS['foreign_keys'] }
  }
  if (
    q.includes('information_schema.tables') ||
    (q.includes('table_name') && q.includes('table_type'))
  ) {
    return { success: true, data: DEMO_SQL_RESULTS['information_schema.tables'] }
  }
  return {
    success: true,
    data: [
      { id: 1, name: 'Demo Result 1', value: 42, created_at: new Date().toISOString() },
      { id: 2, name: 'Demo Result 2', value: 87, created_at: new Date().toISOString() },
      { id: 3, name: 'Demo Result 3', value: 156, created_at: new Date().toISOString() },
    ],
  }
}

const QUICK_TEMPLATES: Record<string, string> = {
  'List all tables': `SELECT table_name, table_type \nFROM information_schema.tables \nWHERE table_schema = 'public' \nORDER BY table_name;`,
  'Check RLS policies': `SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check \nFROM pg_policies \nWHERE schemaname = 'public';`,
  'List foreign keys': `SELECT \n  tc.table_name, \n  kcu.column_name, \n  ccu.table_name AS foreign_table_name, \n  ccu.column_name AS foreign_column_name \nFROM information_schema.table_constraints AS tc \nJOIN information_schema.key_column_usage AS kcu \n  ON tc.constraint_name = kcu.constraint_name \nJOIN information_schema.constraint_column_usage AS ccu \n  ON ccu.constraint_name = tc.constraint_name \nWHERE tc.constraint_type = 'FOREIGN KEY' \n  AND tc.table_schema = 'public';`,
  'Table row count': `SELECT \n  schemaname,\n  relname AS table_name,\n  n_live_tup AS row_count\nFROM pg_stat_user_tables\nORDER BY n_live_tup DESC;`,
  'Index usage': `SELECT\n  schemaname,\n  relname AS table_name,\n  indexrelname AS index_name,\n  idx_scan AS index_scans,\n  idx_tup_read AS tuples_read,\n  idx_tup_fetch AS tuples_fetched\nFROM pg_stat_user_indexes\nORDER BY idx_scan DESC;`,
  'Table sizes': `SELECT\n  relname AS table_name,\n  pg_size_pretty(pg_total_relation_size(relid)) AS total_size,\n  pg_size_pretty(pg_relation_size(relid)) AS table_size,\n  pg_size_pretty(pg_total_relation_size(relid) - pg_relation_size(relid)) AS index_size\nFROM pg_statio_user_tables\nORDER BY pg_total_relation_size(relid) DESC;`,
  'Active connections': `SELECT\n  pid,\n  usename,\n  application_name,\n  client_addr,\n  state,\n  query,\n  query_start\nFROM pg_stat_activity\nWHERE state != 'idle'\nORDER BY query_start DESC;`,
}

// ─── AI Demo Buttons ───

interface QueryTab {
  id: string
  name: string
  sql: string
}

type AiProvider = 'openai' | 'supabase'
type AiDemoButton = { label: string; description: string; sql: string }

/**
 * `provider => 'supabase'` routes the AI functions at AI_INFERENCE_API_HOST, which
 * only exists when the project itself runs locally under `supabase functions serve`.
 * On a hosted project the call reaches the database and fails there, so the option is
 * gated on the *project* URL — where the AI runs — not on where this app is served.
 */
export function supportsLocalInference(supabaseUrl: string | undefined | null): boolean {
  if (!supabaseUrl) return false
  try {
    const { hostname } = new URL(supabaseUrl)
    return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]'
  } catch {
    return false
  }
}

function getAiDemoButtons(provider: AiProvider): AiDemoButton[] {
  // provider arg is only emitted when non-default (openai is the SQL default)
  const p = provider === 'supabase' ? `, provider => 'supabase'` : ''

  return [
    {
      label: 'AI: Tagline',
      description: 'Generate a tagline with ai_complete()',
      sql: `select public.ai_complete(
  'Write a one-sentence tagline for a release with these changes: ' ||
  'CSV export on every table view, saved filters shared across a team, ' ||
  'and dashboard load time cut from 4 seconds to under 1.'${p}
) as tagline;`,
    },
    {
      label: 'AI: Summarize text',
      description: 'Summarize a paragraph with ai_complete()',
      sql: `select public.ai_complete(
  'Since the update on Tuesday our nightly invoice export has failed three times. ' ||
  'The job starts at 2am, runs for about ten minutes, then stops with a timeout and ' ||
  'leaves a half-written CSV in the bucket. Re-running it by hand in the morning works, ' ||
  'so the data is fine, but finance starts at 7am and has had no file waiting twice ' ||
  'this week. We have around 40,000 invoices a month and nothing on our side changed. ' ||
  'Can someone check whether the export timeout was lowered in the last release?',
  system_text => 'Summarize the following in one sentence.'${p}
) as summary;`,
    },
    {
      label: 'AI: Summarize rows',
      description: 'Summarize rows with ai_complete(), one model call per row',
      sql: `with tickets (id, content) as (
  values
    (1, 'I was charged twice for the March invoice. The second charge appeared two days after the first and my bank shows both as settled. Please refund one of them.'),
    (2, 'The password reset email never arrives. I have tried three times this morning, checked spam, and asked a colleague on the same domain who has the same problem.'),
    (3, 'The dashboard takes around 20 seconds to load since last week. It used to be instant. It is worst on the orders page with the date filter set to the last 90 days.'),
    (4, 'We are moving from the Team plan to Enterprise next month. Can we keep our current workspace and its history, or do we need to export and import everything?'),
    (5, 'The mobile app logs me out every time I switch to another app and come back. This started after the latest update on Android 15.')
)
select
  id,
  public.ai_complete(
    content,
    system_text => 'Summarize this support ticket in one short sentence.'${p}
  ) as summary
from tickets
order by id;`,
    },
    {
      label: 'AI: Classify',
      description: 'Classify each row into a category with ai_classify()',
      sql: `with feedback (id, body) as (
  values
    (1, 'The new CSV export saved our finance team hours this month.'),
    (2, 'Search keeps timing out on large workspaces. Really frustrating.'),
    (3, 'Setup took about ten minutes. It does what the docs say.')
)
select
  id,
  body,
  public.ai_classify(
    body,
    categories => array['praise', 'complaint', 'neutral']${p}
  ) as category
from feedback
order by id;`,
    },
    {
      label: 'AI: Sentiment',
      description: 'Get a sentiment label with ai_sentiment()',
      sql: `select public.ai_sentiment(
  'Support answered within the hour and the fix was live the same afternoon. ' ||
  'We had been stuck on this import error for a week before we wrote in.'${p}
) as sentiment;`,
    },
    {
      label: 'AI: Extract',
      description: 'Pull structured fields out of text as JSON with ai_extract()',
      sql: `select public.ai_extract(
  'Hi, this is Priya Nair (priya@example.com) from Northwind in Melbourne, +61 400 000 000. ' ||
  'I''m the operations lead and I need to add 12 seats to our plan.',
  schema_hint => 'name, email, location, phone, company, role'${p}
) as extracted;`,
    },
    {
      label: 'AI: Embed',
      description: 'Generate an embedding vector with ai_embed() (returns real[])',
      sql: `select array_length(
  public.ai_embed(
    'Password reset email never arrives'${p}
  ),
  1
) as dimensions;`,
    },
    {
      label: 'AI: Translate',
      description: 'Translate text with ai_translate()',
      sql: `select public.ai_translate(
  'Thanks for getting in touch. We have refunded the duplicate charge, ' ||
  'and it should appear on your statement within five business days.',
  target_language => 'French'${p}
) as translation;`,
    },
    {
      label: 'AI: Redact',
      description: 'Strip PII from text with ai_redact()',
      sql: `select public.ai_redact(
  'Logged in as priya@example.com from +61 400 000 000. SSN 123-45-6789 verified identity.',
  entity_types => array['email', 'phone', 'ssn']${p}
) as redacted;`,
    },
    {
      label: 'AI: Summarize agg',
      description: 'GROUP BY → one ai_summarize_agg() call per group',
      sql: `with tickets (topic, content) as (
  values
    ('billing',     'Charged twice for the March invoice.'),
    ('billing',     'The invoice PDF shows the wrong company address.'),
    ('billing',     'Annual plan renewed at the old price, not the quoted one.'),
    ('performance', 'Dashboard takes 20 seconds to load since last week.'),
    ('performance', 'Search times out on workspaces with over 10,000 records.'),
    ('performance', 'Nightly export stops with a timeout after ten minutes.')
)
select
  topic,
  public.ai_summarize_agg(content) as collective_summary
from tickets
group by topic
order by topic;`,
    },
    {
      label: 'AI: Extract agg',
      description: 'GROUP BY → extract entities across each group with ai_extract_agg()',
      sql: `with threads (channel, message) as (
  values
    ('sales',   'Hi, I''m Dana (dana@acme.co) from Acme, +1 555 0100. Quote for 50 seats.'),
    ('sales',   'Marco at Globex here — marco@globex.io. We need enterprise pricing.'),
    ('support', 'Logged in as pat@example.com, phone +1 555 0142. Cannot reset password.'),
    ('support', 'User kim@other.io reporting 500s since the deploy.')
)
select
  channel,
  public.ai_extract_agg(message) as entities
from threads
group by channel
order by channel;`,
    },
  ]
}

// Mock results returned in Demo Mode so the button works without a real connection
const AI_DEMO_MOCK: Record<string, Array<Record<string, unknown>>> = {
  'AI: Tagline': [
    {
      tagline:
        'Export any table to CSV, share saved filters with your team, and load dashboards in under a second.',
    },
  ],
  'AI: Summarize text': [
    {
      summary:
        "Since Tuesday's update the 2am invoice export has timed out three times after about ten minutes, leaving a partial CSV, and the customer asks whether the export timeout was lowered in the last release.",
    },
  ],
  'AI: Summarize rows': [
    {
      id: 1,
      summary: 'Customer was charged twice for the March invoice and wants one charge refunded.',
    },
    {
      id: 2,
      summary: "Password reset emails are not arriving for anyone on the customer's domain.",
    },
    {
      id: 3,
      summary:
        'The dashboard has taken about 20 seconds to load since last week, worst on the orders page with a 90-day filter.',
    },
    {
      id: 4,
      summary:
        'Customer asks whether their workspace and history carry over when moving from Team to Enterprise.',
    },
    {
      id: 5,
      summary:
        'The Android 15 app logs the user out whenever they switch apps, since the latest update.',
    },
  ],
  'AI: Classify': [
    {
      id: 1,
      body: 'The new CSV export saved our finance team hours this month.',
      category: 'praise',
    },
    {
      id: 2,
      body: 'Search keeps timing out on large workspaces. Really frustrating.',
      category: 'complaint',
    },
    {
      id: 3,
      body: 'Setup took about ten minutes. It does what the docs say.',
      category: 'neutral',
    },
  ],
  'AI: Sentiment': [{ sentiment: 'positive' }],
  'AI: Extract': [
    {
      extracted: {
        name: 'Priya Nair',
        email: 'priya@example.com',
        location: 'Melbourne',
        phone: '+61 400 000 000',
        company: 'Northwind',
        role: 'Operations lead',
      },
    },
  ],
  'AI: Embed': [{ dimensions: 1536 }],
  'AI: Translate': [
    {
      translation:
        'Merci de nous avoir contactés. Nous avons remboursé le prélèvement en double, et il devrait apparaître sur votre relevé sous cinq jours ouvrés.',
    },
  ],
  'AI: Redact': [
    {
      redacted: 'Logged in as [REDACTED] from [REDACTED]. [REDACTED] verified identity.',
    },
  ],
  'AI: Summarize agg': [
    {
      topic: 'billing',
      collective_summary:
        'Customers report billing errors: a duplicate charge, a wrong address on the invoice PDF, and a renewal at the old price.',
    },
    {
      topic: 'performance',
      collective_summary:
        'Customers report slowness and timeouts across the dashboard, search on large workspaces, and the nightly export.',
    },
  ],
  'AI: Extract agg': [
    {
      channel: 'sales',
      entities: {
        contacts: [
          {
            name: 'Dana',
            email: 'dana@acme.co',
            phone: '+1 555 0100',
            company: 'Acme',
            note: 'quote for 50 seats',
          },
          {
            name: 'Marco',
            email: 'marco@globex.io',
            company: 'Globex',
            note: 'enterprise pricing',
          },
        ],
      },
    },
    {
      channel: 'support',
      entities: {
        contacts: [
          { email: 'pat@example.com', phone: '+1 555 0142', note: 'cannot reset password' },
          { email: 'kim@other.io', note: '500s since the deploy' },
        ],
      },
    },
  ],
}

// ─── Export Helpers ───

function exportToCSV(rows: Array<Record<string, unknown>>, filename: string) {
  if (rows.length === 0) return

  const columnKeys = Object.keys(rows[0])
  const csvHeader = columnKeys.map(escapeCSVValue).join(',')
  const csvRows = rows.map((row) =>
    columnKeys.map((key) => escapeCSVValue(String(row[key] ?? ''))).join(',')
  )
  const csvContent = [csvHeader, ...csvRows].join('\n')

  downloadFile(csvContent, `${filename}.csv`, 'text/csv;charset=utf-8;')
}

function escapeCSVValue(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function exportToJSON(rows: Array<Record<string, unknown>>, filename: string) {
  const jsonContent = JSON.stringify(rows, null, 2)
  downloadFile(jsonContent, `${filename}.json`, 'application/json;charset=utf-8;')
}

// ─── Editor: syntax highlighting & formatting ───

const SQL_KEYWORDS = new Set(
  `select from where group by order having limit offset join inner left right full outer cross on
   as and or not in is null true false case when then else end union all except intersect distinct
   insert into values update set delete create table view index unique primary key foreign references
   alter add drop column constraint default cascade returning with recursive using exists between
   like ilike asc desc grant revoke begin commit rollback policy enable row level security to`
    .split(/\s+/)
    .filter(Boolean)
)

// Clauses that start a new line when Format runs; longest first so "GROUP BY"
// wins over a bare "BY".
const FORMAT_CLAUSES = [
  'LEFT JOIN',
  'RIGHT JOIN',
  'INNER JOIN',
  'FULL JOIN',
  'CROSS JOIN',
  'GROUP BY',
  'ORDER BY',
  'UNION ALL',
  'SELECT',
  'FROM',
  'WHERE',
  'HAVING',
  'LIMIT',
  'OFFSET',
  'JOIN',
  'UNION',
  'RETURNING',
]

const TOKEN_RE = /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/g

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/**
 * SQL → HTML for the highlight layer behind the editor textarea.
 * Input is escaped first, so the only markup emitted is our own spans.
 */
export function highlightSql(sql: string, tableNames: Set<string>): string {
  return escapeHtml(sql).replace(
    TOKEN_RE,
    (match, comment, str, num, word, offset: number, whole: string) => {
      if (comment) return `<span class="cm">${match}</span>`
      if (str) return `<span class="str">${match}</span>`
      if (num) return `<span class="num">${match}</span>`
      if (!word) return match
      if (SQL_KEYWORDS.has(word.toLowerCase())) return `<span class="kw">${match}</span>`
      // A name followed by "(" is a call; otherwise a known table gets the table colour.
      if (/^\s*\(/.test(whole.slice(offset + word.length))) {
        return `<span class="fn">${match}</span>`
      }
      if (tableNames.has(word.toLowerCase())) return `<span class="tbl">${match}</span>`
      return match
    }
  )
}

function formatChunk(chunk: string): string {
  let out = chunk.replace(/\s+/g, ' ')
  out = out.replace(/\b([A-Za-z_]\w*)\b/g, (word) =>
    SQL_KEYWORDS.has(word.toLowerCase()) ? word.toUpperCase() : word
  )
  for (const clause of FORMAT_CLAUSES) {
    out = out.replace(new RegExp(`\\s*\\b${clause}\\b`, 'g'), `\n${clause}`)
  }
  // Continuation keywords hang under the clause they belong to.
  out = out.replace(/\s+\b(AND|OR|ON)\b/g, '\n  $1')
  return out
}

/**
 * Light reformat: uppercase keywords, one clause per line. String literals are
 * split out first so their contents are never rewritten.
 */
export function formatSql(sql: string): string {
  const parts = sql.split(/('(?:[^']|'')*')/)
  return parts
    .map((part, i) => (i % 2 === 1 ? part : formatChunk(part)))
    .join('')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function SQLPanel() {
  const {
    activeConnectionId,
    connections,
    tables,
    addSqlResult,
    sqlEditorContent,
    setSqlEditorContent,
    sqlHistory,
    addSqlToHistory,
    clearSqlHistory,
    addActivityLog,
  } = useSupabaseStore()
  const activeConnection = connections.find((c) => c.id === activeConnectionId) || null

  // Open .sql buffers. Component state, like the single buffer it replaces —
  // the panel unmounts on nav change either way.
  const [tabs, setTabs] = useState<QueryTab[]>([{ id: 'tab-1', name: 'query.sql', sql: '' }])
  const [activeTabId, setActiveTabId] = useState('tab-1')
  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0]
  const query = activeTab.sql

  const setQuery = useCallback(
    (sql: string) => {
      setTabs((prev) => prev.map((t) => (t.id === activeTabId ? { ...t, sql } : t)))
    },
    [activeTabId]
  )

  const addTab = useCallback(() => {
    const id = `tab-${Date.now()}`
    setTabs((prev) => [...prev, { id, name: `untitled-${prev.length + 1}.sql`, sql: '' }])
    setActiveTabId(id)
  }, [])

  const closeTab = useCallback(
    (id: string) => {
      setTabs((prev) => {
        if (prev.length === 1) return prev
        const next = prev.filter((t) => t.id !== id)
        if (id === activeTabId) setActiveTabId(next[next.length - 1].id)
        return next
      })
    },
    [activeTabId]
  )

  // Sync from store (e.g., when Policy Generator pushes SQL)
  useEffect(() => {
    if (sqlEditorContent) {
      setQuery(sqlEditorContent)
      setSqlEditorContent('') // Clear after consuming
    }
  }, [sqlEditorContent, setSqlEditorContent, setQuery])
  const [isExecuting, setIsExecuting] = useState(false)
  const [result, setResult] = useState<SQLQueryResult | null>(null)
  const [elapsedMs, setElapsedMs] = useState<number | null>(null)
  const [copied, setCopied] = useState(false)
  const [copiedResults, setCopiedResults] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showVisualization, setShowVisualization] = useState(false)
  const [aiProvider, setAiProvider] = useState<AiProvider>('openai')

  // Switching to a hosted project must not leave a stale 'supabase' selection behind,
  // so the effective provider is derived rather than corrected in an effect.
  const canUseSupabaseAi = supportsLocalInference(activeConnection?.supabaseUrl)
  const effectiveProvider: AiProvider = canUseSupabaseAi ? aiProvider : 'openai'

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const highlightRef = useRef<HTMLPreElement>(null)
  const gutterRef = useRef<HTMLDivElement>(null)

  // Line numbers for the SQL editor
  const lineCount = query ? query.split('\n').length : 1

  // Known table names colour differently in the highlight layer.
  const tableNames = useMemo(() => new Set(tables.map((t) => t.tableName.toLowerCase())), [tables])

  // The textarea owns the scroll; the highlight and gutter follow it.
  const syncScroll = useCallback(() => {
    const el = textareaRef.current
    if (!el) return
    if (highlightRef.current) {
      highlightRef.current.scrollTop = el.scrollTop
      highlightRef.current.scrollLeft = el.scrollLeft
    }
    if (gutterRef.current) {
      gutterRef.current.style.transform = `translateY(-${el.scrollTop}px)`
    }
  }, [])

  /** Insert text from the schema browser at the caret. */
  const insertAtCaret = useCallback(
    (text: string) => {
      const el = textareaRef.current
      if (!el) {
        setQuery(query + text)
        return
      }
      const start = el.selectionStart ?? query.length
      const end = el.selectionEnd ?? start
      setQuery(query.slice(0, start) + text + query.slice(end))
      requestAnimationFrame(() => {
        el.focus()
        el.setSelectionRange(start + text.length, start + text.length)
      })
    },
    [query, setQuery]
  )

  const executeQuery = useCallback(async () => {
    if (!activeConnectionId || !query.trim()) return
    setIsExecuting(true)
    setResult(null)
    setElapsedMs(null)
    const startedAt = performance.now()

    // Demo mode: return simulated results
    if (activeConnectionId === DEMO_CONNECTION_ID) {
      // Simulate a small delay for realism
      await new Promise((resolve) => setTimeout(resolve, 400 + Math.random() * 300))
      setElapsedMs(Math.round(performance.now() - startedAt))
      const demoResult = getDemoSQLResult(query)
      setResult(demoResult)
      addSqlResult(demoResult)
      addSqlToHistory(query.trim())
      addActivityLog({
        type: 'sql',
        action: 'SQL query executed (demo)',
        details: query.trim().substring(0, 80) + (query.trim().length > 80 ? '...' : ''),
      })
      if (demoResult.success) {
        const rowCount = demoResult.data
          ? Array.isArray(demoResult.data)
            ? demoResult.data.length
            : 1
          : 0
        toast.success('Query executed (demo)', { description: `${rowCount} rows returned` })
      }
      setIsExecuting(false)
      return
    }

    try {
      const res = await apiFetch('/api/sql', activeConnection, { query: query.trim() })

      const data = await res.json()
      setElapsedMs(Math.round(performance.now() - startedAt))
      const sqlResult: SQLQueryResult = withAiInstallHint(
        data.error ? { success: false, error: data.error } : data
      )
      setResult(sqlResult)
      addSqlResult(sqlResult)
      addSqlToHistory(query.trim())
      track('sql_executed', { success: !data.error, query_length: query.trim().length })
      addActivityLog({
        type: 'sql',
        action: 'SQL query executed',
        details: query.trim().substring(0, 80) + (query.trim().length > 80 ? '...' : ''),
      })
      if (sqlResult.success) {
        const rowCount = sqlResult.data
          ? Array.isArray(sqlResult.data)
            ? sqlResult.data.length
            : 1
          : 0
        toast.success('Query executed', { description: `${rowCount} rows returned` })
      } else {
        toast.error('Query failed', { description: firstLine(sqlResult.error) })
      }
    } catch {
      const errResult: SQLQueryResult = {
        success: false,
        error: 'Network error occurred',
      }
      setResult(errResult)
      addSqlResult(errResult)
      addSqlToHistory(query.trim())
    } finally {
      setIsExecuting(false)
    }
  }, [activeConnectionId, query, addSqlResult, addSqlToHistory, addActivityLog])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault()
        executeQuery()
      }
    },
    [executeQuery]
  )

  const applyTemplate = useCallback(
    (templateName: string) => {
      const template = QUICK_TEMPLATES[templateName]
      if (template) {
        setQuery(template)
      }
    },
    [setQuery]
  )

  const runAiDemo = useCallback(
    async (demo: AiDemoButton) => {
      // demo.sql is already rendered with the current provider by getAiDemoButtons()
      if (!activeConnectionId) return
      setQuery(demo.sql)
      setIsExecuting(true)
      setResult(null)
      setElapsedMs(null)
      const startedAt = performance.now()

      if (activeConnectionId === DEMO_CONNECTION_ID) {
        await new Promise((resolve) => setTimeout(resolve, 600 + Math.random() * 400))
        setElapsedMs(Math.round(performance.now() - startedAt))
        const rows = AI_DEMO_MOCK[demo.label] ?? []
        const demoResult: SQLQueryResult = { success: true, data: rows }
        setResult(demoResult)
        addSqlResult(demoResult)
        addSqlToHistory(demo.sql.trim())
        toast.success(`${demo.label} (demo)`, {
          description: `${rows.length} row${rows.length !== 1 ? 's' : ''} returned`,
        })
        setIsExecuting(false)
        return
      }

      try {
        const res = await apiFetch('/api/sql', activeConnection, { query: demo.sql.trim() })
        const data = await res.json()
        setElapsedMs(Math.round(performance.now() - startedAt))
        const sqlResult: SQLQueryResult = withAiInstallHint(
          data.error ? { success: false, error: data.error } : data
        )
        setResult(sqlResult)
        addSqlResult(sqlResult)
        addSqlToHistory(demo.sql.trim())
        addActivityLog({
          type: 'sql',
          action: `AI demo: ${demo.label}`,
          details: demo.sql.trim().substring(0, 80),
        })
        if (sqlResult.success) {
          const rowCount = sqlResult.data
            ? Array.isArray(sqlResult.data)
              ? sqlResult.data.length
              : 1
            : 0
          toast.success(demo.label, {
            description: `${rowCount} row${rowCount !== 1 ? 's' : ''} returned`,
          })
        } else {
          toast.error(`${demo.label} failed`, { description: firstLine(sqlResult.error) })
        }
      } catch {
        const errResult: SQLQueryResult = { success: false, error: 'Network error occurred' }
        setResult(errResult)
        addSqlResult(errResult)
      } finally {
        setIsExecuting(false)
      }
    },
    [activeConnectionId, activeConnection, addSqlResult, addSqlToHistory, addActivityLog, setQuery]
  )

  const copyToClipboard = useCallback((text: string, type: 'query' | 'results') => {
    navigator.clipboard.writeText(text)
    if (type === 'query') {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } else {
      setCopiedResults(true)
      setTimeout(() => setCopiedResults(false), 2000)
    }
  }, [])

  // Parse result data into rows for table display
  const parseResultRows = useCallback((data: unknown): Array<Record<string, unknown>> => {
    if (Array.isArray(data)) return data as Array<Record<string, unknown>>
    if (data && typeof data === 'object') {
      const obj = data as Record<string, unknown>
      if (Array.isArray(obj.rows)) return obj.rows as Array<Record<string, unknown>>
      if (Array.isArray(obj.data)) return obj.data as Array<Record<string, unknown>>
      if (Array.isArray(obj.result)) return obj.result as Array<Record<string, unknown>>
      // Try first array value
      for (const value of Object.values(obj)) {
        if (Array.isArray(value)) return value as Array<Record<string, unknown>>
      }
      // It's a single object, wrap in array
      return [obj]
    }
    return []
  }, [])

  const resultRows = result?.data ? parseResultRows(result.data) : []
  const columnKeys = resultRows.length > 0 ? Object.keys(resultRows[0]) : []

  const handleExportCSV = useCallback(() => {
    if (resultRows.length === 0) return
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    exportToCSV(resultRows, `query-result-${timestamp}`)
    toast.success('Exported CSV', { description: `${resultRows.length} rows exported` })
  }, [resultRows])

  const handleExportJSON = useCallback(() => {
    if (resultRows.length === 0) return
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)
    exportToJSON(resultRows, `query-result-${timestamp}`)
    toast.success('Exported JSON', { description: `${resultRows.length} rows exported` })
  }, [resultRows])

  if (!activeConnectionId) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="flex flex-col items-center justify-center text-center">
            <Terminal className="mb-3 size-12 text-muted-foreground/30" />
            <p className="text-sm font-medium text-muted-foreground">No connection selected</p>
            <p className="text-xs text-muted-foreground">
              Connect to a Supabase project to run SQL queries
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const isDemo = activeConnectionId === DEMO_CONNECTION_ID

  return (
    <Tabs
      defaultValue="query-runner"
      className="flex h-[calc(100vh-150px)] min-h-[560px] flex-col overflow-hidden rounded-lg border border-border"
    >
      {/* Module header */}
      <div className="flex items-center gap-4 border-b border-border bg-card px-5 py-2.5">
        <div className="flex items-center gap-2">
          <Terminal className="size-3.5 text-primary" />
          <span className="text-sm font-medium tracking-tight">SQL</span>
        </div>
        <TabsList className="h-auto gap-0.5 rounded-md border border-border bg-secondary p-0.5">
          <TabsTrigger value="query-runner" className="h-auto rounded px-3 py-1 text-xs">
            Query runner
          </TabsTrigger>
          <TabsTrigger value="migrations" className="h-auto rounded px-3 py-1 text-xs">
            Migrations
          </TabsTrigger>
          <TabsTrigger value="analyzer" className="h-auto rounded px-3 py-1 text-xs">
            Analyzer
          </TabsTrigger>
        </TabsList>
        <span className="ml-auto flex items-center gap-1.5 text-[11px] text-amber-500">
          <AlertTriangle className="size-3" />
          {isDemo
            ? 'Demo mode — results are simulated'
            : 'Runs against your live database — use with caution'}
        </span>
      </div>

      {/* Query Runner */}
      <TabsContent
        value="query-runner"
        className="mt-0 flex min-h-0 flex-1 items-stretch data-[state=inactive]:hidden"
      >
        <SqlSchemaBrowser onInsert={insertAtCaret} />

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Editor tab strip + actions */}
          <div className="flex items-center border-b border-border bg-card">
            <div className="flex min-w-0 items-center overflow-x-auto">
              {tabs.map((tab) => {
                const isActive = tab.id === activeTab.id
                return (
                  <div
                    key={tab.id}
                    className={cn(
                      'flex shrink-0 items-center gap-2 border-r border-border px-4 py-2.5',
                      isActive
                        ? 'border-t-2 border-t-primary bg-background'
                        : 'border-t-2 border-t-transparent'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveTabId(tab.id)}
                      className={cn(
                        'font-mono text-xs',
                        isActive ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {tab.name}
                    </button>
                    {isActive && tabs.length > 1 && (
                      <button
                        type="button"
                        onClick={() => closeTab(tab.id)}
                        aria-label={`Close ${tab.name}`}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <X className="size-3" />
                      </button>
                    )}
                  </div>
                )
              })}
              <button
                type="button"
                onClick={addTab}
                aria-label="New query tab"
                className="shrink-0 px-3 py-2.5 text-muted-foreground hover:text-foreground"
              >
                <Plus className="size-3.5" />
              </button>
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-2 px-3">
              <Button
                variant="ghost"
                size="sm"
                className="h-[26px] text-xs"
                onClick={() => setQuery(formatSql(query))}
                disabled={!query.trim()}
              >
                Format
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-[26px] w-[26px] p-0"
                onClick={() => copyToClipboard(query, 'query')}
                disabled={!query.trim()}
                aria-label="Copy query"
              >
                {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              </Button>
              <Select onValueChange={applyTemplate}>
                <SelectTrigger size="sm" className="h-[26px] w-[110px] text-xs">
                  <SelectValue placeholder="Templates" />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(QUICK_TEMPLATES).map((name) => (
                    <SelectItem key={name} value={name}>
                      {name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="h-[26px] gap-1.5 text-xs">
                    <Sparkles className="size-3 text-primary" />
                    AI demos
                    <ChevronDown className="size-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  // The demo list overflows a short viewport — cap to the space Radix reports.
                  className="max-h-[var(--radix-dropdown-menu-content-available-height)] w-64 overflow-y-auto"
                >
                  <DropdownMenuLabel className="flex items-center justify-between gap-2 font-normal">
                    <span className="text-xs text-muted-foreground">Provider</span>
                    <span className="flex items-center overflow-hidden rounded-md border border-border text-[10px] font-medium">
                      <button
                        type="button"
                        className={cn(
                          'px-2 py-0.5 transition-colors',
                          effectiveProvider === 'openai'
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground'
                        )}
                        onClick={(e) => {
                          e.preventDefault()
                          setAiProvider('openai')
                        }}
                      >
                        OpenAI
                      </button>
                      <button
                        type="button"
                        disabled={!canUseSupabaseAi}
                        title={
                          canUseSupabaseAi
                            ? 'Route the AI functions at AI_INFERENCE_API_HOST'
                            : 'Supabase AI needs a local project running `supabase functions serve` with AI_INFERENCE_API_HOST set'
                        }
                        className={cn(
                          'px-2 py-0.5 transition-colors',
                          effectiveProvider === 'supabase'
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground',
                          !canUseSupabaseAi &&
                            'cursor-not-allowed opacity-40 hover:text-muted-foreground'
                        )}
                        onClick={(e) => {
                          e.preventDefault()
                          setAiProvider('supabase')
                        }}
                      >
                        Supabase AI
                      </button>
                    </span>
                  </DropdownMenuLabel>
                  {!canUseSupabaseAi && (
                    <p className="px-2 pb-1 text-[10px] leading-snug text-muted-foreground">
                      Supabase AI is local-only — this project is hosted, so demos run on OpenAI.
                    </p>
                  )}
                  <DropdownMenuSeparator />
                  {getAiDemoButtons(effectiveProvider).map((demo) => (
                    <DropdownMenuItem
                      key={demo.label}
                      disabled={isExecuting}
                      onSelect={() => runAiDemo(demo)}
                      className="flex-col items-start gap-0.5"
                    >
                      <span className="text-xs font-medium">{demo.label}</span>
                      <span className="text-[11px] text-muted-foreground">{demo.description}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                size="sm"
                className="h-[26px] gap-1.5 text-xs"
                onClick={executeQuery}
                disabled={isExecuting || !query.trim()}
              >
                {isExecuting ? (
                  <Loader2 className="size-3 animate-spin" />
                ) : (
                  <Play className="size-3" />
                )}
                Run ⌘⏎
              </Button>
            </div>
          </div>

          {/* Editor — textarea owns the scroll, highlight and gutter follow it */}
          <div className="relative min-h-0 flex-1 font-mono text-[13px] leading-[1.75]">
            <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-11 overflow-hidden border-r border-border bg-card">
              <div
                ref={gutterRef}
                className="select-none pt-3 pr-3 text-right text-muted-foreground/60"
              >
                {Array.from({ length: lineCount }, (_, i) => (
                  <div key={`line-${i + 1}`}>{i + 1}</div>
                ))}
              </div>
            </div>
            <pre
              ref={highlightRef}
              aria-hidden="true"
              className="sql-hl pointer-events-none absolute inset-0 overflow-hidden whitespace-pre py-3 pr-4 pl-[56px] text-foreground/90"
              // biome-ignore lint/security/noDangerouslySetInnerHtml: highlightSql escapes & < > before tokenising, so the only markup here is its own <span> tags.
              dangerouslySetInnerHTML={{ __html: `${highlightSql(query, tableNames)}\n` }}
            />
            <textarea
              ref={textareaRef}
              value={query}
              wrap="off"
              spellCheck={false}
              onChange={(e) => setQuery(e.target.value)}
              onScroll={syncScroll}
              onKeyDown={handleKeyDown}
              placeholder="SELECT * FROM your_table LIMIT 10;"
              // The global :focus-visible outline would float outside the editor pane;
              // pull it inside so the focused editor reads as a framed region.
              className="absolute inset-0 size-full resize-none overflow-auto whitespace-pre bg-transparent py-3 pr-4 pl-[56px] text-transparent caret-foreground placeholder:text-muted-foreground/50 focus-visible:[border-radius:0] focus-visible:[outline-offset:-1px]"
            />
          </div>

          {/* Query history */}
          {showHistory && sqlHistory.length > 0 && (
            <div className="max-h-40 shrink-0 overflow-auto border-t border-border bg-card">
              {sqlHistory.map((histQuery, idx) => (
                <button
                  key={`${histQuery.slice(0, 20)}-${idx}`}
                  type="button"
                  className="flex w-full items-center gap-2 border-b border-border px-4 py-2 text-left last:border-0 hover:bg-secondary"
                  onClick={() => setQuery(histQuery)}
                >
                  <History className="size-3 shrink-0 text-muted-foreground" />
                  <code className="truncate font-mono text-xs text-foreground/80">
                    {histQuery.length > 100 ? `${histQuery.slice(0, 100)}…` : histQuery}
                  </code>
                </button>
              ))}
              <div className="px-4 py-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearSqlHistory}
                  className="h-6 w-full gap-1.5 text-xs text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3" />
                  Clear history
                </Button>
              </div>
            </div>
          )}

          {/* Results dock */}
          <div className="shrink-0 border-t border-border bg-card">
            {result ? (
              <>
                <div className="flex items-center gap-3.5 border-b border-border px-4 py-2">
                  {result.success ? (
                    <CheckCircle2 className="size-3.5 shrink-0 text-primary" />
                  ) : (
                    <XCircle className="size-3.5 shrink-0 text-red-500" />
                  )}
                  <span className="text-xs font-medium">
                    {result.success ? 'Query executed' : 'Query failed'}
                  </span>
                  {result.success && (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {resultRows.length} row{resultRows.length !== 1 ? 's' : ''}
                      {elapsedMs !== null && ` · ${elapsedMs} ms`}
                    </span>
                  )}
                  {resultRows.length > 0 && (
                    <div className="ml-auto flex gap-1">
                      <Button
                        variant={showVisualization ? 'secondary' : 'ghost'}
                        size="sm"
                        className="h-[26px] text-xs"
                        onClick={() => setShowVisualization(!showVisualization)}
                      >
                        <BarChart3 className="mr-1 size-3" />
                        Visualize
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-[26px] text-xs"
                        onClick={() =>
                          copyToClipboard(JSON.stringify(resultRows, null, 2), 'results')
                        }
                      >
                        {copiedResults ? (
                          <Check className="mr-1 size-3" />
                        ) : (
                          <Copy className="mr-1 size-3" />
                        )}
                        Copy
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-[26px] text-xs"
                        onClick={handleExportCSV}
                      >
                        <FileText className="mr-1 size-3" />
                        CSV
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-[26px] text-xs"
                        onClick={handleExportJSON}
                      >
                        <FileJson className="mr-1 size-3" />
                        JSON
                      </Button>
                    </div>
                  )}
                </div>

                {result.error && (
                  <Alert variant="destructive" className="rounded-none border-x-0 border-t-0">
                    <AlertDescription className="font-mono text-xs whitespace-pre-wrap">
                      {result.error}
                    </AlertDescription>
                  </Alert>
                )}

                {resultRows.length > 0 && columnKeys.length > 0 && (
                  <div className="max-h-[34vh] overflow-auto">
                    {/* One table, so every row shares the same column widths; long text wraps. */}
                    <table className="w-full border-collapse text-left font-mono">
                      <thead className="sticky top-0 bg-card text-[10px] uppercase tracking-wider text-muted-foreground">
                        <tr>
                          {columnKeys.map((key) => (
                            <th
                              key={key}
                              className="whitespace-nowrap border-b border-r border-border px-4 py-1.5 font-normal last:border-r-0"
                            >
                              {key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="text-xs text-foreground/70">
                        {resultRows.slice(0, 50).map((row, rowIdx) => (
                          <tr
                            key={`row-${rowIdx}`}
                            className="border-b border-border/60 last:border-b-0 hover:bg-secondary/50"
                          >
                            {columnKeys.map((key) => (
                              <td
                                key={key}
                                className="max-w-[72ch] whitespace-pre-wrap break-words border-r border-border/60 px-4 py-1.5 align-top last:border-r-0"
                              >
                                {row[key] === null ? (
                                  <span className="italic text-muted-foreground">NULL</span>
                                ) : typeof row[key] === 'object' ? (
                                  JSON.stringify(row[key])
                                ) : (
                                  String(row[key])
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {resultRows.length > 50 && (
                      <p className="px-4 py-2 text-center text-xs text-muted-foreground">
                        Showing 50 of {resultRows.length} rows
                      </p>
                    )}
                  </div>
                )}

                {result.success && resultRows.length === 0 && !result.error && (
                  <p className="px-4 py-4 text-center text-xs text-muted-foreground">
                    Query executed successfully. No rows returned.
                  </p>
                )}

                {showVisualization && resultRows.length > 0 && (
                  <div className="border-t border-border p-4">
                    <QueryChart data={resultRows} />
                  </div>
                )}
              </>
            ) : (
              <p className="px-4 py-3 text-xs text-muted-foreground">
                Run a query to see results here. ⌘⏎ executes.
              </p>
            )}

            <div className="flex items-center gap-3 border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
              <button
                type="button"
                onClick={() => setShowHistory(!showHistory)}
                disabled={sqlHistory.length === 0}
                className="flex items-center gap-1.5 transition-colors hover:text-foreground disabled:hover:text-muted-foreground"
              >
                <History className="size-3" />
                Query history
                <span className="font-mono">{sqlHistory.length}</span>
                {sqlHistory.length > 0 &&
                  (showHistory ? (
                    <ChevronDown className="size-3" />
                  ) : (
                    <ChevronUp className="size-3" />
                  ))}
              </button>
              <span className="ml-auto">
                {isDemo ? 'Simulated · no database contacted' : 'Runs via Supabase MCP'}
              </span>
            </div>
          </div>
        </div>
      </TabsContent>

      <TabsContent value="migrations" className="mt-0 min-h-0 flex-1 overflow-auto p-3">
        <MigrationRunner />
      </TabsContent>

      <TabsContent value="analyzer" className="mt-0 min-h-0 flex-1 overflow-auto p-3">
        <QueryAnalyzer activeConnectionId={activeConnectionId} query={query} />
      </TabsContent>
    </Tabs>
  )
}
