-- 教师手动授权指定学生重考

create table if not exists public.exam_attempt_history (
  id bigint generated always as identity primary key,
  student_key text not null,
  attempt_id text not null,
  archived_at timestamptz not null default now(),
  payload jsonb not null
);

create table if not exists public.exam_retake_permissions (
  student_key text primary key,
  allowed_at timestamptz not null default now(),
  used_at timestamptz
);

alter table public.exam_gate
  add column if not exists bank_key text not null default 'CPM-7K3Q-9M2X';

alter table public.exam_attempt_history enable row level security;
alter table public.exam_retake_permissions enable row level security;
revoke all on table public.exam_attempt_history from anon, authenticated;
revoke all on table public.exam_retake_permissions from anon, authenticated;

create or replace function public.teacher_allow_retake(
  p_student_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  k text := lower(btrim(coalesce(p_student_id, '')));
  old_attempt public.exam_attempts%rowtype;
  had_attempt boolean := false;
begin
  if not public.is_exam_teacher() then
    raise exception 'not_authorized';
  end if;
  if length(k) < 1 or length(k) > 64 then
    raise exception 'invalid_student_id';
  end if;

  select * into old_attempt
  from public.exam_attempts
  where student_key = k;

  if old_attempt.id is not null then
    had_attempt := true;
    insert into public.exam_attempt_history (
      student_key,
      attempt_id,
      payload
    )
    values (
      old_attempt.student_key,
      old_attempt.attempt_id,
      to_jsonb(old_attempt)
    );

    delete from public.exam_attempts
    where student_key = k;
  end if;

  insert into public.exam_retake_permissions (
    student_key,
    allowed_at,
    used_at
  )
  values (k, now(), null)
  on conflict (student_key) do update
  set allowed_at = now(),
      used_at = null;

  return jsonb_build_object(
    'ok', true,
    'student_id', p_student_id,
    'had_attempt', had_attempt
  );
end;
$$;

create or replace function public.exam_retake_status(
  p_student_id text
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  k text := lower(btrim(coalesce(p_student_id, '')));
  allowed boolean;
begin
  select exists (
    select 1
    from public.exam_retake_permissions
    where student_key = k
      and used_at is null
  )
  into allowed;

  return jsonb_build_object('allowed', allowed);
end;
$$;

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
      'message', format(
        '你距离考场约 %s 米，超出允许范围 %s 米。',
        round(d)::integer,
        g.radius_m
      ),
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

  update public.exam_retake_permissions
  set used_at = now()
  where student_key = lower(btrim(p_student_id))
    and used_at is null;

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

revoke all on function public.teacher_allow_retake(text) from public;
revoke all on function public.exam_retake_status(text) from public;
revoke all on function public.exam_gate_check(
  text, double precision, double precision, double precision
) from public;

grant execute on function public.teacher_allow_retake(text) to authenticated;
grant execute on function public.exam_retake_status(text) to anon, authenticated;
grant execute on function public.exam_gate_check(
  text, double precision, double precision, double precision
) to anon, authenticated;

create or replace function public.teacher_get_bank_key()
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_key text;
begin
  if not public.is_exam_teacher() then
    raise exception 'not_authorized';
  end if;
  select bank_key into v_key from public.exam_gate where id = 1;
  if v_key is null or v_key = '' then
    raise exception 'bank_key_not_configured';
  end if;
  return v_key;
end;
$$;

revoke all on function public.teacher_get_bank_key() from public;
grant execute on function public.teacher_get_bank_key() to authenticated;
