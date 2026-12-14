import test from "node:test";
import assert from "node:assert/strict";
import { initialCatalog } from "@/data/menu";
import { buildComboCartLine, buildCustomizedCupCartLine, getDefaultSelections } from "@/lib/catalog/customization";
import {
  customerParams,
  customerTemplate,
  describeItems,
  formatPhoneBR,
  getTemplateStatuses,
  getWhatsAppCloudConfig,
  missingSendSettings,
  sendTemplate,
  storeAlertParams,
  storeAlertTemplate,
  templateCreationBody,
  templateParam,
  toWhatsAppNumber,
} from "@/lib/whatsapp/cloud-api";

// Sem rede e sem mensagens reais: a API da Meta é simulada.
const WHATSAPP_ENV = ["WHATSAPP_CLOUD_API_VERSION", "WHATSAPP_BUSINESS_PHONE_NUMBER_ID", "WHATSAPP_BUSINESS_ACCOUNT_ID",
  "WHATSAPP_BUSINESS_ACCESS_TOKEN", "WHATSAPP_TEMPLATE_LANGUAGE", "WHATSAPP_STORE_ALERT_PHONE",
  "WHATSAPP_STORE_ALERT_TEMPLATE_NAME", "WHATSAPP_ORDER_TEMPLATE_NAME", "WHATSAPP_CUSTOMER_CONFIRMATION", "NEXT_PUBLIC_SITE_URL"];

function withEnv(values, run) {
  const previous = Object.fromEntries(WHATSAPP_ENV.map((name) => [name, process.env[name]]));
  for (const name of WHATSAPP_ENV) delete process.env[name];
  Object.assign(process.env, values);
  try { return run(); } finally {
    for (const [name, value] of Object.entries(previous)) value === undefined ? delete process.env[name] : (process.env[name] = value);
  }
}

const configured = () => withEnv({
  WHATSAPP_BUSINESS_PHONE_NUMBER_ID: "1234567890", WHATSAPP_BUSINESS_ACCOUNT_ID: "999", WHATSAPP_BUSINESS_ACCESS_TOKEN: "token-test",
}, getWhatsAppCloudConfig);

const groups = initialCatalog.complementGroups;
const product = (id) => initialCatalog.products.find((item) => item.id === id);
const cup = buildCustomizedCupCartLine(product("dna-supremo-500ml"), { ...getDefaultSelections(groups), complementos: ["banana", "morango", "granola"] }, groups);
const combo = buildComboCartLine(product("combo-supremo-dna"), [
  { ...getDefaultSelections(groups), complementos: ["banana", "morango"] },
  { ...getDefaultSelections(groups), complementos: ["pacoca"] },
], groups);
const order = {
  customerName: "Maria Souza", customerPhone: "(62) 98888-7777", deliveryMethod: "delivery",
  address: "Rua das Flores, 120, Casa 2\nPerto da praça", neighborhood: "Centro", paymentMethod: "cash", paymentLabel: "Dinheiro",
  changeFor: "50,00", notes: "Caprichar\n\tno leite condensado", items: [{ ...cup, quantity: 1, totalPrice: cup.unitPrice }, { ...combo, quantity: 1, totalPrice: combo.unitPrice }],
  subtotal: cup.unitPrice + combo.unitPrice, deliveryFee: null, total: cup.unitPrice + combo.unitPrice,
};
const variables = (body) => [...body.matchAll(/\{\{(\d+)\}\}/g)].map((match) => Number(match[1]));
const hydrate = (body, params) => params.reduce((text, value, index) => text.replace(`{{${index + 1}}}`, value), body);

