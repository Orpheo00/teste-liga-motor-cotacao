# Planejamento — Motor de cotações

Teste prático Pancore · Desenvolvedor(a) Full Stack Júnior · entrega **quinta, 17/12/2026, 19h**.

Este documento traduz o `playbook.md` e o `dados.json` em um plano de construção: o que o sistema
faz, como é organizado, em que ordem é construído e como cada critério de reprovação é coberto.

---

## 1. O que está sendo pedido

Um sistema em que o vendedor **emite uma negociação de proteção veicular**: cadastra cliente e
veículo, cota os planos com as tabelas reais, ajusta (plano, adicionais, cupom, adesão), gera uma
cotação numerada e imutável, envia uma proposta pública com a marca da seguradora e acompanha a
negociação no funil. O administrador mantém as tabelas na Configuração.

### Critérios de reprovação e como o plano cobre cada um

| Critério | Reprova quando | Como é coberto |
|---|---|---|
| Entrega | falta app, repositório ou manual | Fase 7: deploy na Vercel, repositório público, `docs/MANUAL.md` com telas |
| Abre | link não abre em aba anônima / acesso não entra | Usuários de teste criados pelo seed; teste final em aba anônima |
| Negociação | não vai do cliente à proposta sem travar | Fluxo guiado em uma tela só (Fase 3); FIPE manual como plano B |
| Casos | algum caso não bate ao centavo | Motor puro com testes automáticos dos 10 casos + tela de Conferência rodando no banco real |
| Botões | botão sem ação / tela de mentira | Nenhuma tela entra sem estar ligada ao banco; varredura de botões na Fase 7 |
| Segurança | entra sem login / chave no código | Supabase Auth + RLS + middleware; `.env` fora do Git; chave de serviço só no servidor |
| IA | commits sem Claude ou Codex | Todo commit com `Co-Authored-By: Claude` |

Nota visual (0 a 2 cada): proposta com cara de documento · funciona no celular · telas consistentes
· fluxo pensado para quem vende. Diferencial: marca própria da seguradora.

---

## 2. Decisões de produto

1. **Cotar em dois passos.** Primeiro o cliente e o veículo; depois os planos lado a lado, os
   ajustes e o gerar. A negociação já existe quando a cotação começa (dá para parar e voltar) e os
   valores recalculam a cada ajuste. *(O plano inicial era uma tela só; na construção ficou mais
   claro separar o cadastro da cotação.)*
2. **O cálculo acontece no servidor, sempre lendo o banco.** Nada de preço no código. Se o
   administrador muda uma faixa, a próxima cotação já usa o valor novo.
3. **Cotação é um retrato.** Ao gerar, tudo é copiado para a cotação (nomes, serviços como texto,
   preços). Não há edição: mudou algo, gera-se outra. Uma negociação pode ter várias cotações; a
   mais recente é a vigente.
4. **Fora da tabela não é erro, é informação.** Grava a cotação sem planos com o motivo em
   linguagem de vendedor ("Acima do teto de R$ 150.000,00", "Cobre a partir de 1993") e sugere
   mover a negociação para Perdida com esse motivo.
5. **O funil anda sozinho quando dá.** Criou a negociação: *Novo lead*. Gerou cotação: *Cotação*.
   Enviou a proposta: *Em negociação*. *Venda* e *Perdida* são manuais; Perdida pede o motivo.
6. **Proposta por link com token aleatório**, não pelo número sequencial, para ninguém adivinhar a
   proposta do vizinho. Mostra todos os planos, destaca o escolhido, validade, e um botão de
   WhatsApp para falar com o vendedor. Vencida, avisa e continua mostrando o contato.
7. **Dois perfis.** *Vendedor* (cota e vê as próprias negociações, na base dele) e *Administrador*
   (vê tudo, mexe na Configuração e pode cotar por qualquer base).
8. **Data da cotação editável** (padrão: hoje, fuso de São Paulo). É o que permite reproduzir um
   caso de data antiga, como o P08, pela própria tela.
