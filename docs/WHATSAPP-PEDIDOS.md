# Pedidos no WhatsApp (aviso automático da Meta)

Cada pedido novo gera duas mensagens automáticas pela API oficial do WhatsApp (Cloud API da Meta):

| Mensagem | Para quem | Quando |
| --- | --- | --- |
| **Aviso de pedido** (`novo_pedido_loja`) | WhatsApp da loja, **(62) 99110-2715** | Todo pedido novo, do site ou do AtendeIA |
| **Confirmação** (`pedido_recebido`) | Cliente | Pedidos feitos pelo site |

O aviso traz número do pedido, cliente, telefone, entrega ou retirada, pagamento (com troco), itens por
copo, total e observações, além de um botão **Abrir painel**. O pedido completo continua no painel e na
comanda impressa.

Quem **envia** é o número novo da loja, conectado à Meta. Ele precisa ser diferente do número que
**recebe** os avisos, porque um número não manda mensagem para si mesmo.

Sem as variáveis abaixo configuradas, nada é enviado e a loja funciona como antes. Uma falha no WhatsApp
nunca atrasa nem cancela o pedido.

**Custo:** a Meta cobra por mensagem entregue. Na tabela de outubro de 2026, cada mensagem de utilidade
para o Brasil custa cerca de R$ 0,035, ou seja, uns R$ 0,07 por pedido com a confirmação ao cliente.

## Passo a passo

### 1. Número novo

- Use um chip que **não esteja no WhatsApp**. Um número conectado à API não funciona no aplicativo comum.
- Ele precisa receber SMS ou ligação para o código de verificação.

### 2. Conectar o número na Meta

1. Acesse [business.facebook.com](https://business.facebook.com) com a conta da empresa.
2. Abra o app **AtendeIA - Atendimento Inteligente** (ou outro app com o produto WhatsApp) e vá em
   **WhatsApp → Configuração da API**.
3. Clique em **Adicionar número de telefone**.
   - **Nome de exibição:** `DNA do Açaí`.
   - **Categoria:** Alimentos e bebidas.
   - Confirme o código recebido no chip.
4. Anote os dois códigos que aparecem nessa tela:
   - **Identificação do número de telefone**, que vai em `WHATSAPP_BUSINESS_PHONE_NUMBER_ID`;
   - **Identificação da conta do WhatsApp Business**, que vai em `WHATSAPP_BUSINESS_ACCOUNT_ID`.
5. Em **WhatsApp Manager → Configurações → Pagamentos**, cadastre um cartão. Sem forma de pagamento, a
   Meta não envia mensagens automáticas.

### 3. Token permanente

1. Vá em **Configurações do negócio → Usuários → Usuários do sistema → Adicionar**, com a função
   **Administrador**.
2. Em **Atribuir ativos**, dê **controle total** do app e da conta do WhatsApp a esse usuário.
3. Clique em **Gerar token**:
   - escolha o app;
   - em validade, marque **Nunca expira**;
   - marque as permissões `whatsapp_business_messaging` e `whatsapp_business_management`.
4. Copie o token. Ele não aparece de novo e não deve ser mandado em chat nem colocado no código.

### 4. Vercel

Em **Vercel → dna-do-acai → Settings → Environment Variables** (Production), adicione:

| Variável | Valor |
| --- | --- |
| `WHATSAPP_BUSINESS_PHONE_NUMBER_ID` | ID do número novo (passo 2) |
| `WHATSAPP_BUSINESS_ACCOUNT_ID` | ID da conta do WhatsApp Business (passo 2) |
| `WHATSAPP_BUSINESS_ACCESS_TOKEN` | Token permanente (passo 3), marcado como **Sensitive** |

Opcionais:

| Variável | Para quê |
| --- | --- |
| `WHATSAPP_STORE_ALERT_PHONE` | Outro número para receber os avisos. Padrão: 5562991102715 |
| `WHATSAPP_CUSTOMER_CONFIRMATION=off` | Desliga a confirmação ao cliente |
| `WHATSAPP_CLOUD_API_VERSION` | Versão da API da Meta. Padrão: v25.0 |

Depois de salvar, faça um novo deploy. As variáveis só valem a partir do próximo deploy.

### 5. Painel da loja

Vá em **/admin → Configurações → Pedidos no WhatsApp**:

1. O cartão mostra **LIGADO**. Se aparecer **DESLIGADO**, ele lista o que falta na Vercel.
2. Clique em **Criar modelos na Meta**. Os dois modelos vão para análise, que normalmente leva de
   minutos a algumas horas. O cartão mostra a situação de cada um: *em análise*, *aprovado* ou *recusado*.
3. Com os dois **aprovados**, clique em **Enviar teste para a loja**. A mensagem chega no
   (62) 99110-2715.
4. Faça um pedido de teste no site com o seu número: a loja recebe o aviso e você recebe a confirmação.

## Respostas dos clientes

O cliente recebe a confirmação vinda do número novo. Se ele responder:

- com o número ligado ao AtendeIA, o atendimento automático responde;
- sem o AtendeIA, ninguém vê a resposta.

Por isso a confirmação já diz para falar com a loja pelo **(62) 99110-2715**.

## Erros comuns (aparecem no painel em português)

| Mensagem | O que fazer |
| --- | --- |
| Token inválido ou expirado | Gere de novo o token permanente (passo 3) |
| Sem permissão de WhatsApp | Refaça o token com as duas permissões |
| Modelo não encontrado ou não aprovado | Aguarde a aprovação ou clique em **Criar modelos na Meta** |
| Destinatário fora da lista de teste | Você está usando o número de teste da Meta. Use o número definitivo |
| Número não registrado | Conclua a verificação do número (passo 2) |

## Onde está no código

- `src/lib/whatsapp/cloud-api.ts`: textos dos modelos, variáveis, envio e erros.
- `src/lib/whatsapp/notify.ts`: dispara os avisos depois que o pedido é gravado.
- `src/app/api/whatsapp/setup/route.ts`: situação, criação dos modelos e teste (só administrador).
- Ligações: `src/app/api/orders/route.ts` (site) e `src/app/api/integrations/atendeia/orders/route.ts`
  (AtendeIA, só o aviso da loja).
- Testes: `tests/whatsapp.test.mjs`, com a API da Meta simulada. Nenhuma mensagem real é enviada.

Para mudar o texto de um modelo já aprovado, crie o modelo com outro nome na Meta e configure
`WHATSAPP_STORE_ALERT_TEMPLATE_NAME` ou `WHATSAPP_ORDER_TEMPLATE_NAME`.
