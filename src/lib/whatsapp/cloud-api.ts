// Envio de mensagens pela API oficial do WhatsApp (Cloud API da Meta).
// Sem dependências do Next: usado pelas rotas e pelos testes.
//
// Fluxo: um número da loja conectado à Meta (WHATSAPP_BUSINESS_PHONE_NUMBER_ID)
// envia modelos aprovados ("templates"):
//   - novo_pedido_loja → aviso de pedido novo para o WhatsApp da loja
//   - pedido_recebido  → confirmação para o cliente
// Sem as variáveis configuradas, nada é enviado e a loja funciona como antes.

import type { CreateOrderPayload, OrderItem } from "@/data/orders";
import { WHATSAPP_BUSINESS_PHONE_NUMBER } from "@/data/orders";

export const DEFAULT_WHATSAPP_API_VERSION = "v25.0";
const SITE_URL = "https://dnadoacai.com.br";

export type WhatsAppCloudConfig = {
  apiVersion: string;
  phoneNumberId: string;
  businessAccountId: string;
  accessToken: string;
  language: string;
  storeAlertPhone: string;
  storeAlertTemplate: string;
  customerTemplate: string;
  customerConfirmation: boolean;
  siteUrl: string;
};

const env = (name: string) => process.env[name]?.trim() ?? "";

export function getWhatsAppCloudConfig(): WhatsAppCloudConfig {
  return {
    apiVersion: env("WHATSAPP_CLOUD_API_VERSION") || DEFAULT_WHATSAPP_API_VERSION,
    phoneNumberId: env("WHATSAPP_BUSINESS_PHONE_NUMBER_ID"),
    businessAccountId: env("WHATSAPP_BUSINESS_ACCOUNT_ID"),
    accessToken: env("WHATSAPP_BUSINESS_ACCESS_TOKEN"),
    language: env("WHATSAPP_TEMPLATE_LANGUAGE") || "pt_BR",
    storeAlertPhone: toWhatsAppNumber(env("WHATSAPP_STORE_ALERT_PHONE") || WHATSAPP_BUSINESS_PHONE_NUMBER) ?? "",
    storeAlertTemplate: env("WHATSAPP_STORE_ALERT_TEMPLATE_NAME") || "novo_pedido_loja",
    customerTemplate: env("WHATSAPP_ORDER_TEMPLATE_NAME") || "pedido_recebido",
    customerConfirmation: env("WHATSAPP_CUSTOMER_CONFIRMATION").toLowerCase() !== "off",
    siteUrl: (env("NEXT_PUBLIC_SITE_URL") || SITE_URL).replace(/\/+$/, ""),
  };
}

/** Variáveis que faltam para enviar mensagens (vazio = pronto). */
export function missingSendSettings(config: WhatsAppCloudConfig) {
  return [
    !config.phoneNumberId && "WHATSAPP_BUSINESS_PHONE_NUMBER_ID",
    !config.accessToken && "WHATSAPP_BUSINESS_ACCESS_TOKEN",
    !config.storeAlertPhone && "WHATSAPP_STORE_ALERT_PHONE",
  ].filter((name): name is string => Boolean(name));
}

// ---------------------------------------------------------------------------
// Formatação

/** Número no formato do WhatsApp (55 + DDD + número) ou null se inválido. */
export function toWhatsAppNumber(phone: string) {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  return null;
}

/** "(62) 99999-9999" a partir de qualquer formato brasileiro. */
export function formatPhoneBR(phone: string) {
  const digits = phone.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return phone.trim();
}

export const formatOrderNumber = (orderNumber: number) => `#${String(orderNumber).padStart(4, "0")}`;

const formatMoney = (cents: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100).replace(/\s/g, " ");

/**
 * A Meta recusa variáveis com quebra de linha, tabulação ou mais de 4 espaços
 * seguidos, e variáveis vazias. Também limita o tamanho.
 */
