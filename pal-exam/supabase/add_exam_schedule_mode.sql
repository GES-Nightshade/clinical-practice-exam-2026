-- 教师端考试开放模式：支持按时长或按固定起止时间

alter table public.exam_gate
  add column if not exists open_from timestamptz;

create or replace function public.exam_gate_check(p_nickname text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nickname text := btrim(coalesce(p_nickname, ''));
  v_key text := public.normalize_exam_nickname(p_nickname);
  v_gate public.exam_gate%rowtype;
begin
  if length(v_nickname) < 2 or length(v_nickname) > 24 then
    return jsonb_build_object('ok', false, 'message', '昵称长度须为 2—24 个字符。');
  end if;
  if exists (
    select 1 from public.exam_attempts where nickname_key = v_key
  ) then
    return jsonb_build_object(
      'ok', false,
      'error', 'already_submitted',
      'message', '该昵称已有考试记录，如需重考请联系发布人。'
    );
  end if;

  select * into v_gate from public.exam_gate where id = 1;
  if v_gate.id is null
    or not v_gate.enabled
    or v_gate.open_from is null
    or v_gate.open_until is null
  then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_closed',
      'message', '考试当前未开放，请联系发布人。'
    );
  end if;
  if now() < v_gate.open_from then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_not_started',
      'message', '考试尚未到开放时间，请稍后再试。'
    );
  end if;
  if now() >= v_gate.open_until then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_ended',
      'message', '考试开放时间已结束，无法进入。'
    );
  end if;

  return jsonb_build_object('ok', true, 'bank_key', v_gate.bank_key);
end;
$$;

create or replace function public.teacher_open_exam_gate(p_duration_minutes integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_duration_minutes < 5 or p_duration_minutes > 240 then
    return jsonb_build_object('ok', false, 'message', '开放时长须为 5—240 分钟。');
  end if;

  update public.exam_gate
  set enabled = true,
      open_from = now(),
      open_until = now() + make_interval(mins => p_duration_minutes),
      updated_at = now()
  where id = 1;

  return jsonb_build_object(
    'ok', true,
    'open_at', (select open_from from public.exam_gate where id = 1),
    'close_at', (select open_until from public.exam_gate where id = 1)
  );
end;
$$;

create or replace function public.teacher_schedule_exam_gate(
  p_open_at timestamptz,
  p_close_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_open_at is null or p_close_at is null then
    return jsonb_build_object('ok', false, 'message', '请填写开放时间和关闭时间。');
  end if;
  if p_close_at <= p_open_at then
    return jsonb_build_object('ok', false, 'message', '关闭时间必须晚于开放时间。');
  end if;
  if p_close_at <= now() then
    return jsonb_build_object('ok', false, 'message', '关闭时间必须晚于当前时间。');
  end if;

  update public.exam_gate
  set enabled = true,
      open_from = p_open_at,
      open_until = p_close_at,
      updated_at = now()
  where id = 1;

  return jsonb_build_object(
    'ok', true,
    'open_at', p_open_at,
    'close_at', p_close_at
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
  update public.exam_gate
  set enabled = false,
      open_from = null,
      open_until = null,
      updated_at = now()
  where id = 1;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.teacher_get_exam_gate()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'enabled', enabled,
    'open_at', open_from,
    'open',
      enabled
      and open_from is not null
      and open_until is not null
      and open_from <= now()
      and open_until > now(),
    'close_at', open_until,
    'phase',
      case
        when not enabled or open_from is null or open_until is null then 'disabled'
        when now() < open_from then 'scheduled'
        when now() >= open_until then 'ended'
        else 'open'
      end
  )
  from public.exam_gate
  where id = 1;
$$;

revoke all on function public.exam_gate_check(text) from public;
revoke all on function public.teacher_open_exam_gate(integer) from public;
revoke all on function public.teacher_schedule_exam_gate(timestamptz, timestamptz) from public;
revoke all on function public.teacher_close_exam_gate() from public;
revoke all on function public.teacher_get_exam_gate() from public;
grant execute on function public.exam_gate_check(text) to anon, authenticated;
grant execute on function public.teacher_open_exam_gate(integer) to anon, authenticated;
grant execute on function public.teacher_schedule_exam_gate(timestamptz, timestamptz) to anon, authenticated;
grant execute on function public.teacher_close_exam_gate() to anon, authenticated;
grant execute on function public.teacher_get_exam_gate() to anon, authenticated;
