-- 考场定位门禁升级脚本
-- 在已经执行过 schema.sql 的项目中，再完整执行本文件。

alter table public.exam_attempts
  add column if not exists gate_distance_m numeric(8,1),
  add column if not exists gate_accuracy_m numeric(8,1);

create table if not exists public.exam_gate (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  latitude double precision,
  longitude double precision,
  radius_m integer not null default 300 check (radius_m between 20 and 5000),
  max_accuracy_m integer not null default 150 check (max_accuracy_m between 20 and 2000),
  bank_key text not null default 'CPM-7K3Q-9M2X',
  open_at timestamptz,
  close_at timestamptz,
  updated_at timestamptz not null default now()
);

insert into public.exam_gate (id)
values (1)
on conflict (id) do nothing;

alter table public.exam_gate
  add column if not exists bank_key text not null default 'CPM-7K3Q-9M2X';

create table if not exists public.exam_gate_tickets (
  id uuid primary key default gen_random_uuid(),
  student_key text not null,
  distance_m numeric(8,1) not null,
  accuracy_m numeric(8,1) not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

alter table public.exam_gate enable row level security;
alter table public.exam_gate_tickets enable row level security;
revoke all on table public.exam_gate from anon, authenticated;
revoke all on table public.exam_gate_tickets from anon, authenticated;

create or replace function public.exam_gate_check(
  p_student_id text,
  p_latitude double precision,
  p_longitude double precision,
  p_accuracy double precision
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  g public.exam_gate%rowtype;
  d numeric;
  t uuid;
begin
  select * into g from public.exam_gate where id = 1;

  if length(btrim(coalesce(p_student_id, ''))) < 1 then
    return jsonb_build_object(
      'ok', false,
      'error', 'invalid_student_id',
      'message', '请先填写学号。'
    );
  end if;
  if g.id is null or g.enabled is not true then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_closed',
      'message', '考场尚未开放，请联系授课教师。'
    );
  end if;
  if g.latitude is null or g.longitude is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_not_configured',
      'message', '教师尚未设置考场位置。'
    );
  end if;
  if g.open_at is null or g.close_at is null
     or now() < g.open_at or now() > g.close_at then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_closed',
      'message', '当前不在考试开放时段。'
    );
  end if;
  if p_latitude is null or p_longitude is null
     or p_latitude not between -90 and 90
     or p_longitude not between -180 and 180 then
    return jsonb_build_object(
      'ok', false,
      'error', 'invalid_location',
      'message', '无法获取有效定位，请开启定位权限后重试。'
    );
  end if;
  if p_accuracy is null or p_accuracy <= 0
     or p_accuracy > g.max_accuracy_m then
    return jsonb_build_object(
      'ok', false,
      'error', 'accuracy_too_low',
      'message', '定位精度不足，请到窗边或室外重新定位后重试。'
    );
  end if;

  d := (2 * 6371000 * asin(sqrt(
    power(sin(radians(p_latitude - g.latitude) / 2), 2) +
    cos(radians(g.latitude)) * cos(radians(p_latitude)) *
    power(sin(radians(p_longitude - g.longitude) / 2), 2)
  )))::numeric;

  if d > g.radius_m then
    return jsonb_build_object(
      'ok', false,
      'error', 'outside_geofence',
      'message', format('你距离考场约 %s 米，超出允许范围 %s 米。',
        round(d)::integer, g.radius_m),
      'distance_m', round(d, 1),
      'radius_m', g.radius_m
    );
  end if;

  insert into public.exam_gate_tickets (
    student_key,
    distance_m,
    accuracy_m,
    expires_at
  )
  values (
    lower(btrim(p_student_id)),
    round(d::numeric, 1),
    round(p_accuracy::numeric, 1),
    now() + interval '2 hours'
  )
  returning id into t;

  return jsonb_build_object(
    'ok', true,
    'ticket', t,
    'bank_key', g.bank_key,
    'distance_m', round(d, 1),
    'accuracy_m', round(p_accuracy::numeric, 1),
    'radius_m', g.radius_m
  );
end;
$$;

revoke all on function public.exam_gate_check(text, double precision, double precision, double precision) from public;
grant execute on function public.exam_gate_check(text, double precision, double precision, double precision) to anon, authenticated;