9. **Tela de Conferência** (Configuração): roda os 10 casos contra o banco em produção e aceita
   colar a entrada de um caso novo em JSON. Quem avalia confere sem depender de digitação.
10. **Marca própria.** **Motor Cotação** ("Seu caminho, protegido"), na paleta "cherry cola",
    com fundos "peach sorbet" no modo claro e preto no modo escuro. Nome fictício; aplicada no
    login, no menu e na proposta. (A primeira versão se chamava Farol, em azul-marinho com âmbar.)

---

## 3. Stack e arquitetura

Stack da vaga: **React / Next.js (App Router) + TypeScript + Supabase (Postgres, Auth, RLS) +
Vercel**. Todo o código é TypeScript, inclusive o motor, o importador de dados e os testes.

O que é instalado, tudo dentro da pasta do projeto (`node_modules`), nada global:

| Pacote | Para quê |
|---|---|
| `next`, `react`, `react-dom`, `typescript` | a aplicação |
| `tailwindcss` | o visual |
| `@supabase/supabase-js`, `@supabase/ssr` | banco e login |
| `zod` | validação das entradas |
| `vitest` | testes do motor |
| `tsx` | rodar o importador do `dados.json` |
| `lucide-react` | ícones |
| `supabase` (CLI, só em desenvolvimento) | aplicar as migrations no banco com `db push` |

Pré-requisitos na máquina: Node.js 20 ou mais novo e Git. O deploy é pela integração da Vercel
com o GitHub e o banco é o Supabase na nuvem; a CLI do Supabase entra como dependência do projeto,
sem instalação global.

```
src/
  lib/motor/        cálculo puro: cotar(entrada, catalogo) -> erro | fora_da_tabela | ok
  lib/catalogo/     lê do Supabase e monta o catálogo que o motor consome
  lib/fipe/         cliente da API FIPE (chamado pelo servidor, com cache)
  app/(app)/        área logada: início, negociações, cotações, configuração
  app/p/[token]/    proposta pública (sem login)
  app/login/
supabase/
  migrations/       schema, RLS, funções
scripts/            importador do dados.json e usuários de teste
tests/              os 10 casos, casos extras por regra e a ida e volta pelo banco
docs/               este plano e o manual de como cotar
```

O motor **não conhece banco nem tela**: recebe a entrada e o catálogo e devolve o resultado. O
mesmo código roda nos testes (catálogo vindo do `dados.json`) e em produção (catálogo vindo do
banco), então teste verde significa produção certa.

---

## 4. Modelo de dados

Dinheiro sempre `integer` em centavos; datas `date`.

**Configuração (editável pelo administrador)**

| Tabela | Conteúdo |
|---|---|
| `regionais`, `regional_ufs` | regional e seus estados; `uf` é chave única (um estado, uma regional) |
| `bases`, `base_regionais` | base e as regionais que atende |
| `categorias` | carro, importado, caminhonete/especial, van, caminhão, moto, com `desempate` |
| `servicos` | nome, tipo, descrição |
| `adicionais`, `adicional_conflitos` | nome, preço de referência e quem conflita com quem |
| `planos`, `plano_regionais` | nome, descrição, tipo de veículo, ordem, regionais atendidas |
| `plano_servicos` | composição por regional: serviço, `detalhe`, posição |
| `plano_adicionais` | adicionais por regional, com o preço daquele plano |
| `tabelas` | regional, vigência, adesão padrão, lista de veículos |
| `faixas`, `faixa_mensalidades` | faixa por categoria (de/até, adesão, participação, rastreador) e mensalidade por plano |
| `listas_veiculos`, `lista_marcas`, `lista_modelos` | só importadas: marca por categoria (com `ano_minimo`) e versões/famílias, já com a coluna normalizada |

**Operação**

| Tabela | Conteúdo |
|---|---|
| `perfis` | usuário: nome, WhatsApp, papel (admin/vendedor), base, ativo |
| `negociacoes` | cliente (nome, celular, e-mail), veículo (placa, tipo, marca, modelo, ano, FIPE, UF), etapa, motivo da perda, vendedor, base |
| `cotacoes` | número sequencial, token público, negociação, status, motivo, data, validade, quem cotou, entrada e **retrato** em JSON, enviada em |
| `negociacao_eventos` | histórico: criação, cotação gerada, proposta enviada, mudança de etapa |

