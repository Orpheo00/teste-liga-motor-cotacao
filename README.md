# Motor Cotação — motor de cotações de proteção veicular

Sistema em que o vendedor emite uma negociação de proteção veicular do começo ao fim: cadastra o
cliente e o veículo, cota os planos com as tabelas de preço, ajusta (plano, adicionais, cupom,
adesão), gera uma cotação numerada que não muda mais, envia a proposta por um link público e
acompanha a negociação no funil. O administrador mantém regionais, bases, serviços, adicionais,
planos, tabelas de preços e usuários na Configuração.

Teste prático Pancore — Desenvolvedor(a) Full Stack Júnior.

- **Como cotar:** [docs/MANUAL.md](docs/MANUAL.md)
- **Decisões e o que ficou de fora:** [docs/OBSERVACOES.md](docs/OBSERVACOES.md)
- **Planejamento:** [docs/PLANEJAMENTO.md](docs/PLANEJAMENTO.md)
- **Regras do teste:** [docs/playbook.md](docs/playbook.md)

"Motor Cotação" é o nome dado ao sistema neste teste. As cores seguem as do site da Liga Proteção
Patrimonial e o símbolo é o SVG recebido para o teste.

## Stack

Next.js 16 (App Router) + React 19 + TypeScript, Tailwind CSS, Supabase (Postgres, Auth e RLS),
Vitest para os testes. Deploy na Vercel.

## Como rodar

Precisa de Node.js 20.9 ou mais novo e de um projeto no [Supabase](https://supabase.com).

1. **Instale as dependências**

   ```bash
   npm install
   ```

2. **Crie as tabelas.** Com a CLI do Supabase, que já vem nas dependências:

   ```bash
   npx supabase login
   npx supabase link --project-ref SEU-PROJETO
   npx supabase db push --remote
   ```

   O `db push` aplica, nesta ordem:

   1. [supabase/migrations/0001_schema.sql](supabase/migrations/0001_schema.sql) — tabelas e gatilhos
   2. [supabase/migrations/0002_acesso.sql](supabase/migrations/0002_acesso.sql) — permissões (RLS) e a função da proposta pública

   Sem a CLI, dá no mesmo abrir o *SQL Editor* do Supabase e rodar o conteúdo dos dois arquivos,
   nessa ordem.

3. **Configure o ambiente.** Copie `.env.example` para `.env.local` e preencha com os dados de
   *Project Settings → API* do Supabase. O `.env.local` não vai para o Git.

   | Variável | O que é |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | endereço do projeto |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave pública (*publishable* ou *anon*); o acesso dela é limitado pelo RLS |
   | `SUPABASE_SERVICE_ROLE_KEY` | chave secreta (*secret* ou *service_role*); só o servidor usa (grava cotações, cria usuários, roda o seed) |
   | `SEED_ADMIN_SENHA`, `SEED_VENDEDOR_SENHA` | senhas dos usuários de teste (em branco, o seed sorteia e mostra) |

4. **Carregue os dados e crie os usuários de teste**

   ```bash
   npm run seed
   ```

   Importa o [data/dados.json](data/dados.json) (regionais, bases, serviços, adicionais, planos,
   tabelas, listas de veículos e casos de conferência) e cria um administrador e um vendedor. Os
   e-mails e as senhas aparecem no terminal. Pode rodar de novo: a configuração volta ao que está
   no arquivo e as negociações e cotações já feitas ficam como estão.

5. **Suba o app**

   ```bash
   npm run dev
   ```

   Abra http://localhost:3000 e entre com um dos usuários criados.

### Publicar na Vercel

Importe o repositório na Vercel e cadastre em *Settings → Environment Variables* as três variáveis
do Supabase (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e
`SUPABASE_SERVICE_ROLE_KEY`). Não há passo de build além do padrão do Next.js. O link da proposta
usa o endereço em que o app está aberto, então não é preciso informar a URL publicada.

No Supabase, deixe o cadastro público desligado (*Authentication → Sign In / Providers → Allow new
users to sign up*): os usuários são criados só pelo administrador, na tela Usuários.

## Conferir os cálculos

```bash
npm test          # motor, os 10 casos de conferência e a ida e volta pelo banco
npm run typecheck
npm run lint
```

- [tests/motor/casos.test.ts](tests/motor/casos.test.ts) roda os 10 casos de conferência do
  `dados.json` e exige cada campo igual, ao centavo.
- [tests/motor/regras.test.ts](tests/motor/regras.test.ts) tem testes por regra (R1 a R25),
  inclusive as que os dados originais não exercitam: base com uma regional só, adesão própria da
  faixa, rastreador, conflito entre adicionais, versão repetida em duas categorias.
- [tests/catalogo/ida-e-volta.test.ts](tests/catalogo/ida-e-volta.test.ts) importa o `dados.json`
  num banco em memória, remonta o catálogo como o app faz e exige o mesmo resultado do motor.

No app, logado como administrador, **Configuração → Conferência** roda os mesmos casos contra o
banco de verdade e mostra campo a campo o que não bate. Na mesma tela dá para colar a entrada de
qualquer outro caso em JSON e ver a resposta do motor.

## Como é organizado

```
src/
  lib/motor/         o cálculo: cotar(entrada, catalogo) -> erro | fora_da_tabela | ok
  lib/catalogo/      lê a configuração do banco e monta o catálogo que o motor consome
  lib/cotacao/       prepara a cotação de uma negociação e monta o retrato gravado
  lib/fipe/          consulta à tabela FIPE (feita pelo servidor, com cache)
  lib/supabase/      clientes do banco: sessão do usuário, público e de serviço
  proxy.ts           barra quem não está logado (só /login e /p/* são públicos)
  app/login/         entrada
  app/(app)/         área logada: início, negociações, cotações e configuração
  app/p/[token]/     proposta pública, sem login
  components/        peças de tela
supabase/migrations/ tabelas, gatilhos e permissões
scripts/             importação do dados.json e usuários de teste
tests/               testes do motor e do catálogo
data/dados.json      os dados do teste
```

O motor é uma função pura: não conhece banco nem tela. Nos testes o catálogo vem do `dados.json`;
no app, do banco. Nenhum preço está no código.

## Segurança

- Sem login só se abre a tela de entrada e uma proposta, pelo link dela. O link usa um código
  aleatório, não o número da cotação.
- As permissões estão no banco (RLS): o vendedor lê a configuração e trabalha só nas negociações
  dele; só o administrador grava na Configuração; quem não está logado não lê tabela nenhuma.
- O preço é sempre calculado no servidor. A cotação é gravada pelo servidor e um gatilho do banco
  impede alterar ou apagar uma cotação gerada.
- A chave de serviço fica só em variável de ambiente do servidor. Nenhuma chave está no código e o
  `.env` está no `.gitignore`.
