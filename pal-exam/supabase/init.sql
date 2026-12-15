-- 全国籼米统一招生考试：Supabase 初始化脚本
-- 在 Supabase Dashboard -> SQL Editor 中整段执行。

create extension if not exists pgcrypto;

create table if not exists public.exam_answer_key (
  question_id smallint primary key,
  answer char(1) not null check (answer in ('A', 'B', 'C', 'D'))
);

insert into public.exam_answer_key (question_id, answer)
values
  (1, 'A'),
  (2, 'C'),
  (3, 'B'),
  (4, 'C'),
  (5, 'A'),
  (6, 'D'),
  (7, 'C'),
  (8, 'D'),
  (9, 'A'),
  (10, 'D'),
  (11, 'B'),
  (12, 'C'),
  (13, 'D'),
  (14, 'C'),
  (15, 'C'),
  (16, 'A'),
  (17, 'A'),
  (18, 'B'),
  (19, 'B'),
  (20, 'B'),
  (21, 'C'),
  (22, 'D'),
  (23, 'B'),
  (24, 'C'),
  (25, 'C'),
  (26, 'D'),
  (27, 'A'),
  (28, 'B'),
  (29, 'C'),
  (30, 'D'),
  (31, 'A'),
  (32, 'A'),
  (33, 'A'),
  (34, 'B'),
  (35, 'B'),
  (36, 'A'),
  (37, 'D'),
  (38, 'A'),
  (39, 'A'),
  (40, 'A'),
  (41, 'A'),
  (42, 'D'),
  (43, 'D'),
  (44, 'B'),
  (45, 'D'),
  (46, 'A'),
  (47, 'C'),
  (48, 'B'),
  (49, 'B'),
  (50, 'C'),
  (51, 'A'),
  (52, 'D'),
  (53, 'A'),
  (54, 'C'),
  (55, 'B'),
  (56, 'C'),
  (57, 'B'),
  (58, 'B'),
  (59, 'A'),
  (60, 'A'),
  (61, 'A'),
  (62, 'B'),
  (63, 'A'),
  (64, 'A'),
  (65, 'B'),
  (66, 'B'),
  (67, 'D'),
  (68, 'C'),
  (69, 'C'),
  (70, 'B'),
  (71, 'C'),
  (72, 'B'),
  (73, 'A'),
  (74, 'D'),
  (75, 'D'),
  (76, 'C'),
  (77, 'C'),
  (78, 'D'),
  (79, 'D'),
  (80, 'B'),
  (81, 'B'),
  (82, 'D'),
  (83, 'B'),
  (84, 'A'),
  (85, 'C'),
  (86, 'B'),
  (87, 'D'),
  (88, 'D'),
  (89, 'C'),
  (90, 'B'),
  (91, 'B'),
  (92, 'A'),
  (93, 'C'),
  (94, 'D'),
  (95, 'C'),
  (96, 'D'),
  (97, 'B'),
  (98, 'C'),
  (99, 'B'),
  (100, 'A')
on conflict (question_id) do update set answer = excluded.answer;

create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  attempt_id text not null unique,
  nickname text not null,
  nickname_key text generated always as (lower(btrim(nickname))) stored unique,
  province text not null default '散修',
  question_ids smallint[] not null,
  answers jsonb not null default '{}'::jsonb,
  correct_count smallint not null default 0 check (correct_count between 0 and 100),
  score numeric(5,1) not null default 0 check (score between 0 and 100),
  status text not null check (status in ('completed', 'invalidated')),
  submit_reason text,
  started_at timestamptz not null,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists exam_attempts_completed_at_idx
  on public.exam_attempts (completed_at desc);

alter table public.exam_attempts
  add column if not exists province text not null default '散修';

create table if not exists public.exam_attempt_history (
  history_id uuid primary key default gen_random_uuid(),
  id uuid not null,
  attempt_id text not null,
  nickname text not null,
  nickname_key text not null,
  province text not null default '散修',
  question_ids smallint[] not null,
  answers jsonb not null,
  correct_count smallint not null,
  score numeric(5,1) not null,
  status text not null,
  submit_reason text,
  started_at timestamptz not null,
  completed_at timestamptz not null,
  created_at timestamptz not null,
  archived_at timestamptz not null default now()
);