`cotacoes` não tem política de UPDATE/DELETE e tem um gatilho que recusa alteração do retrato:
a imutabilidade (R26) é garantida pelo banco, não pela boa vontade da tela.

---

## 5. O motor de cálculo

Ordem de execução, com o que cada passo devolve quando falha:

| # | Passo | Regras | Falha |
|---|---|---|---|
| 1 | Validar a entrada (tipo, valor FIPE inteiro ≥ 0, cupom 5/10/15, adesão combinada ≥ 0, data) | R22, R23 | erro `entrada_invalida` |
| 2 | Base existe | R3 | erro `base_inexistente` |
| 3 | Regional pelo estado (ou a única regional da base, se não veio estado) | R1, R2 | erro `uf_sem_regional` / `uf_obrigatoria` |
| 4 | Base atende a regional | R3 | erro `regional_fora_da_base` |
| 5 | Tabela vigente na data (pontas inclusas; empate → `vigente_de` mais recente) | R4 | erro `sem_tabela_vigente` |
| 6 | Categoria pela lista da tabela: normaliza, versão exata > família mais longa > menor `desempate`; caminhão vai direto | R5–R8 | fora `nao_coberto` |
| 7 | Ano mínimo da marca na categoria (sem ano, não confere) | R9 | fora `ano_nao_coberto` + ano |
| 8 | Categoria tem faixas na tabela | R10 | fora `sem_faixa` |
| 9 | Valor até o teto (maior `fipe_ate` da categoria) | R11 | fora `acima_do_teto` + teto |
| 10 | Faixa do valor (as duas pontas são da faixa) | R10 | fora `sem_faixa` |
| 11 | Planos com mensalidade na faixa e que atendem a regional, por `ordem` | R12, R13 | erro `sem_plano_na_faixa` / `plano_indisponivel` |
| 12 | Adesão de tabela, participação, rastreador | R14–R17 | — |
| 13 | Serviços e adicionais por plano na regional; conflitos | R18–R21 | erro `adicionais_conflitantes` |
| 14 | Mensalidade final = (tabela + adicionais) × (100 − cupom) ÷ 100 | R20, R22, R24 | — |
| 15 | Adesão combinada por plano; adesão da cotação = a do plano escolhido | R23 | — |
| 16 | Validade = data + 7 dias | R25 | — |

**Arredondamento (R17):** só aritmética de inteiros, meio centavo para cima —
`(2 × numerador + denominador) ÷ (2 × denominador)`, divisão inteira. Nenhum `float` toca em
dinheiro.

### Já conferido antes de começar

Um protótipo descartável dessa sequência, rodado sobre o `dados.json`, reproduziu **os 10 casos de
conferência ao centavo** e os exemplos do playbook (T-Cross → caminhonete, Gol → carro,
1.806,105 → 1.806,11, 238,203 → 238,20). A leitura das regras está validada; a implementação em
TypeScript segue a mesma ordem.

### Armadilhas encontradas nos dados

Bater os 10 casos não basta: a análise roda casos ocultos. Estes pontos não aparecem nos 10, e é
neles que um motor "quase certo" erra.

- **A tabela antiga do Sudeste (18 a 29/09) tem 94 versões repetidas em mais de uma categoria**
  (ex.: Fiat 500 Cult em carro e importado; Pulse Abarth em carro e caminhonete). Só o `desempate`
  decide. Nas tabelas atuais isso não acontece, então nenhum dos 10 casos exercita.
- **Todas as bases atendem as 5 regionais**, todos os `conflita_com` estão vazios, nenhuma faixa
  tem adesão própria nem cobra rastreador. As regras R2, R3, R14, R16 e R21 só aparecem depois de
  uma edição na Configuração — por isso o motor lê o banco e essas regras têm teste próprio.
