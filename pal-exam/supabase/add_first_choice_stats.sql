-- 全国籼米统一招生考试：一志愿记录与统计
-- 在 Supabase Dashboard -> SQL Editor 中执行本文件。

create table if not exists public.exam_first_choices (
  attempt_id text primary key,
  nickname text not null,
  nickname_key text not null unique,
  school_id text not null references public.exam_admission_schools(id),
  score smallint not null check (score between 0 and 100),
  created_at timestamptz not null default now()
);

create index if not exists exam_first_choices_school_id_idx
  on public.exam_first_choices (school_id);

alter table public.exam_first_choices enable row level security;
revoke all on table public.exam_first_choices from anon, authenticated;

create or replace function public.exam_record_first_choice(
  p_attempt_id text,
  p_school_id text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_attempt_id text := btrim(coalesce(p_attempt_id, ''));
  v_school_id text := btrim(coalesce(p_school_id, ''));
  v_attempt public.exam_attempts%rowtype;
  v_school public.exam_admission_schools%rowtype;
  v_recorded_school text;
begin
  if length(v_attempt_id) < 6 or length(v_attempt_id) > 64 then
    return jsonb_build_object('ok', false, 'message', '考试编号无效。');
  end if;
  if length(v_school_id) < 2 or length(v_school_id) > 40 then
    return jsonb_build_object('ok', false, 'message', '第一志愿无效。');
  end if;

  select * into v_attempt
  from public.exam_attempts
  where attempt_id = v_attempt_id;
  if not found or v_attempt.status <> 'completed' then
    return jsonb_build_object('ok', false, 'message', '未找到有效考试记录。');
  end if;

  select * into v_school
  from public.exam_admission_schools
  where id = v_school_id;
  if not found then
    return jsonb_build_object('ok', false, 'message', '第一志愿门派不存在。');
  end if;

  insert into public.exam_first_choices (
    attempt_id, nickname, nickname_key, school_id, score
  )
  values (
    v_attempt.attempt_id,
    v_attempt.nickname,
    v_attempt.nickname_key,
    v_school.id,
    v_attempt.correct_count
  )
  on conflict (attempt_id) do nothing;

  select school_id into v_recorded_school
  from public.exam_first_choices
  where attempt_id = v_attempt_id;

  return jsonb_build_object('ok', true, 'school_id', v_recorded_school);
end;
$$;

create or replace function public.exam_first_choice_stats()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with stats as (
    select
      s.id,
      s.name,
      s.tier,
      s.min_score,
      s.sort_order,
      count(fc.attempt_id)::integer as first_choice_count,
      count(fc.attempt_id) filter (
        where fc.score >= s.min_score
      )::integer as admitted_count
    from public.exam_admission_schools s
    left join public.exam_first_choices fc on fc.school_id = s.id
    group by s.id, s.name, s.tier, s.min_score, s.sort_order
  ),
  ranked as (
    select
      stats.*,
      dense_rank() over (
        order by first_choice_count desc, admitted_count desc
      ) as rank,
      case
        when first_choice_count = 0 then 0
        else round(admitted_count::numeric * 100 / first_choice_count, 1)
      end as success_rate
    from stats
  )
  select jsonb_build_object(
    'ok', true,
    'total_first_choices', coalesce(sum(first_choice_count), 0),
    'total_admitted', coalesce(sum(admitted_count), 0),
    'entries', coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', id,
          'rank', rank,
          'name', name,
          'tier', tier,
          'min_score', min_score,
          'first_choice_count', first_choice_count,
          'admitted_count', admitted_count,
          'success_rate', success_rate
        )
        order by
          first_choice_count desc,
          admitted_count desc,
          min_score desc,
          sort_order
      ),
      '[]'::jsonb
    )
  )
  from ranked;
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
  delete from public.exam_first_choices where nickname_key = v_key;

  return jsonb_build_object('ok', true, 'cleared_admission', v_deleted > 0);
end;
$$;

create or replace function public.clear_first_choice_after_archive()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.exam_first_choices
  where nickname_key = new.nickname_key;
  return new;
end;
$$;

drop trigger if exists exam_attempt_archive_clear_first_choice
  on public.exam_attempt_history;
create trigger exam_attempt_archive_clear_first_choice
after insert on public.exam_attempt_history
for each row execute function public.clear_first_choice_after_archive();

delete from public.exam_first_choices f
where not exists (
  select 1
  from public.exam_attempts e
  where e.attempt_id = f.attempt_id
    and e.nickname_key = f.nickname_key
);

revoke all on function public.exam_record_first_choice(text, text) from public;
revoke all on function public.exam_first_choice_stats() from public;
revoke all on function public.exam_consume_retake(text) from public;
revoke all on function public.clear_first_choice_after_archive() from public;
grant execute on function public.exam_record_first_choice(text, text) to anon, authenticated;
grant execute on function public.exam_first_choice_stats() to anon, authenticated;
grant execute on function public.exam_consume_retake(text) to anon, authenticated;
