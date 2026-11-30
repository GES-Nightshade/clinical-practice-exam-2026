-- 允许已登录且在教师白名单中的账号读取加密题库密钥

create or replace function public.teacher_get_bank_key()
returns text
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_key text;
begin
  if not public.is_exam_teacher() then
    raise exception 'not_authorized';
  end if;

  select bank_key
  into v_key
  from public.exam_gate
  where id = 1;

  if v_key is null or v_key = '' then
    raise exception 'bank_key_not_configured';
  end if;

  return v_key;
end;
$$;

revoke all on function public.teacher_get_bank_key() from public;
grant execute on function public.teacher_get_bank_key() to authenticated;