- **O teto é calculado das faixas**, não lido do campo pronto, para continuar certo se o
  administrador criar ou apagar uma faixa.
- **O preço do adicional é o da composição do plano** (R19), não o do cadastro do adicional.
- **A ordem dos adicionais marcados é a da composição**, não a que o vendedor clicou (P07).
- **O Essencial do Sudeste tem 19 serviços; nas outras regionais, 21.** A composição é por regional.
- **A data é a de São Paulo.** O servidor da Vercel roda em UTC; depois das 21h o dia já virou lá.
- **Marca escrita como a FIPE escreve** ("VW - VolksWagen", "GM - Chevrolet"): a comparação é
  sempre pela forma normalizada, dos dois lados.

### Interpretações assumidas (vão para as observações da entrega)

- Entrada inválida é checada antes de tudo.
- Valor abaixo do teto que não cai em faixa nenhuma (buraco criado por edição): fora da tabela,
  `sem_faixa`. A tela de faixas avisa quando há buraco ou sobreposição.
- Adicional ou adesão informados para um plano que não apareceu: ignorados.
- Conflito entre adicionais vale nos dois sentidos, mesmo cadastrado em um só.

---

## 6. Telas

| Menu | Tela | O que faz |
|---|---|---|
| — | Login | E-mail e senha; marca da seguradora |
| Início | Resumo do dia | Negociações abertas, propostas enviadas, vendas; propostas vencendo; atalho para nova negociação |
| Negociações | Funil | Colunas por etapa; arrastar no desktop, "mover para" no celular; Perdida pede motivo |
| Negociações | Nova negociação | Cliente → veículo (busca FIPE ou digitação manual) → Salvar e ver os planos |
| Negociações | Cotar | Planos lado a lado → adicionais, cupom, adesão → Gerar cotação |
| Negociações | Detalhe | Dados, histórico, cotações da negociação, nova cotação, copiar link, enviar por WhatsApp |
| Cotações | Histórico | Todas as cotações com número, cliente, veículo, status, validade e link da proposta |
| Pública | Proposta `/p/[token]` | Documento com a marca: cliente, veículo, planos, serviços, adesão, participação, validade, vendedor; imprimir/PDF |
| Configuração | Regionais | Nome e estados de cada uma |
| Configuração | Bases | Nome e regionais atendidas |
| Configuração | Serviços | Nome, tipo, descrição |
| Configuração | Adicionais | Nome, preço, conflitos |
| Configuração | Planos | Dados do plano; por regional: serviços (ordem e detalhe) e adicionais com preço |
| Configuração | Tabelas de preços | Vigência, adesão padrão; faixas por categoria com mensalidades; duplicar tabela para nova vigência |
| Configuração | Usuários | Criar, definir perfil e base, ativar/desativar |
| Configuração | Conferência | Roda os 10 casos no banco real; simulador por JSON |

**FIPE:** tipo → marca → modelo → ano, pela API `fipe.parallelum.com.br/api/v2`, chamada pelo
servidor com cache (o limite de uso é por IP). Se a API recusar, os campos abrem para digitação e a
cotação segue. O valor FIPE pode ser corrigido à mão em qualquer caso.

**Celular:** menu vira gaveta, planos empilham em cartões, funil vira lista por etapa, proposta em
coluna única com o botão do WhatsApp fixo no rodapé.

---

## 7. Segurança

- **Login de verdade:** Supabase Auth. Middleware manda para `/login` tudo que não for `/login` ou
  `/p/*`.
- **RLS em todas as tabelas.** Configuração: leitura para logados, escrita só para administrador.
  Negociações e cotações: vendedor vê as dele, administrador vê todas. Anônimo não lê nada.
- **Proposta pública** por uma função do banco que recebe o token e devolve só o retrato daquela
  cotação.
- **Chaves:** `.env.local` fora do Git, `.env.example` no repositório. A chave de serviço do
  Supabase é usada só no servidor (seed e criação de usuários) e nunca tem prefixo `NEXT_PUBLIC_`.
