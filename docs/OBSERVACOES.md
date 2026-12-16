# Observações da entrega

O que decidi, como li as regras onde o playbook deixava margem, e o que ficou de fora.

## Decisões

**O cálculo é uma função só, e ela lê do banco.** `cotar(entrada, catalogo)` não conhece banco nem
tela. No app, o catálogo é montado a partir das tabelas do Supabase a cada cotação; nos testes, vem
do `dados.json`. Nenhum preço está no código: se o administrador muda uma faixa, a próxima cotação
já usa o valor novo. Um teste importa o `dados.json` num banco em memória e exige que o catálogo
lido de volta dê o mesmo resultado, para garantir que o caminho do banco não muda a conta. (Os
testes automatizados ficam fora do repositório; no app, a tela Conferência faz a mesma checagem.)

**Dinheiro é sempre inteiro, em centavos.** O arredondamento (meio centavo para cima) é feito com
conta de inteiros, sem ponto flutuante.

**A cotação é um retrato.** Ao gerar, tudo o que aparece na proposta é copiado para a cotação:
nomes, serviços já como texto, preços, vendedor. Não existe editar cotação; um gatilho no banco
recusa alteração e exclusão, mesmo vindas do servidor. Mudou algo, gera-se outra, e a mais recente
é a que vale.

**O preço é do servidor.** A tela mostra uma prévia, mas ao gerar o servidor calcula de novo e é
ele quem grava. O navegador não consegue gravar uma cotação nem mandar um preço.

**Proposta por link com código aleatório.** O link público não usa o número da cotação, para
ninguém chegar na proposta de outro cliente trocando um número. Sem login, a única coisa que se lê
do banco é o retrato daquela proposta.

**Fora da tabela é informação, não erro.** A cotação é gravada sem planos, com o motivo em
linguagem de vendedor, e a tela sugere levar a negociação para Perdida com esse motivo.

**O funil anda sozinho quando dá.** Criou: Novo lead. Gerou cotação: Cotação. Enviou a proposta:
Em negociação. Venda e Perdida são manuais; Perdida pede o motivo.

**Cadastro e cotação em duas telas.** Primeiro o cliente e o veículo, depois os planos. Assim a
negociação já existe quando a cotação começa (dá para parar e voltar) e a tela de cotar fica só com
o que importa na conversa com o cliente.

**Data da cotação editável.** O padrão é hoje, no fuso de São Paulo (o servidor roda em UTC). Poder
mudar a data permite reproduzir pela tela um caso de tabela antiga.

**Tela de Conferência.** Roda os casos do `dados.json` contra o banco em produção, com a diferença
campo a campo, e aceita a entrada de qualquer outro caso em JSON.

**Reajuste por tabela nova.** Em vez de editar a tabela em uso, o caminho sugerido é criar outra
copiando a atual, com nova data de início; a anterior é encerrada na véspera.

**Limite de tentativas de entrada.** Cinco senhas erradas seguidas bloqueiam o e-mail por 10
minutos. A contagem é por e-mail e fica no banco, numa tabela que só o servidor acessa, então vale
em qualquer navegador ou aparelho. O efeito colateral é conhecido: quem souber o e-mail de alguém
consegue deixá-lo 10 minutos sem entrar errando a senha de propósito.

**Marca.** "Motor Cotação" é o nome do sistema neste teste e aparece no login, no menu e na
proposta; fica em um arquivo só (`src/lib/marca.ts`). As cores são as do site da Liga Proteção
Patrimonial: laranja `#ffaa00`, amarelo `#ffc100`, marrom `#614948`, escuro `#1e1715` e creme
`#faf1e5`. O símbolo é o SVG recebido para o teste, na cor original. No modo claro o fundo é
branco; no escuro é preto, com os detalhes no laranja. As barras de rolagem acompanham: trilho
claro e barra escura no modo claro, e o inverso no escuro. Os botões cheios usam texto escuro
sobre o laranja, como no site, porque texto branco ali não daria leitura.

**Modo claro e escuro.** O botão fica no menu, na tela de entrada e na proposta. A escolha é
gravada em um cookie, para a página já chegar na cor certa, e no cadastro do usuário, para
acompanhar a pessoa em outro navegador ou aparelho. A impressão da proposta sai sempre no claro.
Verde e vermelho ficam fora da paleta de propósito: são os avisos de sucesso e de erro. O âmbar
dos avisos de atenção é vizinho do laranja da marca; por isso aparece sempre em faixa de aviso,
com ícone e texto.

## Como li as regras

- **Entrada inválida é checada antes de qualquer regra** (data, tipo, valor FIPE, cupom, adesão).
- **O teto é calculado das faixas** (o maior "até" da categoria), não lido do campo pronto, para
  continuar certo quando o administrador cria ou apaga uma faixa.
- **Valor abaixo do teto que não cai em nenhuma faixa** (um buraco criado por edição): fora da
  tabela, sem faixa. A tela de faixas avisa quando há buraco ou sobreposição, e não deixa salvar
  faixas sobrepostas.
- **Duas tabelas vigentes na mesma data para a mesma regional:** vale a de início mais recente.
- **Versão exata ganha de família; entre famílias, a mais longa; empate entre categorias, o menor
  `desempate`.** A tabela antiga do Sudeste tem 94 versões repetidas em mais de uma categoria, e só
  o `desempate` decide nelas.
- **O preço do adicional é o da composição do plano naquela regional**, não o do cadastro do
  adicional. A ordem dos adicionais na cotação é a da composição, não a ordem em que foram marcados.
- **Adicional que o plano não oferece é ignorado.** Adicional ou adesão informados para um plano
  que não apareceu na cotação também.
- **Conflito entre adicionais vale nos dois sentidos**, mesmo cadastrado em um só.
- **A composição do plano é por regional.** O Essencial tem 19 serviços no Sudeste e 21 nas outras.

## O que ficou de fora

- **Tela para editar a lista de veículos** (qual modelo cai em qual categoria) e as categorias.
  Ficam só importadas, como o playbook permite.
- **Recuperação de senha pelo próprio usuário.** Quem troca a senha é o administrador, em Usuários.
- **Apagar negociação.** Uma negociação que não vai adiante é marcada como Perdida, para o
  histórico ficar inteiro.
- **Envio automático da proposta.** O envio é pelo WhatsApp do próprio vendedor (o sistema abre a
  conversa com a mensagem pronta) ou copiando o link. Não há disparo por e-mail nem por API.
- **Aceite da proposta pelo cliente.** O cliente responde pelo WhatsApp; a venda é marcada pelo
  vendedor.

## Dependência externa

A busca de marca, modelo, ano e valor usa a API pública da tabela FIPE
(`fipe.parallelum.com.br`), chamada pelo servidor e com cache de um dia. Ela tem limite de uso. Se
estiver fora do ar ou no limite, os campos abrem para digitação e a cotação segue.

## Uso de IA

O projeto foi construído com o Claude Code. Os commits trazem o Claude como coautor.
