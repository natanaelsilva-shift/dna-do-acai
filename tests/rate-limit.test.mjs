import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";
import { createRateLimiter, getClientIp } from "@/lib/server/rate-limit";
import { countRecentOrdersByPhone, normalizePhone } from "@/lib/orders/phone";
import { createIsolatedBackend } from "./backend.mjs";
import { createTestDatabase, insertOrder } from "./database.mjs";

test("limite por IP bloqueia rajadas e libera depois da janela", () => {
  const limiter = createRateLimiter({ limit: 3, windowMs: 60_000 });
  const t0 = 1_000_000;
  for (let i = 0; i < 3; i++) assert.equal(limiter.check("1.1.1.1", t0 + i).allowed, true);
  const blocked = limiter.check("1.1.1.1", t0 + 10);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.retryAfterSeconds, 60);
  // Outro IP não é afetado.
  assert.equal(limiter.check("2.2.2.2", t0 + 10).allowed, true);
  // A janela desliza: em t0 + 60s só o primeiro acesso expirou e abre uma vaga.
  assert.equal(limiter.check("1.1.1.1", t0 + 60_000).allowed, true);
  assert.equal(limiter.check("1.1.1.1", t0 + 60_000).allowed, false);
});

test("limite por IP mantém a memória limitada", () => {
  const limiter = createRateLimiter({ limit: 1, windowMs: 60_000, maxKeys: 2 });
  limiter.check("a", 1);
  limiter.check("b", 2);
  limiter.check("c", 3);
  // "a" foi descartado (mais antigo) e pode tentar de novo.
  assert.equal(limiter.check("a", 4).allowed, true);
  assert.equal(limiter.check("c", 5).allowed, false);
});

test("IP do cliente vem do proxy da Vercel", () => {
  const request = (headers) => new Request("http://localhost/api/orders", { headers });
  assert.equal(getClientIp(request({ "x-forwarded-for": "200.1.2.3, 10.0.0.1" })), "200.1.2.3");
  assert.equal(getClientIp(request({ "x-real-ip": "200.9.9.9" })), "200.9.9.9");
  assert.equal(getClientIp(request({})), "unknown");
});

test("telefone é comparado só pelos dígitos", () => {
  for (const phone of ["(62) 99999-9999", "62999999999", "+55 62 99999-9999", "5562999999999"]) {
    assert.equal(normalizePhone(phone), "62999999999");
  }
  assert.notEqual(normalizePhone("(62) 98888-7777"), normalizePhone("(62) 99999-9999"));
});

test("contagem por telefone no banco junta formatos e respeita a janela", async () => {
  const db = await createTestDatabase();
  const { backend } = createIsolatedBackend(db);
  await new Promise((resolve) => backend.listen(0, "127.0.0.1", resolve));
  try {
    const order = { items: [{ unitPrice: 1299, quantity: 1, totalPrice: 1299 }], subtotal: 1299, total: 1299, status: "Novo" };
    const now = Date.now();
    const minutesAgo = (minutes) => new Date(now - minutes * 60_000).toISOString();
    await insertOrder(db, { ...order, customer_phone: "(62) 99999-9999", created_at: minutesAgo(1) });
    await insertOrder(db, { ...order, customer_phone: "62999999999", created_at: minutesAgo(5) });
    await insertOrder(db, { ...order, customer_phone: "+55 62 99999-9999", created_at: minutesAgo(10) });
    await insertOrder(db, { ...order, customer_phone: "62999999999", created_at: minutesAgo(40) });
    await insertOrder(db, { ...order, customer_phone: "(62) 98888-7777", created_at: minutesAgo(2) });

    const supabase = createClient(`http://127.0.0.1:${backend.address().port}`, "sb_secret_test_only", {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    assert.equal(await countRecentOrdersByPhone(supabase, "62 99999-9999", minutesAgo(15)), 3);
    assert.equal(await countRecentOrdersByPhone(supabase, "62999999999", minutesAgo(60)), 4);
    assert.equal(await countRecentOrdersByPhone(supabase, "(62) 98888-7777", minutesAgo(15)), 1);
    assert.equal(await countRecentOrdersByPhone(supabase, "(11) 91234-5678", minutesAgo(15)), 0);
  } finally {
    backend.closeAllConnections();
    await new Promise((resolve) => backend.close(resolve));
    await db.close();
  }
});
