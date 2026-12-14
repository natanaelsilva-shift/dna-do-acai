// Limite de tentativas em memória (janela deslizante). Na Vercel cada instância
// tem a própria memória: serve como primeira barreira contra rajadas e robôs.
// O limite por telefone, consultado no banco, vale para todas as instâncias.

export type RateLimitResult = { allowed: boolean; retryAfterSeconds: number };

export function createRateLimiter({
  limit,
  windowMs,
  maxKeys = 5000,
}: {
  limit: number;
  windowMs: number;
  maxKeys?: number;
}) {
  const hits = new Map<string, number[]>();

  return {
    check(key: string, now = Date.now()): RateLimitResult {
      const recent = (hits.get(key) ?? []).filter((time) => time > now - windowMs);
      hits.delete(key);

      if (recent.length >= limit) {
        hits.set(key, recent);
        return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000)) };
      }

      recent.push(now);
      hits.set(key, recent);
      // Mantém a memória limitada: descarta as chaves usadas há mais tempo.
      while (hits.size > maxKeys) hits.delete(hits.keys().next().value as string);
      return { allowed: true, retryAfterSeconds: 0 };
    },
    reset() {
      hits.clear();
    },
  };
}

/** IP do cliente atrás do proxy da Vercel; "unknown" quando não houver. */
export function getClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip")?.trim();
  return ip && ip.length <= 64 ? ip : "unknown";
}
