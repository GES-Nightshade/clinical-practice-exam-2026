-- 修复重考时旧志愿未清理
-- 在已执行 add_admissions.sql 的 Supabase 项目中执行本文件。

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

  insert into public.exam_retake_permissions (nickname_key, nickname)
  values (v_key, v_nickname)
  on conflict (nickname_key) do update
  set nickname = excluded.nickname, created_at = now();

  return jsonb_build_object('ok', true, 'message', '已允许该昵称重考一次。');
end;
$$;

create or replace function public.exam_consume_retake(p_nickname text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nickname text := btrim(coalesce(p_nickname, ''));
  v_key text := public.normalize_exam_nickname(p_nickname);
  v_deleted integer := 0;
begin
  if length(v_nickname) < 2 or length(v_nickname) > 24 then
    return jsonb_build_object('ok', false, 'message', '昵称长度无效。');
  end if;

  if not exists (
    select 1
    from public.exam_retake_permissions
    where nickname_key = v_key
  ) then
    return jsonb_build_object('ok', false, 'message', '当前昵称尚未获得重考授权。');
  end if;

  delete from public.exam_admissions where nickname_key = v_key;
  get diagnostics v_deleted = row_count;

  return jsonb_build_object(
    'ok', true,
    'cleared_admission', v_deleted > 0
  );
end;
$$;

revoke all on function public.exam_consume_retake(text) from public;
grant execute on function public.exam_consume_retake(text) to anon, authenticated;

-- 清理此前重考遗留、已经不对应当前考试记录的旧志愿。
delete from public.exam_admissions a
where not exists (
  select 1
  from public.exam_attempts e
  where e.attempt_id = a.attempt_id
    and e.nickname_key = a.nickname_key
);
