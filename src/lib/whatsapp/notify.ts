import "server-only";
import type { CreateOrderPayload } from "@/data/orders";
import {
  customerParams,
  getWhatsAppCloudConfig,
  missingSendSettings,
  sendTemplate,
  storeAlertParams,
  toWhatsAppNumber,
  type OrderChannel,
} from "@/lib/whatsapp/cloud-api";

/**
 * Avisa a loja (e confirma ao cliente) pelo WhatsApp depois que um pedido NOVO
 * é gravado. Melhor esforço: roda depois da resposta (after) e nunca desfaz
 * nem atrasa o pedido. Sem configuração, não faz nada.
 */
export async function notifyNewOrder(
  order: CreateOrderPayload,
  orderNumber: number,
  { channel, confirmCustomer }: { channel: OrderChannel; confirmCustomer: boolean },
) {
  const config = getWhatsAppCloudConfig();
  if (missingSendSettings(config).length > 0) return;

  const jobs: Promise<void>[] = [];

  jobs.push(
    sendTemplate(config, {
      to: config.storeAlertPhone,
      template: config.storeAlertTemplate,
      params: storeAlertParams(order, orderNumber, channel, config),
    }).then((result) => {
      if (!result.ok) console.error("[DNA:whatsapp-store-alert]", result.code);
    }),
  );

  const customerPhone = toWhatsAppNumber(order.customerPhone);
  if (confirmCustomer && config.customerConfirmation && customerPhone && customerPhone !== config.storeAlertPhone) {
    jobs.push(
      sendTemplate(config, {
        to: customerPhone,
        template: config.customerTemplate,
        params: customerParams(order, orderNumber),
      }).then((result) => {
        if (!result.ok) console.error("[DNA:whatsapp-customer]", result.code);
      }),
    );
  }

  await Promise.allSettled(jobs);
}
