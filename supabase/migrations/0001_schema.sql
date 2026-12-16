-- Motor de cotações — tabelas
-- Dinheiro é sempre inteiro, em centavos. Datas são date.
-- Rode este arquivo e depois o 0002_acesso.sql no SQL Editor do Supabase.

-- ---------------------------------------------------------------------------
-- Configuração (editável pelo administrador)

create table public.regionais (
  id   text primary key,
  nome text not null
);

-- A chave é o estado: cada estado pertence a uma regional só (R1).
create table public.regional_ufs (
  uf          text primary key check (uf ~ '^[A-Z]{2}$'),
  regional_id text not null references public.regionais (id) on delete cascade
);

create table public.bases (
  id      text primary key,
  nome    text not null,
  publico text not null default 'interno' check (publico in ('interno', 'externo'))
);

create table public.base_regionais (
  base_id     text not null references public.bases (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  primary key (base_id, regional_id)
);

create table public.categorias (
  id           text primary key,
  nome         text not null,
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  desempate    integer not null
);

create table public.servicos (
  id        text primary key,
  nome      text not null,
  tipo      text not null default 'beneficio' check (tipo in ('assistencia', 'beneficio')),
  descricao text
);

create table public.adicionais (
  id             text primary key,
  nome           text not null,
  preco_centavos integer not null default 0 check (preco_centavos >= 0)
);

create table public.adicional_conflitos (
  adicional_id    text not null references public.adicionais (id) on delete cascade,
  conflita_com_id text not null references public.adicionais (id) on delete cascade,
  primary key (adicional_id, conflita_com_id),
  check (adicional_id <> conflita_com_id)
);

create table public.planos (
  id           text primary key,
  nome         text not null,
  descricao    text,
  tipo_veiculo text not null check (tipo_veiculo in ('carro', 'moto', 'caminhao')),
  ordem        integer not null default 100
);

create table public.plano_regionais (
  plano_id    text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  primary key (plano_id, regional_id)
);

-- Composição do plano em cada regional (R18): serviços, na ordem da lista.
create table public.plano_servicos (
  plano_id    text not null references public.planos (id) on delete cascade,
  regional_id text not null references public.regionais (id) on delete cascade,
  servico_id  text not null references public.servicos (id) on delete cascade,
  detalhe     text,
  posicao     integer not null default 0,
  primary key (plano_id, regional_id, servico_id)
);

-- Adicionais oferecidos pelo plano em cada regional, com o preço dali (R19).
create table public.plano_adicionais (
  plano_id       text not null references public.planos (id) on delete cascade,
  regional_id    text not null references public.regionais (id) on delete cascade,
  adicional_id   text not null references public.adicionais (id) on delete cascade,
  preco_centavos integer not null check (preco_centavos >= 0),
  posicao        integer not null default 0,
  primary key (plano_id, regional_id, adicional_id)
);

-- Listas de veículos: só importadas, sem tela de edição.
create table public.listas_veiculos (
  id   text primary key,
  nome text
);

create table public.lista_marcas (
  id           bigint generated always as identity primary key,
  lista_id     text not null references public.listas_veiculos (id) on delete cascade,
  categoria_id text not null references public.categorias (id),
  marca        text not null,
  marca_norm   text not null,
  ano_minimo   integer,
  versoes      text[] not null default '{}',
  familias     text[] not null default '{}',
  unique (lista_id, categoria_id, marca_norm)
);
create index lista_marcas_marca_norm_idx on public.lista_marcas (marca_norm);

create table public.tabelas (
  id                     text primary key,
  regional_id            text not null references public.regionais (id),
  nome                   text not null,
  vigente_de             date not null,
  vigente_ate            date,
  adesao_padrao_centavos integer not null check (adesao_padrao_centavos >= 0),
  lista_id               text not null references public.listas_veiculos (id),
  check (vigente_ate is null or vigente_ate >= vigente_de)
);

create table public.faixas (
  id                    bigint generated always as identity primary key,
  tabela_id             text not null references public.tabelas (id) on delete cascade,
  categoria_id          text not null references public.categorias (id),
  fipe_de_centavos      bigint not null check (fipe_de_centavos >= 0),
  fipe_ate_centavos     bigint not null,
  adesao_centavos       integer check (adesao_centavos >= 0),
  participacao_tipo     text not null check (participacao_tipo in ('fixa', 'percentual')),
  participacao_centavos integer check (participacao_centavos >= 0),
  participacao_bps      integer check (participacao_bps >= 0),
  cobra_rastreador      boolean not null default false,
  check (fipe_ate_centavos >= fipe_de_centavos),
  check (
    (participacao_tipo = 'fixa' and participacao_centavos is not null)
    or (participacao_tipo = 'percentual' and participacao_bps is not null)
  )
);
create index faixas_tabela_idx on public.faixas (tabela_id, categoria_id, fipe_de_centavos);

create table public.faixa_mensalidades (
  faixa_id bigint not null references public.faixas (id) on delete cascade,
  plano_id text not null references public.planos (id) on delete cascade,
  centavos integer not null check (centavos >= 0),
  primary key (faixa_id, plano_id)
);

-- Casos de conferência do teste (entrada e resultado esperado).
create table public.casos_de_conferencia (
  id       text primary key,
  ordem    integer not null default 0,
  titulo   text not null,
  regras   text[] not null default '{}',
  entrada  jsonb not null,
  esperado jsonb not null
);

-- ---------------------------------------------------------------------------
-- Operação

create table public.perfis (
  id        uuid primary key references auth.users (id) on delete cascade,
  nome      text not null,
  email     text not null,
  whatsapp  text,
  papel     text not null default 'vendedor' check (papel in ('admin', 'vendedor')),
  base_id   text references public.bases (id),
  ativo     boolean not null default true,
  criado_em timestamptz not null default now()
);

create table public.negociacoes (
  id                  uuid primary key default gen_random_uuid(),
  numero              bigint generated always as identity unique,
  cliente_nome        text not null,
  cliente_celular     text not null,
  cliente_email       text,
  veiculo_placa       text,
  veiculo_tipo        text not null check (veiculo_tipo in ('carro', 'moto', 'caminhao')),
  veiculo_marca       text not null,
  veiculo_modelo      text not null,
  veiculo_ano         integer,
  valor_fipe_centavos bigint not null check (valor_fipe_centavos >= 0),
  uf                  text check (uf is null or uf ~ '^[A-Z]{2}$'),
  fipe_codigo         text,
  fipe_referencia     text,
  etapa               text not null default 'novo_lead'
                        check (etapa in ('novo_lead', 'cotacao', 'em_negociacao', 'venda', 'perdida')),
  motivo_perda        text,
  vendedor_id         uuid not null references public.perfis (id),
  base_id             text not null references public.bases (id),
  proposta_enviada_em timestamptz,
  criado_em           timestamptz not null default now(),
  atualizado_em       timestamptz not null default now()
);
create index negociacoes_vendedor_idx on public.negociacoes (vendedor_id, etapa);

-- A cotação é um retrato (R26): tudo o que aparece na proposta fica copiado em
-- `retrato`. As colunas soltas existem só para listar e filtrar.
create table public.cotacoes (
  id                         uuid primary key default gen_random_uuid(),
  numero                     bigint generated always as identity unique,
  token                      uuid not null default gen_random_uuid() unique,
  negociacao_id              uuid not null references public.negociacoes (id),
  status                     text not null check (status in ('ok', 'fora_da_tabela')),
  motivo                     text,
  data_cotacao               date not null,
  valida_ate                 date,
  criada_em                  timestamptz not null default now(),
  criada_por                 uuid not null references public.perfis (id),
  plano_escolhido            text,
  plano_escolhido_nome       text,
  mensalidade_final_centavos integer,
  adesao_final_centavos      integer,
  participacao_centavos      bigint,
  entrada                    jsonb not null,
  retrato                    jsonb not null
);
create index cotacoes_negociacao_idx on public.cotacoes (negociacao_id, criada_em desc);

create table public.negociacao_eventos (
  id            bigint generated always as identity primary key,
  negociacao_id uuid not null references public.negociacoes (id) on delete cascade,
  tipo          text not null
                  check (tipo in ('criada', 'editada', 'cotacao_gerada', 'proposta_enviada', 'etapa_alterada')),
  descricao     text,
  de_etapa      text,
  para_etapa    text,
  cotacao_id    uuid references public.cotacoes (id),
  usuario_id    uuid references public.perfis (id),
  criado_em     timestamptz not null default now()
);
create index negociacao_eventos_idx on public.negociacao_eventos (negociacao_id, criado_em desc);

-- ---------------------------------------------------------------------------
-- Gatilhos

-- Cotação gerada não muda mais, nem pelo servidor.
create function public.impedir_alteracao_de_cotacao()
returns trigger
language plpgsql
as $$
begin
  raise exception 'A cotação é um retrato e não pode ser alterada nem apagada. Gere uma nova.';
end;
$$;

create trigger cotacoes_imutaveis
  before update or delete on public.cotacoes
  for each row execute function public.impedir_alteracao_de_cotacao();

create function public.marcar_atualizacao()
returns trigger
language plpgsql
as $$
begin
  new.atualizado_em := now();
  return new;
end;
$$;

create trigger negociacoes_atualizado_em
  before update on public.negociacoes
  for each row execute function public.marcar_atualizacao();