test("configuração: desligado sem credenciais, padrões da loja e confirmação ao cliente opcional", () => {
  withEnv({}, () => {
    const config = getWhatsAppCloudConfig();
    assert.deepEqual(missingSendSettings(config), ["WHATSAPP_BUSINESS_PHONE_NUMBER_ID", "WHATSAPP_BUSINESS_ACCESS_TOKEN"]);
    assert.equal(config.storeAlertPhone, "5562991102715");
    assert.equal(config.apiVersion, "v25.0");
    assert.equal(config.customerConfirmation, true);
  });
  const config = configured();
  assert.deepEqual(missingSendSettings(config), []);
  assert.equal(withEnv({ WHATSAPP_CUSTOMER_CONFIRMATION: "off" }, getWhatsAppCloudConfig).customerConfirmation, false);
  assert.equal(withEnv({ WHATSAPP_STORE_ALERT_PHONE: "(62) 91234-5678" }, getWhatsAppCloudConfig).storeAlertPhone, "5562912345678");
});

test("telefones no formato do WhatsApp e no formato brasileiro", () => {
  assert.equal(toWhatsAppNumber("(62) 98888-7777"), "5562988887777");
  assert.equal(toWhatsAppNumber("+55 62 98888-7777"), "5562988887777");
  assert.equal(toWhatsAppNumber("6233334444"), "556233334444");
  assert.equal(toWhatsAppNumber("123"), null);
  assert.equal(formatPhoneBR("5562991102715"), "(62) 99110-2715");
  assert.equal(formatPhoneBR("6233334444"), "(62) 3333-4444");
});

test("variáveis dos modelos: sem quebra de linha, tab, espaços longos ou vazias", () => {
  assert.equal(templateParam("Linha 1\nLinha 2\t\tfim     ok"), "Linha 1 · Linha 2 · fim ok");
  assert.equal(templateParam("   "), "-");
  assert.equal(templateParam("a".repeat(50), 10), "aaaaaaaaa…");
  for (const value of storeAlertParams(order, 42, "site", configured())) {
    assert.doesNotMatch(value, /[\r\n\t]| {5,}/);
    assert.ok(value.length > 0);
  }
});