create table if not exists public.exam_retake_permissions (
  nickname_key text primary key,
  nickname text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.exam_gate (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default false,
  open_until timestamptz,
  bank_key text not null,
  updated_at timestamptz not null default now()
);

insert into public.exam_gate (id, enabled, open_until, bank_key)
values (1, false, null, 'XJ-2026-NATIONAL-RICE-7K3Q-9M2X')
on conflict (id) do update
set bank_key = excluded.bank_key, updated_at = now();

create table if not exists public.exam_teachers (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.exam_attempt_history
  add column if not exists province text not null default '散修';

create table if not exists public.exam_feedback (
  id uuid primary key default gen_random_uuid(),
  attempt_id text not null unique,
  nickname text not null,
  province text not null default '散修',
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.exam_answer_key enable row level security;
alter table public.exam_attempts enable row level security;
alter table public.exam_attempt_history enable row level security;
alter table public.exam_retake_permissions enable row level security;
alter table public.exam_gate enable row level security;
alter table public.exam_teachers enable row level security;
alter table public.exam_feedback enable row level security;

revoke all on table public.exam_answer_key from anon, authenticated;
revoke all on table public.exam_attempts from anon, authenticated;
revoke all on table public.exam_attempt_history from anon, authenticated;
revoke all on table public.exam_retake_permissions from anon, authenticated;
revoke all on table public.exam_gate from anon, authenticated;
revoke all on table public.exam_teachers from anon, authenticated;
revoke all on table public.exam_feedback from anon, authenticated;

create or replace function public.normalize_exam_nickname(p_value text)
returns text
language sql
immutable
set search_path = public, pg_temp
as $$
  select lower(btrim(regexp_replace(coalesce(p_value, ''), '\s+', ' ', 'g')));
$$;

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
  if v_gate.id is null or not v_gate.enabled or v_gate.open_until is null or v_gate.open_until <= now() then
    return jsonb_build_object(
      'ok', false,
      'error', 'gate_closed',
      'message', '考试当前未开放，请联系发布人。'
    );
  end if;

  return jsonb_build_object('ok', true, 'bank_key', v_gate.bank_key);
end;
$$;

drop function if exists public.exam_submit_v2(
  text, text, smallint[], jsonb, text, text, timestamptz
);

create or replace function public.exam_submit_v2(
  p_attempt_id text,
  p_nickname text,
  p_province text,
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
  v_key text := public.normalize_exam_nickname(p_nickname);
begin
  p_attempt_id := btrim(coalesce(p_attempt_id, ''));
  p_nickname := btrim(coalesce(p_nickname, ''));
  p_province := btrim(coalesce(nullif(p_province, ''), '散修'));
  p_status := lower(btrim(coalesce(p_status, '')));
  p_submit_reason := left(btrim(coalesce(p_submit_reason, '')), 200);

  if length(p_attempt_id) < 6 or length(p_attempt_id) > 64 then
    raise exception 'invalid_attempt_id';
  end if;
  if length(p_nickname) < 2 or length(p_nickname) > 24 then
    raise exception 'invalid_nickname';
  end if;
  if p_province not in (
    '散修', '北京', '天津', '河北', '山西', '内蒙古', '辽宁', '吉林',
    '黑龙江', '上海', '江苏', '浙江', '安徽', '福建', '江西', '山东',
    '河南', '湖北', '湖南', '广东', '广西', '海南', '重庆', '四川',
    '贵州', '云南', '西藏', '陕西', '甘肃', '青海', '宁夏', '新疆',
    '香港', '澳门', '台湾'
  ) then
    raise exception 'invalid_province';
  end if;
  if p_status not in ('completed', 'invalidated') then
    raise exception 'invalid_status';
  end if;
  if p_started_at is null then
    raise exception 'invalid_started_at';
  end if;
  if coalesce(array_length(p_question_ids, 1), 0) <> 100 then
    raise exception 'invalid_question_count';
  end if;
  if (select count(distinct value) from unnest(p_question_ids) as value) <> 100 then
    raise exception 'duplicate_questions';
  end if;
  if exists (select 1 from unnest(p_question_ids) as value where value < 1 or value > 100) then
    raise exception 'invalid_question_id';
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
    v_score := v_correct;
  end if;

  insert into public.exam_attempts (
    attempt_id, nickname, province, question_ids, answers, correct_count, score,
    status, submit_reason, started_at, completed_at
  )
  values (
    p_attempt_id, p_nickname, p_province, p_question_ids, coalesce(p_answers, '{}'::jsonb),
    v_correct, v_score, p_status, nullif(p_submit_reason, ''), p_started_at, now()
  )
  on conflict (nickname_key) do nothing
  returning id into v_id;

  if v_id is null then
    return jsonb_build_object(
      'ok', false,
      'error', 'already_submitted',
      'message', '该昵称已有考试记录，本次未重复上传。'
    );
  end if;

  delete from public.exam_retake_permissions where nickname_key = v_key;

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
      'message', '该昵称已有考试记录，本次未重复上传。'
    );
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
      select 1
      from public.exam_retake_permissions
      where nickname_key = public.normalize_exam_nickname(p_nickname)
    )
  );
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
  if p_duration_minutes < 5 or p_duration_minutes > 240 then
    return jsonb_build_object('ok', false, 'message', '开放时长须为 5—240 分钟。');
  end if;

  update public.exam_gate
  set enabled = true,
      open_until = now() + make_interval(mins => p_duration_minutes),
      updated_at = now()
  where id = 1;

  return jsonb_build_object('ok', true, 'close_at', (select open_until from public.exam_gate where id = 1));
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
  set enabled = false, open_until = null, updated_at = now()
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
    'open', enabled and open_until is not null and open_until > now(),
    'close_at', open_until
  )
  from public.exam_gate
  where id = 1;
