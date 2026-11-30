-- 临床实践方法学期末考试：Supabase 初始化脚本
-- 在 Supabase Dashboard -> SQL Editor 中整段执行。

create extension if not exists pgcrypto;

create table if not exists public.exam_answer_key (
  question_id smallint primary key,
  answer char(1) not null check (answer in ('A', 'B', 'C', 'D', 'E'))
);

insert into public.exam_answer_key (question_id, answer)
values
  (1, 'B'),
  (2, 'B'),
  (3, 'E'),
  (4, 'C'),
  (5, 'C'),
  (6, 'A'),
  (7, 'E'),
  (8, 'B'),
  (9, 'C'),
  (10, 'E'),
  (11, 'E'),
  (12, 'C'),
  (13, 'D'),
  (14, 'D'),
  (15, 'C'),
  (16, 'D'),
  (17, 'E'),
  (18, 'B'),
  (19, 'C'),
  (20, 'D'),
  (21, 'D'),
  (22, 'B'),
  (23, 'E'),
  (24, 'A'),
  (25, 'C'),
  (26, 'E'),
  (27, 'D'),
  (28, 'D'),
  (29, 'A'),
  (30, 'B'),
  (31, 'C'),
  (32, 'E'),
  (33, 'C'),
  (34, 'E'),
  (35, 'B'),
  (36, 'D'),
  (37, 'C'),
  (38, 'A'),
  (39, 'E'),
  (40, 'C'),
  (41, 'D'),
  (42, 'C'),
  (43, 'E'),
  (44, 'B'),
  (45, 'D'),
  (46, 'B'),
  (47, 'D'),
  (48, 'D'),
  (49, 'C'),
  (50, 'A'),
  (51, 'C'),
  (52, 'B'),
  (53, 'D'),
  (54, 'C'),
  (55, 'B'),
  (56, 'B'),
  (57, 'B'),
  (58, 'B'),
  (59, 'E'),
  (60, 'C'),
  (61, 'B'),
  (62, 'C'),
  (63, 'A'),
  (64, 'B'),
  (65, 'B'),
  (66, 'D'),
  (67, 'D'),
  (68, 'A'),
  (69, 'A'),
  (70, 'E'),
  (71, 'E'),
  (72, 'C'),
  (73, 'D'),
  (74, 'A'),
  (75, 'E'),
  (76, 'D'),
  (77, 'C'),
  (78, 'E'),
  (79, 'A'),
  (80, 'B'),
  (81, 'A'),
  (82, 'D'),
  (83, 'C'),
  (84, 'D'),
  (85, 'B'),
  (86, 'D'),
  (87, 'B'),
  (88, 'A'),
  (89, 'D'),
  (90, 'B'),
  (91, 'C'),
  (92, 'D'),
  (93, 'C'),
  (94, 'D'),
  (95, 'E'),
  (96, 'E'),
  (97, 'E'),
  (98, 'E'),
  (99, 'A')
on conflict (question_id) do update set answer = excluded.answer;

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  attempt_id text not null unique,
  student_id text not null,
  student_key text generated always as (lower(btrim(student_id))) stored unique,
  name text not null,
  college text not null,
  question_ids smallint[] not null,
  answers jsonb not null default '{}'::jsonb,
  correct_count smallint not null default 0 check (correct_count between 0 and 30),
  score numeric(5,1) not null default 0 check (score between 0 and 100),
  status text not null check (status in ('completed', 'invalidated')),
  submit_reason text,
  started_at timestamptz not null,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists exam_attempts_completed_at_idx
  on public.exam_attempts (completed_at desc);