create or replace function public.exam_submit_v2(
  p_attempt_id text,
  p_name text,
  p_student_id text,
  p_college text,
  p_question_ids smallint[],
  p_answers jsonb,
  p_status text,
  p_submit_reason text,
  p_started_at timestamptz,
  p_gate_ticket uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  t public.exam_gate_tickets%rowtype;
  result jsonb;
begin
  select * into t
  from public.exam_gate_tickets
  where id = p_gate_ticket
  for update;

  if t.id is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'missing_gate_ticket',
      'message', '缺少有效的定位凭证，请返回考试首页重新开始。'
    );
  end if;
  if t.used_at is not null then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_ticket_used',
      'message', '该定位凭证已使用。'
    );
  end if;
  if now() > t.expires_at then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_ticket_expired',
      'message', '定位凭证已过期，请联系授课教师处理。'
    );
  end if;
  if t.student_key <> lower(btrim(coalesce(p_student_id, ''))) then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_ticket_mismatch',
      'message', '定位凭证与学号不匹配，请重新定位。'
    );
  end if;

  result := public.exam_submit(
    p_attempt_id,
    p_name,
    p_student_id,
    p_college,
    p_question_ids,
    p_answers,
    p_status,
    p_submit_reason,
    p_started_at
  );

  if coalesce((result ->> 'ok')::boolean, false) then
    update public.exam_attempts
    set gate_distance_m = t.distance_m,
        gate_accuracy_m = t.accuracy_m,
        score = correct_count
    where attempt_id = p_attempt_id;

    update public.exam_gate_tickets
    set used_at = now()
    where id = p_gate_ticket;

    result := jsonb_set(
      result,
      '{score}',
      to_jsonb((result ->> 'correct_count')::numeric)
    );
  end if;

  return result;
end;
$$;

revoke all on function public.exam_submit(
  text, text, text, text, smallint[], jsonb, text, text, timestamptz
) from anon, authenticated;
revoke all on function public.exam_submit_v2(
  text, text, text, text, smallint[], jsonb, text, text, timestamptz, uuid
) from public;
grant execute on function public.exam_submit_v2(
  text, text, text, text, smallint[], jsonb, text, text, timestamptz, uuid
) to anon, authenticated;

create or replace function public.teacher_get_exam_gate()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  g public.exam_gate%rowtype;
begin
  if not public.is_exam_teacher() then
    raise exception 'not_authorized';
  end if;
  select * into g from public.exam_gate where id = 1;
  return jsonb_build_object(
    'enabled', coalesce(g.enabled, false),
    'open', coalesce(g.enabled, false) and g.open_at <= now() and g.close_at >= now(),
    'radius_m', g.radius_m,
    'max_accuracy_m', g.max_accuracy_m,
    'open_at', g.open_at,
    'close_at', g.close_at,
    'latitude', g.latitude,
    'longitude', g.longitude
  );
end;
$$;

create or replace function public.teacher_open_exam_gate(
  p_latitude double precision,
  p_longitude double precision,
  p_radius_m integer default 300,
  p_duration_minutes integer default 25
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  g public.exam_gate%rowtype;
begin
  if not public.is_exam_teacher() then
    raise exception 'not_authorized';
  end if;
  if p_latitude is null or p_longitude is null
     or p_latitude not between -90 and 90
     or p_longitude not between -180 and 180 then
    raise exception 'invalid_location';
  end if;

  update public.exam_gate
  set enabled = true,
      latitude = p_latitude,
      longitude = p_longitude,
      radius_m = greatest(20, least(coalesce(p_radius_m, 300), 5000)),
      open_at = now(),
      close_at = now() + make_interval(mins => greatest(5, least(coalesce(p_duration_minutes, 25), 240))),
      updated_at = now()
  where id = 1
  returning * into g;

  delete from public.exam_gate_tickets
  where expires_at < now();

  return jsonb_build_object(
    'ok', true,
    'radius_m', g.radius_m,
    'open_at', g.open_at,
    'close_at', g.close_at
  );
end;
$$;

create or replace function public.teacher_close_exam_gate()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_exam_teacher() then
    raise exception 'not_authorized';
  end if;
  update public.exam_gate
  set enabled = false,
      close_at = least(coalesce(close_at, now()), now()),
      updated_at = now()
  where id = 1;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.teacher_get_exam_gate() from public;
revoke all on function public.teacher_open_exam_gate(double precision, double precision, integer, integer) from public;
revoke all on function public.teacher_close_exam_gate() from public;
grant execute on function public.teacher_get_exam_gate() to authenticated;
grant execute on function public.teacher_open_exam_gate(double precision, double precision, integer, integer) to authenticated;
grant execute on function public.teacher_close_exam_gate() to authenticated;