$$;

create or replace function public.teacher_list_exam_attempts()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', id,
        'attempt_id', attempt_id,
        'nickname', nickname,
        'province', province,
        'question_ids', question_ids,
        'answers', answers,
        'correct_count', correct_count,
        'score', score,
        'status', status,
        'submit_reason', submit_reason,
        'started_at', started_at,
        'completed_at', completed_at
      )
      order by completed_at desc
    ),
    '[]'::jsonb
  )
  from public.exam_attempts;
$$;

create or replace function public.teacher_list_exam_feedback()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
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
  from public.exam_feedback;
$$;

create or replace function public.exam_leaderboard(
  p_nickname text,
  p_limit integer default 20
)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with ranked as (
    select
      id,
      nickname,
      nickname_key,
      score,
      correct_count,
      completed_at,
      row_number() over (
        order by score desc, correct_count desc, completed_at asc, id asc
      )::integer as rank
    from public.exam_attempts
    where status = 'completed'
  ),
  me as (
    select rank, score, correct_count
    from ranked
    where nickname_key = public.normalize_exam_nickname(p_nickname)
  )
  select jsonb_build_object(
    'ok', true,
    'my_rank', (select rank from me),
    'my_score', (select score from me),
    'my_correct_count', (select correct_count from me),
    'total_participants', (select count(*) from ranked),
    'entries', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'rank', rank,
          'nickname', nickname,
          'score', score,
          'correct_count', correct_count,
          'completed_at', completed_at,
          'is_me', nickname_key = public.normalize_exam_nickname(p_nickname)
        )
        order by rank
      )
      from ranked
      where rank <= greatest(1, least(100, coalesce(p_limit, 20)))
    ), '[]'::jsonb)
  );
$$;

create or replace function public.exam_province_stats()
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  with grouped as (
    select
      province,
      count(*)::integer as participants,
      round(avg(score), 1) as average_score,
      max(score) as highest_score
    from public.exam_attempts
    where status = 'completed'
    group by province
  )
  select jsonb_build_object(
    'ok', true,
    'entries', coalesce(
      jsonb_agg(
        jsonb_build_object(
          'province', province,
          'participants', participants,
          'average_score', average_score,
          'highest_score', highest_score
        )
        order by average_score desc, participants desc, highest_score desc, province
      ),
      '[]'::jsonb
    )
  )
  from grouped;
