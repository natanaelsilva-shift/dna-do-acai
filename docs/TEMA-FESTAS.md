# Tema de festas (Natal e Ano Novo) e limites anti-spam

## Tema de festas

O tema liga e desliga sozinho pela data de São Paulo. Não altera catálogo,
preços, pedidos, painel nem impressão.

| Período | Tema |
| --- | --- |
| 1º a 25 de dezembro | Natal |
| 26 de dezembro a 6 de janeiro | Ano Novo (Réveillon) |
| Resto do ano | Loja normal |

O que muda na loja durante o tema:

- pisca-pisca na borda do header, gorro (Natal) ou estrela (Ano Novo) no logo;
- neve suave (Natal) ou confete dourado (Ano Novo) no topo, na vitrine de festas e
  no convite final. Fica desligado com "reduzir movimento", economia de dados ou
  aparelho fraco;
- selo e frase da temporada no topo da página;
- seção **Natal com açaí? Combina.** / **2027 começa gelado.** com contagem
  regressiva e três sugestões ligadas a produtos do catálogo (Combo Triplo
  Supremo, DNA Extra Supremo 700ml e Combo Supremo DNA). Preço, regras e botão
  vêm do catálogo publicado: se um produto for desativado no painel, a sugestão
  some;
- atalho no menu e nas categorias, contagem ao lado de "Loja aberta", títulos
  dos favoritos e dos combos, convite final, rodapé e mensagem de pedido enviado;
- título e descrição de compartilhamento (prévia do link no WhatsApp).

### Ver antes de publicar

- `/?festas=natal` mostra o tema de Natal;
- `/?festas=ano-novo` mostra o tema de Ano Novo;
- `/?festas=off` mostra a loja sem tema.

### Ajustar

Tudo fica em `src/data/seasonal.ts`:

- `SEASONAL_THEME_ENABLED = false` desliga o tema antes da hora;
- os textos de cada tema estão em `buildSeason`;
- `ideas` define as sugestões pelo ID do produto no catálogo;
- `holidayNotice` mostra um aviso de funcionamento nas datas especiais (fica
  escondido enquanto for `null`). Exemplo: `"Dias 24 e 31 abrimos das 14h às 20h."`

O visual (pisca-pisca, fundo da seção, contagem e laço) está no fim de
`src/app/globals.css`, na seção "Tema de festas".

## Limites anti-spam em `POST /api/orders`

Evitam pedidos em massa (e comandas impressas em massa):

1. **Por IP:** 20 tentativas a cada 10 minutos, em memória. Fica folgado porque
   clientes de operadora móvel podem dividir o mesmo IP.
2. **Por telefone:** 5 pedidos a cada 15 minutos, consultado no banco (vale para
   todas as instâncias da Vercel). Compara só os dígitos: "(62) 99999-9999" e
   "5562999999999" contam como o mesmo cliente.

Ao passar do limite, o cliente vê: "Recebemos muitos pedidos em poucos minutos.
Aguarde um pouco ou fale com a gente pelo WhatsApp." (HTTP 429 com `Retry-After`).
Se a consulta ao banco falhar, o pedido segue normalmente. Pedidos do WhatsApp
(AtendeIA) não passam por esses limites.

Para mudar os números, configure na Vercel `DNA_ORDER_IP_LIMIT` e
`DNA_ORDER_PHONE_LIMIT`. O teste de integração usa limites altos porque cria
dezenas de pedidos do mesmo telefone.

## Outras melhorias desta etapa

- Cabeçalhos de segurança em todas as rotas: `X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy` e `Permissions-Policy`.
- Dependências com versão fixa no `package.json` (antes estavam em `latest`),
  iguais às do `package-lock.json`: nenhuma versão instalada mudou.
- Novos testes: `tests/seasonal.test.mjs` e `tests/rate-limit.test.mjs`.
