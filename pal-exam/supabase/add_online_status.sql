-- 全国籼米统一招生考试：学生实时在线状态
-- 在 Supabase Dashboard -> SQL Editor 中执行本文件。

create table if not exists public.exam_online_sessions (
  client_id text primary key,
  nickname text not null default '',
  page_state text not null default 'entry'
    check (page_state in ('entry', 'first_choice', 'exam', 'result', 'other')),
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists exam_online_sessions_last_seen_idx
  on public.exam_online_sessions (last_seen desc);

alter table public.exam_online_sessions enable row level security;
revoke all on table public.exam_online_sessions from anon, authenticated;

create or replace function public.exam_heartbeat(
  p_client_id text,
  p_nickname text,
  p_page_state text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_client_id text := btrim(coalesce(p_client_id, ''));
  v_nickname text := left(btrim(coalesce(p_nickname, '')), 24);
  v_page_state text := lower(btrim(coalesce(p_page_state, 'entry')));
begin
  if length(v_client_id) < 8 or length(v_client_id) > 128 then
    return jsonb_build_object('ok', false, 'message', '在线标识无效。');
  end if;
  if v_page_state not in ('entry', 'first_choice', 'exam', 'result', 'other') then
    v_page_state := 'other';
  end if;

  insert into public.exam_online_sessions (
    client_id, nickname, page_state, last_seen, created_at
  )
  values (
    v_client_id, v_nickname, v_page_state, now(), now()
  )
  on conflict (client_id) do update set
    nickname = excluded.nickname,
    page_state = excluded.page_state,
    last_seen = now();

  return jsonb_build_object('ok', true, 'server_time', now());
end;
$$;

create or replace function public.teacher_get_online_status()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  delete from public.exam_online_sessions
  where last_seen < now() - interval '10 minutes';

  with online as (
    select *
    from public.exam_online_sessions
    where last_seen >= now() - interval '75 seconds'
  ),
  totals as (
    select
      count(*)::integer as total_count,
      count(*) filter (where page_state = 'exam')::integer as exam_count,
      count(*) filter (
        where page_state in ('entry', 'first_choice')
      )::integer as entry_count,
      count(*) filter (where page_state = 'result')::integer as result_count
    from online
  )
  select jsonb_build_object(
    'ok', true,
    'total_count', totals.total_count,
    'exam_count', totals.exam_count,
    'entry_count', totals.entry_count,
    'result_count', totals.result_count,
    'updated_at', now(),
    'users', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'nickname', nullif(nickname, ''),
            'page_state', page_state,
            'last_seen', last_seen
          )
          order by last_seen desc
        )
        from online
      ),
      '[]'::jsonb
    )
  )
  into v_result
  from totals;

  return v_result;
end;
$$;

revoke all on function public.exam_heartbeat(text, text, text) from public;
revoke all on function public.teacher_get_online_status() from public;
grant execute on function public.exam_heartbeat(text, text, text) to anon, authenticated;
grant execute on function public.teacher_get_online_status() to anon, authenticated;