export function templateParam(value: string, max = 200) {
  const clean = value.replace(/[\r\n\t]+/g, " · ").replace(/\s{2,}/g, " ").replace(/^[\s·]+|[\s·]+$/g, "");
  if (!clean) return "-";
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/** "1x Combo Supremo DNA (1º copo: Banana, Morango / 2º copo: Paçoca)". */
export function describeItem(item: OrderItem) {
  const cups = new Map<string, string[]>();
  for (const line of item.customization ?? []) {
    if (/colher/i.test(line.groupTitle)) continue;
    const match = /^(\d+º\s*copo)[^-]*-\s*(.+)$/i.exec(line.groupTitle);
    const cup = match ? match[1].toLowerCase() : "";
    const group = (match ? match[2] : line.groupTitle).trim();
    const text = /complementos grátis/i.test(group) ? line.options : `${group}: ${line.options}`;
    cups.set(cup, [...(cups.get(cup) ?? []), text]);
  }
  const detail = [...cups]
    .map(([cup, texts]) => (cup ? `${cup}: ${texts.join(", ")}` : texts.join(", ")))
    .join(" / ");
  return `${item.quantity}x ${item.name}${detail ? ` (${detail})` : ""}`;
}

/** Itens em uma linha, cortando com "+N itens" quando passar do limite. */
export function describeItems(items: OrderItem[], max = 420) {
  const parts = items.map(describeItem);
  let text = parts.join(" • ");
  for (let shown = parts.length - 1; text.length > max && shown > 0; shown--) {
    text = `${parts.slice(0, shown).join(" • ")} • +${parts.length - shown} ${parts.length - shown === 1 ? "item" : "itens"} (veja no painel)`;
  }
  return templateParam(text, max);
}

function describePayment(order: CreateOrderPayload) {
  const change = order.paymentMethod === "cash" && order.changeFor ? ` (troco para R$ ${order.changeFor})` : "";
  return `${order.paymentLabel}${change}`;
}

function describeDelivery(order: CreateOrderPayload) {
  if (order.deliveryMethod === "pickup") return "Retirada na loja";
  const place = [order.address, order.neighborhood].filter(Boolean).join(", ");
  return `${place || "Endereço no painel"} (taxa a combinar)`;
}

// ---------------------------------------------------------------------------
// Modelos (texto enviado para aprovação da Meta e variáveis de cada envio)

export type OrderChannel = "site" | "whatsapp";

export type TemplateDefinition = {
  name: string;
  body: string;
  example: string[];
  button?: { text: string; url: string };
};

export function storeAlertTemplate(config: WhatsAppCloudConfig): TemplateDefinition {
  return {
    name: config.storeAlertTemplate,
    body: [
      "🛎️ Novo pedido {{1}} na DNA do Açaí.",
      "",
      "Cliente: {{2}}",
      "Telefone: {{3}}",
      "Entrega: {{4}}",
      "Pagamento: {{5}}",
      "Itens: {{6}}",
      "Total dos itens: {{7}}",
      "Observações: {{8}}",
      "",
      "Abra o painel da loja para aceitar e acompanhar o pedido.",
    ].join("\n"),
    example: [
      "#0042 pelo site",
      "Maria Souza",
      "(62) 99999-9999",
      "Rua das Flores, 120, Centro (taxa a combinar)",
      "Pix",
      "1x DNA Supremo (500ml) (Banana, Morango, Granola) • 1x Copo de Açaí Puro (300ml)",
      "R$ 34,98",
      "Caprichar no leite condensado",
    ],
    button: { text: "Abrir painel", url: `${config.siteUrl}/admin/pedidos` },
  };
}

export function customerTemplate(config: WhatsAppCloudConfig): TemplateDefinition {
  return {
    name: config.customerTemplate,
    body: [
      "Oi, {{1}}! Recebemos seu pedido {{2}} na DNA do Açaí. 💜",
      "",
      "Total dos itens: {{3}}",
      "Forma de entrega: {{4}}",
      "Pagamento: {{5}}",
      "",
      "A loja já foi avisada e logo começa a preparar. Dúvidas? Fale com a loja pelo {{6}}. Obrigado pela preferência!",
    ].join("\n"),
    example: ["Maria", "#0042", "R$ 34,98", "Entrega no endereço informado, taxa a combinar", "Pix", "(62) 99110-2715"],
  };
}

const HYDRATED_LIMIT = 1000; // A Meta recusa mensagens de modelo acima de 1024 caracteres.

function fitBody(body: string, params: string[], shrinkIndex: number) {
  const hydrate = () => params.reduce((text, value, index) => text.replace(`{{${index + 1}}}`, value), body);
  while (hydrate().length > HYDRATED_LIMIT && params[shrinkIndex].length > 40) {
    params[shrinkIndex] = templateParam(params[shrinkIndex].slice(0, params[shrinkIndex].length - 40), params[shrinkIndex].length - 40);
  }
  return params;
}

export function storeAlertParams(order: CreateOrderPayload, orderNumber: number, channel: OrderChannel, config: WhatsAppCloudConfig) {
  const params = [
    templateParam(`${formatOrderNumber(orderNumber)} ${channel === "whatsapp" ? "pelo WhatsApp" : "pelo site"}`, 40),
    templateParam(order.customerName, 60),
    templateParam(formatPhoneBR(order.customerPhone), 30),
    templateParam(describeDelivery(order), 180),
    templateParam(describePayment(order), 60),
    describeItems(order.items),
    formatMoney(order.subtotal),
    templateParam(order.notes || "Sem observações", 160),
  ];
  return fitBody(storeAlertTemplate(config).body, params, 5);
}

export function customerParams(order: CreateOrderPayload, orderNumber: number) {
  const firstName = order.customerName.trim().split(/\s+/)[0] ?? "";
  return [
    templateParam(firstName, 40),
    formatOrderNumber(orderNumber),
    formatMoney(order.subtotal),
    order.deliveryMethod === "pickup" ? "Retirada na loja" : "Entrega no endereço informado, taxa a combinar",
    templateParam(describePayment(order), 60),
    formatPhoneBR(WHATSAPP_BUSINESS_PHONE_NUMBER),
  ];
}

// ---------------------------------------------------------------------------
// Chamadas à API

export type SendResult = { ok: true; messageId: string } | { ok: false; code: string; message: string };

type FetchLike = typeof fetch;

type MetaError = { error?: { code?: number; error_subcode?: number; message?: string; error_data?: { details?: string } } };

/** Mensagem em português para os erros mais comuns da Meta. */
export function explainMetaError(code: number | undefined, fallback: string) {
  switch (code) {
    case 190: return "Token da Meta inválido ou expirado. Gere um token permanente (usuário do sistema) e atualize WHATSAPP_BUSINESS_ACCESS_TOKEN.";
    case 10:
    case 200: return "O token não tem permissão de WhatsApp (whatsapp_business_messaging e whatsapp_business_management).";
    case 100: return "A Meta não reconheceu algum dado. Confira o ID do número (WHATSAPP_BUSINESS_PHONE_NUMBER_ID) e o ID da conta (WHATSAPP_BUSINESS_ACCOUNT_ID).";
    case 131030: return "Este destinatário não está na lista de números de teste da Meta. Adicione-o no painel da Meta ou use o número definitivo.";
    case 132001: return "Modelo de mensagem não encontrado ou ainda não aprovado pela Meta para pt_BR.";
    case 132000: return "A quantidade de variáveis não bate com o modelo aprovado. Recrie os modelos pelo painel.";
    case 132005: return "A mensagem ficou longa demais para o modelo.";
    case 133010: return "O número que envia ainda não está registrado na API do WhatsApp.";
    case 131026:
    case 131047: return "A mensagem não pôde ser entregue a este número (sem WhatsApp ou bloqueado).";
    case 131056: return "Muitas mensagens para o mesmo número em pouco tempo. Tente de novo em instantes.";
    case 368:
    case 131031: return "A conta do WhatsApp está bloqueada ou restrita pela Meta.";
    default: return fallback;
  }
}

async function callGraph(
  config: WhatsAppCloudConfig,
  path: string,
  init: { method: "GET" | "POST"; body?: unknown },
  fetchImpl: FetchLike,
) {
  const response = await fetchImpl(`https://graph.facebook.com/${config.apiVersion}/${path}`, {
    method: init.method,
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init.body ? JSON.stringify(init.body) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown> & MetaError;
  return { ok: response.ok, status: response.status, data };
}

function failure(status: number, data: MetaError): SendResult {
  const code = data.error?.code;
  const fallback = data.error?.error_data?.details || data.error?.message || `A Meta respondeu HTTP ${status}.`;
  return { ok: false, code: code ? String(code) : `HTTP_${status}`, message: explainMetaError(code, fallback) };
}

export async function sendTemplate(
  config: WhatsAppCloudConfig,
  { to, template, params }: { to: string; template: string; params: string[] },
  fetchImpl: FetchLike = fetch,
): Promise<SendResult> {
  try {
    const { ok, status, data } = await callGraph(config, `${config.phoneNumberId}/messages`, {
      method: "POST",
      body: {
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "template",
        template: {
          name: template,
          language: { code: config.language },
          components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }],
        },
      },
    }, fetchImpl);
    if (!ok) return failure(status, data);
    const messages = (data as { messages?: { id?: string }[] }).messages;
    return { ok: true, messageId: messages?.[0]?.id ?? "" };
  } catch (error) {
    const timeout = error instanceof Error && error.name === "TimeoutError";
    return { ok: false, code: timeout ? "TIMEOUT" : "NETWORK", message: timeout ? "A Meta demorou para responder." : "Sem conexão com a Meta." };
  }
}

export type TemplateStatus = { name: string; status: string; rejectedReason?: string };

/** Situação dos dois modelos na conta do WhatsApp (APPROVED, PENDING, REJECTED ou MISSING). */
export async function getTemplateStatuses(
  config: WhatsAppCloudConfig,
  fetchImpl: FetchLike = fetch,
): Promise<{ ok: true; templates: TemplateStatus[] } | { ok: false; error: string }> {
  const names = [config.storeAlertTemplate, config.customerTemplate];
  const query = new URLSearchParams({ fields: "name,status,language,rejected_reason", limit: "200" });
  let response: Awaited<ReturnType<typeof callGraph>>;
  try {
    response = await callGraph(config, `${config.businessAccountId}/message_templates?${query}`, { method: "GET" }, fetchImpl);
  } catch {
    return { ok: false, error: "Sem conexão com a Meta." };
  }
  const { ok, status, data } = response;
  if (!ok) {
    const result = failure(status, data);
    return { ok: false, error: result.ok ? "Erro na Meta." : result.message };
  }
  const list = ((data as { data?: { name: string; status: string; language: string; rejected_reason?: string }[] }).data ?? [])
    .filter((item) => item.language === config.language);
  const templates: TemplateStatus[] = names.map((name) => {
    const found = list.find((item) => item.name === name);
    return found
      ? { name, status: found.status, rejectedReason: found.rejected_reason && found.rejected_reason !== "NONE" ? found.rejected_reason : undefined }
      : { name, status: "MISSING" };
  });
  return { ok: true, templates };
}

/** Corpo da criação de um modelo (categoria Utilidade, com exemplos para a análise da Meta). */
export function templateCreationBody(definition: TemplateDefinition, language: string) {
  return {
    name: definition.name,
    language,
    category: "UTILITY",
    components: [
      { type: "BODY", text: definition.body, example: { body_text: [definition.example] } },
      ...(definition.button
        ? [{ type: "BUTTONS", buttons: [{ type: "URL", text: definition.button.text, url: definition.button.url }] }]
        : []),
    ],
  };
}

export async function createTemplate(config: WhatsAppCloudConfig, definition: TemplateDefinition, fetchImpl: FetchLike = fetch): Promise<SendResult> {
  try {
    const { ok, status, data } = await callGraph(config, `${config.businessAccountId}/message_templates`, {
      method: "POST",
      body: templateCreationBody(definition, config.language),
    }, fetchImpl);
    if (!ok) return failure(status, data);
    return { ok: true, messageId: String((data as { id?: string }).id ?? "") };
  } catch {
    return { ok: false, code: "NETWORK", message: "Sem conexão com a Meta." };
  }
}