- **Toda escrita é validada no servidor** (Zod) e o papel é conferido de novo na ação, além do RLS.

---

## 8. Fases, prazo e commits

Ordem pensada para que, a qualquer momento, exista algo publicado que não reprova.

| Fase | Entrega | Quando |
|---|---|---|
| 0 | Projeto Next.js, Supabase e Vercel ligados; primeiro deploy | qua 16/12, tarde |
| 1 | Motor completo com os 10 casos e testes extras por regra | qua 16/12, tarde |
| 2 | Schema, RLS, seed do `dados.json`, login, perfis, usuários de teste | qua 16/12, noite |
| 3 | Nova negociação → cotar → ajustar → gerar → proposta pública | qua 16/12, noite |
| 4 | Funil, detalhe da negociação, Início, histórico de cotações | qui 17/12, manhã |
| 5 | Configuração (7 telas) + Conferência | qui 17/12, manhã |
| 6 | Marca, proposta com cara de documento, celular | qui 17/12, início da tarde |
| 7 | Manual com telas, README, observações, checklist em aba anônima | qui 17/12, até 17h |

Folga de duas horas antes das 19h. Se o tempo apertar, a ordem de corte é: histórico de eventos →
arrastar no funil (fica o "mover para") → duplicar tabela. Nada da lista de reprovação é cortável.

### Commits por função

Um commit por função entregue, todos com `Co-Authored-By: Claude`:

```
docs: planejamento do projeto
chore: projeto Next.js + TypeScript + Tailwind
feat(motor): normalização e arredondamento
feat(motor): regional, tabela vigente e categoria do veículo
feat(motor): faixa, teto, planos, adesão e participação
feat(motor): adicionais, cupom, adesão combinada e validade
test(motor): 10 casos de conferência e casos por regra
feat(db): schema e políticas de acesso
feat(db): importador do dados.json
feat(auth): login, perfis e proteção de rotas
feat(fipe): busca de marca, modelo, ano e valor
feat(negociacao): nova negociação com cliente e veículo
feat(cotacao): planos lado a lado e ajustes
feat(cotacao): gerar cotação como retrato imutável
feat(proposta): página pública da proposta
feat(funil): etapas e movimentação
feat(inicio): resumo do dia
feat(cotacoes): histórico
feat(config): regionais e bases
feat(config): serviços e adicionais
feat(config): planos e composição por regional
feat(config): tabelas de preços e faixas
feat(config): usuários
feat(config): conferência dos casos
feat(marca): identidade visual
docs: manual de como cotar e README
```

---

## 9. Riscos

| Risco | Resposta |
|---|---|
| Caso oculto exercita regra que os 10 não cobrem | Teste por regra (R1–R26), inclusive com catálogo editado (base de uma regional, conflito, adesão por faixa) |
| API FIPE bloqueia por excesso de uso | Cache no servidor + digitação manual sempre disponível |
| Prazo curto | Deploy desde a Fase 0; reprovações primeiro, acabamento depois |
| Edição na Configuração quebra o cálculo | Validação de faixas (buraco, sobreposição) e de vigências; Conferência mostra na hora se os casos ainda batem |
| Cotação antiga muda por engano | Retrato em JSON + gatilho no banco |

---

## 10. Checklist de entrega

- [ ] App abre em aba anônima, sem nada instalado
- [ ] Logins de teste entram (um administrador, um vendedor)
- [ ] Repositório público; todos os commits com Claude como coautor
- [ ] Nenhuma chave no código; `.env` fora do Git
- [ ] Sem login, ninguém vê nem muda a Configuração
- [ ] Tabelas carregadas: dá para cotar ao abrir
- [ ] Os 10 casos batem ao centavo (teste automático e tela de Conferência)
- [ ] Do cliente à proposta sem travar; negociação aparece no funil
- [ ] Todo botão faz alguma coisa
- [ ] Proposta abre sem login e funciona no celular
- [ ] README explica como rodar
- [ ] Manual de como cotar no link enviado
- [ ] Observações: o que ficou de fora e as decisões tomadas
