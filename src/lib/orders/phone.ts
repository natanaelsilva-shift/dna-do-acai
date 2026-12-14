import type { SupabaseClient } from "@supabase/supabase-js";

/** Telefone só com dígitos, sem o 55 do Brasil, para comparar formatos diferentes. */
export function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.length > 11 && digits.startsWith("55") ? digits.slice(2) : digits;
}

/**
 * Quantos pedidos este telefone fez desde `sinceIso`. Lê só os telefones da
 * janela (poucos pedidos em minutos) e compara pelos dígitos, então
 * "(62) 99999-9999" e "5562999999999" contam como o mesmo cliente.
 */
export async function countRecentOrdersByPhone(supabase: SupabaseClient, phone: string, sinceIso: string) {
  const { data, error } = await supabase
    .from("orders")
    .select("customer_phone")
    .gte("created_at", sinceIso)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;
  const target = normalizePhone(phone);
  return (data ?? []).filter((row) => normalizePhone(String(row.customer_phone ?? "")) === target).length;
}
