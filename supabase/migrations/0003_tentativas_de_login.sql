-- Limite de tentativas de entrada.
--
-- Cada senha errada soma uma falha para o e-mail digitado. Ao chegar no limite
-- (hoje 5, definido no app), o e-mail fica bloqueado por um tempo (hoje 10
-- minutos) e nem a senha certa entra. Vale também para e-mail que não existe,
-- para a tela não revelar quem tem cadastro.
--
-- Só o servidor mexe nesta tabela, com a chave de serviço: sem login e com
-- login de usuário ninguém lê nem grava aqui.

create table public.tentativas_de_login (
  email text primary key,
  falhas integer not null default 0,
  ultima_falha timestamptz not null default now(),
  bloqueado_ate timestamptz
);

alter table public.tentativas_de_login enable row level security;
revoke all on public.tentativas_de_login from public, anon, authenticated;
grant all on public.tentativas_de_login to service_role;

-- Soma uma falha e, no limite, bloqueia. É uma função só, para duas tentativas
-- ao mesmo tempo não escaparem da contagem. Falhas mais velhas que o tempo de
-- espera não contam: a contagem recomeça.
create function public.registrar_falha_de_login(p_email text, p_limite integer, p_minutos integer)
returns public.tentativas_de_login
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.tentativas_de_login;
  v_espera interval := make_interval(mins => p_minutos);
begin
  -- Faxina: registros parados há mais de um dia não servem para nada.
  delete from public.tentativas_de_login where ultima_falha < now() - interval '1 day';

  insert into public.tentativas_de_login as t (email, falhas, ultima_falha)
  values (p_email, 1, now())
  on conflict (email) do update
    set falhas = case when t.ultima_falha < now() - v_espera then 1 else t.falhas + 1 end,
        ultima_falha = now()
  returning * into v;

  if v.falhas >= p_limite then
    update public.tentativas_de_login
      set falhas = 0, bloqueado_ate = now() + v_espera
      where email = p_email
      returning * into v;
  end if;

  return v;
end;
$$;

revoke all on function public.registrar_falha_de_login(text, integer, integer) from public, anon, authenticated;
grant execute on function public.registrar_falha_de_login(text, integer, integer) to service_role;
