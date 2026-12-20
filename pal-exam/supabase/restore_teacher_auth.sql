-- 恢复教师端账号密码登录，并收紧教师接口权限

create or replace function public.teacher_list_exam_attempts()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_exam_teacher() then
    raise exception '当前账号不在教师白名单中。' using errcode = '42501';
  end if;

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', e.id,
          'attempt_id', e.attempt_id,
          'nickname', e.nickname,
          'province', e.province,
          'question_ids', e.question_ids,
          'answers', e.answers,
          'correct_count', e.correct_count,
          'score', e.score,
          'status', e.status,
          'submit_reason', e.submit_reason,
          'started_at', e.started_at,
          'completed_at', e.completed_at,
          'first_choice_school_id', fc.school_id,
          'first_choice_school_name', fcs.name,
          'admission_school_id', a.school_id,
          'admission_school_name', ads.name,
          'first_choice_admitted',
            (fc.school_id is not null and a.school_id = fc.school_id)
        )
        order by e.completed_at desc
      ),
      '[]'::jsonb
    )
    from public.exam_attempts e
    left join public.exam_first_choices fc on fc.attempt_id = e.attempt_id
    left join public.exam_admission_schools fcs on fcs.id = fc.school_id
    left join public.exam_admissions a on a.attempt_id = e.attempt_id
    left join public.exam_admission_schools ads on ads.id = a.school_id
  );
end;
$$;

create or replace function public.teacher_list_exam_feedback()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_exam_teacher() then
    raise exception '当前账号不在教师白名单中。' using errcode = '42501';
  end if;

  return (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'attempt_id', attempt_id,
          'nickname', nickname,
          'province', province,
          'content', content,
          'created_at', created_at,
          'updated_at', updated_at
        )
        order by updated_at desc
      ),
      '[]'::jsonb
    )
    from public.exam_feedback
  );
end;
$$;

create or replace function public.teacher_allow_retake(p_nickname text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nickname text := btrim(coalesce(p_nickname, ''));
  v_key text := public.normalize_exam_nickname(p_nickname);
begin
  if not public.is_exam_teacher() then
    raise exception '当前账号不在教师白名单中。' using errcode = '42501';
  end if;
  if length(v_nickname) < 2 or length(v_nickname) > 24 then
    return jsonb_build_object('ok', false, 'message', '昵称长度无效。');
  end if;

  insert into public.exam_attempt_history (
    id, attempt_id, nickname, nickname_key, province, question_ids, answers,
    correct_count, score, status, submit_reason, started_at, completed_at, created_at
  )
  select
    id, attempt_id, nickname, nickname_key, province, question_ids, answers,
    correct_count, score, status, submit_reason, started_at, completed_at, created_at
  from public.exam_attempts
  where nickname_key = v_key;

  delete from public.exam_attempts where nickname_key = v_key;
  delete from public.exam_admissions where nickname_key = v_key;
  delete from public.exam_first_choices where nickname_key = v_key;

  insert into public.exam_retake_permissions (nickname_key, nickname)
  values (v_key, v_nickname)
  on conflict (nickname_key) do update
  set nickname = excluded.nickname, created_at = now();

  return jsonb_build_object('ok', true, 'message', '已允许该昵称重考一次。');
end;
$$;

create or replace function public.teacher_open_exam_gate(p_duration_minutes integer)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.is_exam_teacher() then
    raise exception '当前账号不在教师白名单中。' using errcode = '42501';
  end if;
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
  if not public.is_exam_teacher() then
    raise exception '当前账号不在教师白名单中。' using errcode = '42501';
  end if;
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

  return jsonb_build_object('ok', true, 'open_at', p_open_at, 'close_at', p_close_at);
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
    raise exception '当前账号不在教师白名单中。' using errcode = '42501';
  end if;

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

create or replace function public.teacher_get_online_status()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if not public.is_exam_teacher() then
    raise exception '当前账号不在教师白名单中。' using errcode = '42501';
  end if;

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

revoke all on function public.teacher_list_exam_attempts() from anon;
revoke all on function public.teacher_list_exam_feedback() from anon;
revoke all on function public.teacher_allow_retake(text) from anon;
revoke all on function public.teacher_open_exam_gate(integer) from anon;
revoke all on function public.teacher_schedule_exam_gate(timestamptz, timestamptz) from anon;
revoke all on function public.teacher_close_exam_gate() from anon;
revoke all on function public.teacher_get_online_status() from anon;

grant execute on function public.teacher_list_exam_attempts() to authenticated;
grant execute on function public.teacher_list_exam_feedback() to authenticated;
grant execute on function public.teacher_allow_retake(text) to authenticated;
grant execute on function public.teacher_open_exam_gate(integer) to authenticated;
grant execute on function public.teacher_schedule_exam_gate(timestamptz, timestamptz) to authenticated;
grant execute on function public.teacher_close_exam_gate() to authenticated;
grant execute on function public.teacher_get_exam_gate() to anon, authenticated;
grant execute on function public.teacher_get_online_status() to authenticated;