create table if not exists public.exam_teachers (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.exam_answer_key enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_teachers enable row level security;

revoke all on table public.exam_answer_key from anon, authenticated;
revoke all on table public.exam_attempts from anon, authenticated;
revoke all on table public.exam_teachers from anon, authenticated;

create or replace function public.exam_submit(
  p_attempt_id text,
  p_name text,
  p_student_id text,
  p_college text,
  p_question_ids smallint[],
  p_answers jsonb,
  p_status text,
  p_submit_reason text,
  p_started_at timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_id uuid;
  v_correct integer := 0;
  v_score numeric(5,1) := 0;
begin
  p_attempt_id := btrim(coalesce(p_attempt_id, ''));
  p_name := btrim(coalesce(p_name, ''));
  p_student_id := btrim(coalesce(p_student_id, ''));
  p_college := btrim(coalesce(p_college, ''));
  p_status := lower(btrim(coalesce(p_status, '')));
  p_submit_reason := left(btrim(coalesce(p_submit_reason, '')), 200);

  if length(p_attempt_id) < 6 or length(p_attempt_id) > 64 then
    raise exception 'invalid_attempt_id';
  end if;
  if length(p_name) < 1 or length(p_name) > 100 then
    raise exception 'invalid_name';
  end if;
  if length(p_student_id) < 1 or length(p_student_id) > 64 then
    raise exception 'invalid_student_id';
  end if;
  if length(p_college) < 1 or length(p_college) > 100 then
    raise exception 'invalid_college';
  end if;
  if p_status not in ('completed', 'invalidated') then
    raise exception 'invalid_status';
  end if;
  if p_started_at is null then
    raise exception 'invalid_started_at';
  end if;
  if coalesce(array_length(p_question_ids, 1), 0) <> 30 then
    raise exception 'invalid_question_count';
  end if;
  if (
    select count(distinct value)
    from unnest(p_question_ids) as value
  ) <> 30 then
    raise exception 'duplicate_questions';
  end if;
  if jsonb_typeof(coalesce(p_answers, '{}'::jsonb)) <> 'object' then
    raise exception 'invalid_answers';
  end if;

  if p_status = 'completed' then
    select count(*)::integer
    into v_correct
    from jsonb_each_text(coalesce(p_answers, '{}'::jsonb)) as a(key, value)
    join public.exam_answer_key as k
      on k.question_id = case
        when a.key ~ '^[0-9]{1,3}$' then a.key::smallint
        else -1
      end
    where upper(a.value) = k.answer
      and k.question_id = any(p_question_ids);

    v_score := round(v_correct::numeric * 100.0 / 30.0, 1);
  end if;

  insert into public.exam_attempts (
    attempt_id,
    student_id,
    name,
    college,
    question_ids,
    answers,
    correct_count,
    score,
    status,
    submit_reason,
    started_at,
    completed_at
  )
  values (
    p_attempt_id,
    p_student_id,
    p_name,
    p_college,
    p_question_ids,
    coalesce(p_answers, '{}'::jsonb),
    v_correct,
    v_score,
    p_status,
    nullif(p_submit_reason, ''),
    p_started_at,
    now()
  )
  on conflict (student_key) do nothing
  returning id into v_id;

  if v_id is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'already_submitted',
      'message', '该学号已有考试记录，本次未重复上传。'
    );
  end if;

  return jsonb_build_object(
    'ok', true,
    'id', v_id,
    'correct_count', v_correct,
    'score', v_score,
    'status', p_status
  );
exception
  when unique_violation then
    return jsonb_build_object(
      'ok', false,
      'error', 'already_submitted',
      'message', '该学号已有考试记录，本次未重复上传。'
    );
end;
$$;

revoke all on function public.exam_submit(
  text, text, text, text, smallint[], jsonb, text, text, timestamptz
) from public;
grant execute on function public.exam_submit(
  text, text, text, text, smallint[], jsonb, text, text, timestamptz
) to anon, authenticated;

create or replace function public.is_exam_teacher()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.exam_teachers
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_exam_teacher() from public;
grant execute on function public.is_exam_teacher() to authenticated;

grant select, delete on table public.exam_attempts to authenticated;

drop policy if exists "teachers can read attempts" on public.exam_attempts;
create policy "teachers can read attempts"
on public.exam_attempts
for select
to authenticated
using (public.is_exam_teacher());

drop policy if exists "teachers can delete attempts" on public.exam_attempts;
create policy "teachers can delete attempts"
on public.exam_attempts
for delete
to authenticated
using (public.is_exam_teacher());

-- 在这里换成你的教师登录邮箱后，再单独执行下面一行：
-- insert into public.exam_teachers (email)
-- values ('teacher@example.com')
-- on conflict (email) do nothing;
