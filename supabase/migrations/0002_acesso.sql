-- Motor de cotações — quem pode ler e gravar o quê (RLS)
--
--  anônimo        não lê nem grava nada; só abre uma proposta pelo token.
--  vendedor       lê a configuração, trabalha nas próprias negociações.
--  administrador  vê tudo e é o único que grava na configuração.
--  servidor       (chave de serviço) grava cotações e cria usuários.

-- ---------------------------------------------------------------------------
-- Funções de apoio. security definer para poder ler `perfis` sem recursão no RLS.

create function public.usuario_ativo()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo);
$$;

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.perfis where id = auth.uid() and ativo and papel = 'admin');
$$;

create function public.minha_base()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select base_id from public.perfis where id = auth.uid() and ativo;
$$;

-- ---------------------------------------------------------------------------
-- Permissões de tabela. Explícitas, para não depender do padrão do projeto.

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to authenticated, service_role;

-- Configuração: logado lê; a escrita é liberada na permissão e barrada no RLS
-- para quem não é administrador.
grant select, insert, update, delete on
  public.regionais, public.regional_ufs, public.bases, public.base_regionais,
  public.categorias, public.servicos, public.adicionais, public.adicional_conflitos,
  public.planos, public.plano_regionais, public.plano_servicos, public.plano_adicionais,
  public.tabelas, public.faixas, public.faixa_mensalidades
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Só leitura: listas de veículos e casos são importados; perfis e cotações são
-- gravados pelo servidor.
grant select on
  public.listas_veiculos, public.lista_marcas, public.casos_de_conferencia,
  public.perfis, public.cotacoes
to authenticated;

grant select, insert, update on public.negociacoes to authenticated;
grant select, insert on public.negociacao_eventos to authenticated;

-- ---------------------------------------------------------------------------
-- RLS — configuração

do $$
declare
  t text;
begin
  foreach t in array array[
    'regionais', 'regional_ufs', 'bases', 'base_regionais', 'categorias', 'servicos',
    'adicionais', 'adicional_conflitos', 'planos', 'plano_regionais', 'plano_servicos',
    'plano_adicionais', 'tabelas', 'faixas', 'faixa_mensalidades'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "logado le" on public.%I for select to authenticated using (public.usuario_ativo())', t);
    execute format(
      'create policy "admin inclui" on public.%I for insert to authenticated with check (public.is_admin())', t);
    execute format(
      'create policy "admin altera" on public.%I for update to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format(
      'create policy "admin apaga" on public.%I for delete to authenticated using (public.is_admin())', t);
  end loop;

  foreach t in array array['listas_veiculos', 'lista_marcas', 'casos_de_conferencia']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "logado le" on public.%I for select to authenticated using (public.usuario_ativo())', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS — operação

alter table public.perfis enable row level security;
create policy "ve o proprio perfil ou admin ve todos" on public.perfis
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

alter table public.negociacoes enable row level security;
create policy "vendedor ve as suas, admin ve todas" on public.negociacoes
  for select to authenticated
  using (public.usuario_ativo() and (vendedor_id = auth.uid() or public.is_admin()));
create policy "vendedor cria na propria base" on public.negociacoes
  for insert to authenticated
  with check (
    public.is_admin()
    or (public.usuario_ativo() and vendedor_id = auth.uid() and base_id = public.minha_base())
  );
create policy "vendedor altera as suas, admin altera todas" on public.negociacoes
  for update to authenticated
  using (public.usuario_ativo() and (vendedor_id = auth.uid() or public.is_admin()))
  with check (
    public.is_admin()
    or (public.usuario_ativo() and vendedor_id = auth.uid() and base_id = public.minha_base())
  );

-- Cotações: quem vê a negociação vê as cotações dela. Ninguém grava pela API:
-- o servidor calcula e grava com a chave de serviço, e o gatilho impede alteração.
alter table public.cotacoes enable row level security;
create policy "ve cotacoes das negociacoes que ve" on public.cotacoes
  for select to authenticated
  using (exists (select 1 from public.negociacoes n where n.id = negociacao_id));

alter table public.negociacao_eventos enable row level security;
create policy "ve eventos das negociacoes que ve" on public.negociacao_eventos
  for select to authenticated
  using (exists (select 1 from public.negociacoes n where n.id = negociacao_id));
create policy "registra evento nas negociacoes que ve" on public.negociacao_eventos
  for insert to authenticated
  with check (
    usuario_id = auth.uid()
    and exists (select 1 from public.negociacoes n where n.id = negociacao_id)
  );

-- ---------------------------------------------------------------------------
-- Proposta pública: devolve só o retrato da cotação daquele token.
-- É a única coisa que alguém sem login consegue ler.

create function public.proposta_publica(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'numero', c.numero,
    'data_cotacao', c.data_cotacao,
    'valida_ate', c.valida_ate,
    'criada_em', c.criada_em,
    'retrato', c.retrato
  )
  from public.cotacoes c
  where c.token = p_token
    and c.status = 'ok';
$$;

revoke all on function public.proposta_publica(uuid) from public;
grant execute on function public.proposta_publica(uuid) to anon, authenticated, service_role;
