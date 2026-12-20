-- 第 28 题正确答案改为 C（山川社稷图）
insert into public.exam_answer_key (question_id, answer)
values (28, 'C')
on conflict (question_id) do update set answer = excluded.answer;
