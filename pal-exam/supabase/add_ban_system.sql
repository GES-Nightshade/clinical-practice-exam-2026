-- 教师端取消成绩并封禁账号

create table if not exists public.exam_banned_nicknames (
  nickname_key text primary key,
  nickname text not null,
  reason text not null default '',
  banned_at timestamptz not null default now()
);

alter table public.exam_banned_nicknames enable row level security;
revoke all on table public.exam_banned_nicknames from anon, authenticated;

create or replace function public.teacher_invalidate_and_ban(
  p_nickname text,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nickname text := btrim(coalesce(p_nickname, ''));
  v_key text := public.normalize_exam_nickname(p_nickname);
  v_reason text := left(btrim(coalesce(p_reason, '')), 200);
  v_updated integer := 0;
begin
  if not public.is_exam_teacher() then
    raise exception '当前账号不在教师白名单中。' using errcode = '42501';
  end if;
  if length(v_nickname) < 2 or length(v_nickname) > 24 then
    return jsonb_build_object('ok', false, 'message', '昵称长度无效。');
  end if;

  update public.exam_attempts
  set status = 'invalidated',
      correct_count = 0,
      score = 0,
      submit_reason = coalesce(nullif(v_reason, ''), '教师取消成绩并封禁账号')
  where nickname_key = v_key;
  get diagnostics v_updated = row_count;

  delete from public.exam_admissions where nickname_key = v_key;
  delete from public.exam_first_choices where nickname_key = v_key;
  delete from public.exam_retake_permissions where nickname_key = v_key;

  insert into public.exam_banned_nicknames (
    nickname_key, nickname, reason, banned_at
  )
  values (
    v_key,
    v_nickname,
    coalesce(nullif(v_reason, ''), '教师取消成绩并封禁账号'),
    now()
  )
  on conflict (nickname_key) do update set
    nickname = excluded.nickname,
    reason = excluded.reason,
    banned_at = now();

  return jsonb_build_object(
    'ok', true,
    'message', '成绩已取消，账号已封禁。',
    'invalidated_count', v_updated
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
  if exists (
    select 1 from public.exam_banned_nicknames where nickname_key = v_key
  ) then
    return jsonb_build_object('ok', false, 'message', '该账号已被封禁，不能授权重考。');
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

create or replace function public.exam_retake_status(p_nickname text)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'allowed',
      exists (
        select 1 from public.exam_retake_permissions
        where nickname_key = public.normalize_exam_nickname(p_nickname)
      )
      and not exists (
        select 1 from public.exam_banned_nicknames
        where nickname_key = public.normalize_exam_nickname(p_nickname)
      ),
    'banned',
      exists (
        select 1 from public.exam_banned_nicknames
        where nickname_key = public.normalize_exam_nickname(p_nickname)
      ),
    'invalidated',
      exists (
        select 1 from public.exam_attempts
        where nickname_key = public.normalize_exam_nickname(p_nickname)
          and status = 'invalidated'
      )
  );
$$;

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
    select 1 from public.exam_banned_nicknames where nickname_key = v_key
  ) then
    return jsonb_build_object(
      'ok', false,
      'error', 'account_banned',
      'message', '该账号已被封禁，无法进入考试。'
    );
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
      'ok', false, 'error', 'gate_closed',
      'message', '考试当前未开放，请联系发布人。',
      'open_at', v_gate.open_from, 'close_at', v_gate.open_until
    );
  end if;
  if now() < v_gate.open_from then
    return jsonb_build_object(
      'ok', false, 'error', 'gate_not_started',
      'message', '考试尚未到开放时间，请稍后再试。',
      'open_at', v_gate.open_from, 'close_at', v_gate.open_until
    );
  end if;
  if now() >= v_gate.open_until then
    return jsonb_build_object(
      'ok', false, 'error', 'gate_ended',
      'message', '考试开放时间已结束，无法进入。',
      'open_at', v_gate.open_from, 'close_at', v_gate.open_until
    );
  end if;

  return jsonb_build_object('ok', true, 'bank_key', v_gate.bank_key);
end;
$$;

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
            (fc.school_id is not null and a.school_id = fc.school_id),
          'is_banned', b.nickname_key is not null,
          'ban_reason', b.reason,
          'banned_at', b.banned_at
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
    left join public.exam_banned_nicknames b on b.nickname_key = e.nickname_key
  );
end;
$$;

revoke all on function public.teacher_invalidate_and_ban(text, text) from public;
revoke all on function public.teacher_invalidate_and_ban(text, text) from anon;
grant execute on function public.teacher_invalidate_and_ban(text, text) to authenticated;
revoke all on function public.teacher_allow_retake(text) from anon;
grant execute on function public.teacher_allow_retake(text) to authenticated;
grant execute on function public.exam_retake_status(text) to anon, authenticated;
grant execute on function public.exam_gate_check(text) to anon, authenticated;
revoke all on function public.teacher_list_exam_attempts() from anon;
grant execute on function public.teacher_list_exam_attempts() to authenticated;