test("aviso da loja: número do pedido, cliente, entrega, troco, itens por copo e total", () => {
  const config = configured();
  const template = storeAlertTemplate(config);
  const params = storeAlertParams(order, 42, "site", config);
  assert.deepEqual(variables(template.body), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.equal(params.length, 8);
  assert.equal(params[0], "#0042 pelo site");
  assert.equal(params[2], "(62) 98888-7777");
  assert.match(params[3], /Rua das Flores, 120, Casa 2 · Perto da praça, Centro \(taxa a combinar\)/);
  assert.equal(params[4], "Dinheiro (troco para R$ 50,00)");
  assert.match(params[5], /^1x DNA Supremo \(500ml\) \(Banana, Morango, Granola\) • 1x Combo Supremo DNA \(1º copo: Banana, Morango \/ 2º copo: Paçoca\)$/);
  assert.doesNotMatch(params[5], /colher/i);
  assert.match(params[6], /^R\$ \d+,\d{2}$/);
  assert.equal(storeAlertParams({ ...order, deliveryMethod: "pickup", notes: "" }, 7, "whatsapp", config)[0], "#0007 pelo WhatsApp");
  assert.equal(storeAlertParams({ ...order, deliveryMethod: "pickup", notes: "" }, 7, "whatsapp", config)[3], "Retirada na loja");
  assert.equal(storeAlertParams({ ...order, notes: "" }, 7, "site", config)[7], "Sem observações");
});

test("pedido enorme continua dentro do limite de 1024 caracteres da Meta", () => {
  const config = configured();
  const many = { ...order, notes: "x".repeat(900), customerName: "N".repeat(200), items: Array.from({ length: 40 }, () => order.items[1]) };
  const params = storeAlertParams(many, 9999, "site", config);
  assert.ok(hydrate(storeAlertTemplate(config).body, params).length <= 1024);
  assert.match(params[5], /\+\d+ itens \(veja no painel\)/);
  assert.match(describeItems(Array.from({ length: 3 }, () => order.items[0])), /^1x DNA Supremo/);
});

test("confirmação ao cliente: primeiro nome, número do pedido, total, entrega e contato da loja", () => {
  const template = customerTemplate(configured());
  const params = customerParams(order, 42);
  assert.deepEqual(variables(template.body), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(params.slice(0, 2), ["Maria", "#0042"]);
  assert.equal(params[3], "Entrega no endereço informado, taxa a combinar");
  assert.equal(params[5], "(62) 99110-2715");
  assert.ok(hydrate(template.body, params).length <= 1024);
});

test("modelos para aprovação: categoria Utilidade, exemplos completos e variável nunca no começo/fim", () => {
  const config = configured();
  for (const definition of [storeAlertTemplate(config), customerTemplate(config)]) {
    const body = templateCreationBody(definition, "pt_BR");
    assert.equal(body.category, "UTILITY");
    assert.equal(body.language, "pt_BR");
    assert.match(body.name, /^[a-z0-9_]+$/);
    assert.equal(body.components[0].example.body_text[0].length, variables(definition.body).length);
    assert.doesNotMatch(definition.body.trim(), /^\{\{|\}\}$/);
    assert.ok(definition.body.length <= 1024);
  }
  assert.deepEqual(templateCreationBody(storeAlertTemplate(config), "pt_BR").components[1].buttons[0],
    { type: "URL", text: "Abrir painel", url: "https://dnadoacai.com.br/admin/pedidos" });
});

test("envio pela Cloud API: URL, token, corpo do modelo e erros em português", async () => {
  const config = configured();
  const calls = [];
  const ok = async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify({ messages: [{ id: "wamid.TEST" }] }), { status: 200 }); };
  const params = storeAlertParams(order, 42, "site", config);
  assert.deepEqual(await sendTemplate(config, { to: config.storeAlertPhone, template: config.storeAlertTemplate, params }, ok), { ok: true, messageId: "wamid.TEST" });
  assert.equal(calls[0].url, "https://graph.facebook.com/v25.0/1234567890/messages");
  assert.equal(calls[0].init.headers.Authorization, "Bearer token-test");
  const sent = JSON.parse(calls[0].init.body);
  assert.equal(sent.messaging_product, "whatsapp");
  assert.equal(sent.to, "5562991102715");
  assert.deepEqual(sent.template.language, { code: "pt_BR" });
  assert.equal(sent.template.name, "novo_pedido_loja");
  assert.deepEqual(sent.template.components[0].parameters.map((item) => item.text), params);

  const expired = async () => new Response(JSON.stringify({ error: { code: 190, message: "Invalid OAuth access token" } }), { status: 401 });
  const result = await sendTemplate(config, { to: "5562988887777", template: "x", params: ["a"] }, expired);
  assert.equal(result.ok, false);
  assert.equal(result.code, "190");
  assert.match(result.message, /Token da Meta inválido/);
  const offline = async () => { throw new TypeError("fetch failed"); };
  assert.deepEqual(await sendTemplate(config, { to: "5562988887777", template: "x", params: ["a"] }, offline), { ok: false, code: "NETWORK", message: "Sem conexão com a Meta." });
});

test("situação dos modelos na conta: aprovado, em análise, recusado ou ainda não criado", async () => {
  const config = configured();
  const list = async (url) => {
    assert.match(url, /^https:\/\/graph\.facebook\.com\/v25\.0\/999\/message_templates\?/);
    return new Response(JSON.stringify({ data: [
      { name: "novo_pedido_loja", status: "APPROVED", language: "pt_BR", rejected_reason: "NONE" },
      { name: "pedido_recebido", status: "REJECTED", language: "en_US", rejected_reason: "INVALID_FORMAT" },
    ] }), { status: 200 });
  };
  assert.deepEqual(await getTemplateStatuses(config, list), { ok: true, templates: [
    { name: "novo_pedido_loja", status: "APPROVED", rejectedReason: undefined },
    { name: "pedido_recebido", status: "MISSING" },
  ] });
  const denied = async () => new Response(JSON.stringify({ error: { code: 200, message: "Permissions error" } }), { status: 403 });
  const result = await getTemplateStatuses(config, denied);
  assert.equal(result.ok, false);
  assert.match(result.error, /permissão de WhatsApp/);
});
