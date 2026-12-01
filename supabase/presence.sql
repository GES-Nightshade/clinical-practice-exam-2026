-- 教师现场确认放行：仅用于定位失败但在场的学生

create table if not exists public.exam_presence_grants (
  student_key text primary key,
  allowed_at timestamptz not null default now(),
  used_at timestamptz
);

alter table public.exam_gate_tickets
  add column if not exists verification_method text not null default 'geolocation';

alter table public.exam_presence_grants enable row level security;
revoke all on table public.exam_presence_grants from anon, authenticated;

create or replace function public.teacher_allow_presence(
  p_student_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  k text := lower(btrim(coalesce(p_student_id, '')));
  g public.exam_gate%rowtype;
begin
  if not public.is_exam_teacher() then
    raise exception 'not_authorized';
  end if;
  if length(k) < 1 or length(k) > 64 then
    raise exception 'invalid_student_id';
  end if;

  select * into g from public.exam_gate where id = 1;
  if g.id is null or g.enabled is not true
     or g.open_at is null or g.close_at is null
     or now() < g.open_at or now() > g.close_at then
    raise exception 'exam_gate_not_open';
  end if;

  insert into public.exam_presence_grants (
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
    'close_at', g.close_at
  );
end;
$$;

create or replace function public.exam_presence_check(
  p_student_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  k text := lower(btrim(coalesce(p_student_id, '')));
  g public.exam_gate%rowtype;
  grant_row public.exam_presence_grants%rowtype;
  t uuid;
begin
  select * into g from public.exam_gate where id = 1;
  if g.id is null or g.enabled is not true
     or g.open_at is null or g.close_at is null
     or now() < g.open_at or now() > g.close_at then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_closed',
      'message', '当前不在考试开放时段。'
    );
  end if;

  select * into grant_row
  from public.exam_presence_grants
  where student_key = k
    and used_at is null
  for update;

  if grant_row.student_key is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'no_presence_grant',
      'message', '教师尚未现场放行该学号。'
    );
  end if;

  insert into public.exam_gate_tickets (
    student_key,
    distance_m,
    accuracy_m,
    verification_method,
    expires_at
  )
  values (
    k,
    0,
    0,
    'teacher_confirmation',
    now() + interval '2 hours'
  )
  returning id into t;

  update public.exam_presence_grants
  set used_at = now()
  where student_key = k;

  update public.exam_retake_permissions
  set used_at = now()
  where student_key = k
    and used_at is null;

  return jsonb_build_object(
    'ok', true,
    'ticket', t,
    'bank_key', g.bank_key,
    'distance_m', 0,
    'accuracy_m', 0,
    'radius_m', g.radius_m,
    'verification_method', 'teacher_confirmation'
  );
end;
$$;

revoke all on function public.teacher_allow_presence(text) from public;
revoke all on function public.exam_presence_check(text) from public;
grant execute on function public.teacher_allow_presence(text) to authenticated;
grant execute on function public.exam_presence_check(text) to anon, authenticated;
