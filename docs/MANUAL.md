# Como cotar

Do cliente à proposta em cinco passos. Vale para o computador e para o celular.

## 1. Entre no sistema

Abra o endereço do app e entre com o seu e-mail e a sua senha. Você cai no **Início**, com o resumo
do dia: negociações abertas, propostas enviadas hoje e vendas do mês.

Se errar a senha, a tela avisa quantas tentativas restam. Depois de 5 erros seguidos, o e-mail
fica 10 minutos sem poder entrar, mesmo com a senha certa; é só esperar e tentar de novo.

![Tela de entrada](imagens/00-login.png)

![Início, com o resumo do dia](imagens/08-inicio.png)

## 2. Cadastre o cliente e o veículo

No menu, **Negociações → Nova negociação** (ou o botão **Nova negociação** do Início).

1. **Cliente:** nome e celular com DDD. O celular é o WhatsApp para onde a proposta vai. O e-mail é
   opcional.
2. **Veículo:** escolha o tipo (carro, moto ou caminhão) e depois a marca, o modelo e o ano. O
   valor FIPE é preenchido sozinho.
   - Se a busca da FIPE estiver fora do ar, os campos abrem para digitar. Escreva a marca e o
     modelo como aparecem na tabela FIPE.
   - O valor FIPE pode ser corrigido à mão.
3. **Estado onde circula:** é o que define a regional e a tabela de preços.
4. Clique em **Salvar e ver os planos**.

A negociação entra no funil como **Novo lead**.

![Cadastro do cliente e do veículo, com a busca na tabela FIPE](imagens/01-nova-negociacao.png)

## 3. Monte a cotação

A tela **Cotar** mostra os planos lado a lado, já com os preços da tabela vigente.

- No topo aparecem a regional, a tabela, a categoria e a faixa FIPE em que o veículo caiu.
- **Escolher este plano:** marca o plano que o cliente quer. Se você não escolher nenhum, a
  proposta mostra todos para o cliente decidir.
- **Adicionais:** marque dentro de cada plano. O valor entra na mensalidade na hora.
- **Cupom de desconto:** 5%, 10% ou 15%. Desconta só da mensalidade, em todos os planos.
- **Adesão combinada:** no plano escolhido, informe o valor negociado (pode ser zero). Em branco,
  vale a adesão de tabela.
- A **participação em evento**, o **rastreador** e a **validade** (7 dias) aparecem no resumo.

Os valores recalculam a cada ajuste. Quando estiver certo, clique em **Gerar cotação**.

![Tela Cotar com o plano Principal escolhido, um adicional, cupom de 10% e adesão combinada](imagens/02-cotar.png)

A cotação ganha um número e **não muda mais**, mesmo que a tabela de preços mude depois. Para
mudar alguma coisa, gere outra: a mais recente passa a valer. A negociação vai para a etapa
**Cotação**.

### Quando o veículo está fora da tabela

Se o veículo não tem cobertura (acima do teto, mais antigo que o ano mínimo, modelo que não está na
lista), a tela explica o motivo no lugar dos planos. Clique em **Gravar como fora da tabela** para
deixar registrado. Depois, mova a negociação para **Perdida** com esse motivo.

![Veículo acima do teto: a tela explica o motivo e grava como fora da tabela](imagens/06-fora-da-tabela.png)

## 4. Envie a proposta

Depois de gerar, você volta para a negociação. Na cotação mais recente:

- **Enviar no WhatsApp:** abre a conversa com o cliente com a mensagem e o link já escritos. O
  envio fica registrado e a negociação vai para **Em negociação**.
- **Copiar link:** para mandar por outro canal.
- **Abrir proposta:** para ver o que o cliente vai ver.

![Negociação com a cotação gerada e os botões de envio](imagens/03-cotacao-gerada.png)

O cliente abre o link sem precisar de login. A proposta mostra os planos, o que cada um inclui, a
mensalidade, a adesão, a participação, a validade e um botão para falar com você no WhatsApp. Ela
também pode ser impressa ou salva em PDF.

![Proposta que o cliente abre pelo link, sem login](imagens/04-proposta-publica.png)

No celular, a mesma proposta fica assim:

<img src="imagens/05-proposta-no-celular.png" alt="Proposta aberta no celular" width="320">

## 5. Acompanhe no funil

**Negociações → Funil** mostra as negociações por etapa: Novo lead, Cotação, Em negociação, Venda
e Perdida.

- No computador, arraste o cartão para a etapa. No celular, use a lista **Mover** do cartão.
- **Venda** e **Perdida** são marcadas por você. Perdida pede o motivo.
- Clique no cartão para abrir a negociação: dados do cliente e do veículo, as cotações com as
  propostas e o histórico do que aconteceu.

![Funil com as negociações por etapa](imagens/07-funil.png)

Todas as cotações, de todas as negociações, ficam em **Cotações**, com busca e o link da proposta
de cada uma.

![Histórico de cotações](imagens/09-cotacoes.png)

## Modo claro e escuro

O botão **Modo escuro** fica no rodapé do menu (no celular, o ícone de lua na barra de cima). A
escolha fica salva no seu usuário: vale nas próximas vezes e em outros aparelhos em que você
entrar. A proposta do cliente tem o mesmo botão no cabeçalho. No modo claro o fundo é branco; no
escuro, preto.

![Tela Cotar no modo escuro](imagens/12-modo-escuro.png)

## Para o administrador

O menu **Configuração** só aparece para administrador.

| Tela | O que se faz |
|---|---|
| Regionais | nome e os estados de cada regional |
| Bases | as equipes de venda e as regionais que cada uma atende |
| Serviços | o cadastro dos serviços que entram nos planos |
| Adicionais | nome, preço e quais não podem ir juntos |
| Planos | dados do plano e, por regional, os serviços incluídos e os adicionais oferecidos |
| Tabelas de preços | vigência, adesão padrão e, por categoria, as faixas FIPE com participação e mensalidades |
| Usuários | criar, definir perfil e base, desativar, trocar senha |
| Conferência | roda os casos de conferência com a configuração atual |

**Para reajustar preços:** em Tabelas de preços, crie uma **Nova tabela** copiando a atual, com a
data em que começa a valer, e mude os valores nela. A tabela antiga é encerrada na véspera. As
cotações já geradas continuam como estavam.

![Editor de faixas e valores de uma tabela de preços](imagens/10-tabela-de-precos.png)

**Para conferir os cálculos:** a tela **Conferência** roda os casos de conferência com a configuração
que está valendo e mostra, campo a campo, o que não bate. No fim da página dá para colar a entrada
de qualquer outro caso e ver o resultado do motor.

![Conferência com os 10 casos batendo](imagens/11-conferencia.png)
