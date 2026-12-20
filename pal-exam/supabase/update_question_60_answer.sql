-- 第 60 题正确答案改为 D（岐）
insert into public.exam_answer_key (question_id, answer)
values (60, 'D')
on conflict (question_id) do update set answer = excluded.answer;