$$;

create or replace function public.exam_submit_feedback(
  p_attempt_id text,
  p_nickname text,
  p_province text,
  p_content text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_nickname_key text := public.normalize_exam_nickname(p_nickname);
  v_content text := left(btrim(coalesce(p_content, '')), 1000);
begin
  if length(v_content) < 1 then
    return jsonb_build_object('ok', false, 'message', '反馈内容不能为空。');
  end if;
  if not exists (
    select 1
    from public.exam_attempts
    where attempt_id = p_attempt_id
      and nickname_key = v_nickname_key
      and status = 'completed'
  ) then
    return jsonb_build_object('ok', false, 'message', '未找到对应的有效考试记录。');
  end if;

  insert into public.exam_feedback (
    attempt_id, nickname, province, content
  )
  values (
    p_attempt_id,
    btrim(coalesce(p_nickname, '')),
    btrim(coalesce(nullif(p_province, ''), '散修')),
    v_content
  )
  on conflict (attempt_id) do update
  set content = excluded.content,
      nickname = excluded.nickname,
      province = excluded.province,
      updated_at = now();

  return jsonb_build_object('ok', true, 'message', '反馈已提交。');
end;
$$;

revoke all on function public.normalize_exam_nickname(text) from public;
revoke all on function public.is_exam_teacher() from public;
revoke all on function public.exam_gate_check(text) from public;
revoke all on function public.exam_submit_v2(text, text, text, smallint[], jsonb, text, text, timestamptz) from public;
revoke all on function public.exam_retake_status(text) from public;
revoke all on function public.teacher_allow_retake(text) from public;
revoke all on function public.teacher_open_exam_gate(integer) from public;
revoke all on function public.teacher_close_exam_gate() from public;
revoke all on function public.teacher_get_exam_gate() from public;
revoke all on function public.teacher_list_exam_attempts() from public;
revoke all on function public.teacher_list_exam_feedback() from public;
revoke all on function public.exam_leaderboard(text, integer) from public;
revoke all on function public.exam_province_stats() from public;
revoke all on function public.exam_submit_feedback(text, text, text, text) from public;

grant execute on function public.is_exam_teacher() to authenticated;
grant execute on function public.exam_gate_check(text) to anon, authenticated;
grant execute on function public.exam_submit_v2(text, text, text, smallint[], jsonb, text, text, timestamptz) to anon, authenticated;
grant execute on function public.exam_retake_status(text) to anon, authenticated;
grant execute on function public.teacher_allow_retake(text) to anon, authenticated;
grant execute on function public.teacher_open_exam_gate(integer) to anon, authenticated;
grant execute on function public.teacher_close_exam_gate() to anon, authenticated;
grant execute on function public.teacher_get_exam_gate() to anon, authenticated;
grant execute on function public.teacher_list_exam_attempts() to anon, authenticated;
grant execute on function public.teacher_list_exam_feedback() to anon, authenticated;
grant execute on function public.exam_leaderboard(text, integer) to anon, authenticated;
grant execute on function public.exam_province_stats() to anon, authenticated;
grant execute on function public.exam_submit_feedback(text, text, text, text) to anon, authenticated;

grant select on table public.exam_attempts to authenticated;
grant select on table public.exam_attempt_history to authenticated;

drop policy if exists "teachers can read attempts" on public.exam_attempts;
create policy "teachers can read attempts"
on public.exam_attempts
for select
to authenticated
using (public.is_exam_teacher());

drop policy if exists "teachers can read history" on public.exam_attempt_history;
create policy "teachers can read history"
on public.exam_attempt_history
for select
to authenticated
using (public.is_exam_teacher());

-- 部署后，把教师邮箱加入白名单（修改邮箱后单独执行）：
-- insert into public.exam_teachers (email)
-- values ('teacher@example.com')
-- on conflict (email) do nothing;
