import { after, NextResponse } from "next/server";
import { getStoreStatus } from "@/lib/store-status/server";
import { requireAdmin } from "@/lib/supabase/admin";
import { createOrderWriter } from "@/lib/supabase/order-writer";
import { OrderPricingError, quoteOrderItems } from "@/lib/orders/pricing";
import { OrderValidationError, validateCheckout } from "@/lib/checkout/validation";
import { apiError, assertSameOrigin, assertUuid, HttpError, noStore, reportServerError } from "@/lib/server/http";
import { findOrderByRequestId, insertOrder } from "@/lib/orders/create";
import { countRecentOrdersByPhone } from "@/lib/orders/phone";
import { createRateLimiter, getClientIp } from "@/lib/server/rate-limit";
import { notifyNewOrder } from "@/lib/whatsapp/notify";
import { getPublishedCatalog } from "@/lib/catalog/server";

export const dynamic = "force-dynamic";

// Proteção contra spam de pedidos (e de comandas impressas):
// 1) por IP, em memória: folgado porque muitos clientes de operadora móvel
//    dividem o mesmo IP;
// 2) por telefone, no banco: vale para todas as instâncias da Vercel.
// DNA_ORDER_IP_LIMIT e DNA_ORDER_PHONE_LIMIT ajustam os limites (opcional).
function limitFromEnv(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
const ORDER_IP_LIMIT = limitFromEnv(process.env.DNA_ORDER_IP_LIMIT, 20);
const ORDER_IP_WINDOW_MS = 10 * 60_000;
const ORDER_PHONE_LIMIT = limitFromEnv(process.env.DNA_ORDER_PHONE_LIMIT, 5);
const ORDER_PHONE_WINDOW_MS = 15 * 60_000;
const orderIpLimiter = createRateLimiter({ limit: ORDER_IP_LIMIT, windowMs: ORDER_IP_WINDOW_MS });

function tooManyOrders(retryAfterSeconds: number) {
  return NextResponse.json(
    {
      error: "Recebemos muitos pedidos em poucos minutos. Aguarde um pouco ou fale com a gente pelo WhatsApp.",
      code: "TOO_MANY_ORDERS",
    },
    { status: 429, headers: { ...noStore, "Retry-After": String(retryAfterSeconds) } },
  );
}

// Falha na consulta não bloqueia o pedido: o limite é proteção extra, não regra de venda.
async function phoneLimitReached(supabase: ReturnType<typeof createOrderWriter>, phone: string) {
  try {
    const since = new Date(Date.now() - ORDER_PHONE_WINDOW_MS).toISOString();
    return (await countRecentOrdersByPhone(supabase, phone, since)) >= ORDER_PHONE_LIMIT;
  } catch (error) {
    reportServerError("orders-phone-limit", error);
    return false;
  }
}

export async function GET() {
  try {
    const { supabase } = await requireAdmin();
    const { data, error } = await supabase.from("orders").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ orders: data ?? [] }, { headers: noStore });
  } catch (error) {
    return apiError(error, "orders-read", "Não foi possível carregar os pedidos. Tente novamente.");
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const ipLimit = orderIpLimiter.check(getClientIp(request));
    if (!ipLimit.allowed) return tooManyOrders(ipLimit.retryAfterSeconds);
    const raw = await request.text();
    if (raw.length > 100_000) throw new HttpError(413, "Pedido muito grande. Reduza os itens ou observações.");
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Pedido inválido.");
    const requestId = body.requestId;
    if (requestId !== undefined) {
      if (typeof requestId !== "string") throw new HttpError(400, "Identificador de envio inválido.");
      assertUuid(requestId);
    }
    const supabase = createOrderWriter();
    // Uma nova tentativa após perda de conexão retorna o mesmo pedido.
    if (requestId) {
      const previous = await findOrderByRequestId(supabase, requestId);
      if (previous) return NextResponse.json({ order: previous }, { status: 200, headers: noStore });
    }
    const storeStatus = await getStoreStatus();
    if (storeStatus.status === "closed") throw new HttpError(409, "No momento estamos fechados. Volte em breve 💜", "STORE_CLOSED");
    const { catalog } = await getPublishedCatalog();
    const quote = quoteOrderItems(body.items, Date.now(), catalog);
    const order = { ...validateCheckout(body, quote.subtotal), items: quote.items, subtotal: quote.subtotal, deliveryFee: null, total: quote.total };
    if (quote.changed || body.subtotal !== quote.subtotal || body.total !== quote.total) {
      return NextResponse.json({ code: "PRICE_CHANGED", error: quote.message, quote }, { status: 409, headers: noStore });
    }
    if (await phoneLimitReached(supabase, order.customerPhone)) return tooManyOrders(ORDER_PHONE_WINDOW_MS / 1000);
    const saved = await insertOrder(supabase, order, { requestId });
    // Aviso no WhatsApp da loja e confirmação ao cliente, depois da resposta.
    if (saved.created) after(() => notifyNewOrder(order, saved.order.order_number, { channel: "site", confirmCustomer: true }));
    return NextResponse.json({ order: saved.order }, { status: saved.created ? 201 : 200, headers: noStore });
  } catch (error) {
    if (error instanceof OrderPricingError || error instanceof OrderValidationError) return NextResponse.json({ error: error.message }, { status: 400, headers: noStore });
    return apiError(error, "orders-create", "Não foi possível confirmar seu pedido agora. Tente novamente em instantes.");
  }
}
