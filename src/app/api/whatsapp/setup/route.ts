import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/supabase/admin";
import { apiError, HttpError, noStore } from "@/lib/server/http";
import {
  createTemplate,
  customerTemplate,
  formatPhoneBR,
  getTemplateStatuses,
  getWhatsAppCloudConfig,
  missingSendSettings,
  sendTemplate,
  storeAlertTemplate,
} from "@/lib/whatsapp/cloud-api";

export const dynamic = "force-dynamic";

// Painel → Configurações → WhatsApp: situação, criação dos modelos e envio de teste.
export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    const config = getWhatsAppCloudConfig();
    const missing = missingSendSettings(config);
    const canManageTemplates = Boolean(config.businessAccountId && config.accessToken);
    const statuses = canManageTemplates ? await getTemplateStatuses(config) : null;
    return NextResponse.json({
      configured: missing.length === 0,
      missing: [...missing, ...(!config.businessAccountId ? ["WHATSAPP_BUSINESS_ACCOUNT_ID"] : [])],
      storeAlertPhone: config.storeAlertPhone ? formatPhoneBR(config.storeAlertPhone) : null,
      customerConfirmation: config.customerConfirmation,
      canManageTemplates,
      templates: statuses?.ok ? statuses.templates : null,
      templatesError: statuses && !statuses.ok ? statuses.error : null,
    }, { headers: noStore });
  } catch (error) {
    return apiError(error, "whatsapp-status", "Não foi possível consultar o WhatsApp agora.");
  }
}

export async function POST(request: Request) {
  try {
    await requireAdmin(request);
    const body = (await request.json().catch(() => ({}))) as { action?: unknown };
    const config = getWhatsAppCloudConfig();

    if (body.action === "create-templates") {
      if (!config.businessAccountId || !config.accessToken) {
        throw new HttpError(409, "Configure WHATSAPP_BUSINESS_ACCOUNT_ID e WHATSAPP_BUSINESS_ACCESS_TOKEN na Vercel.");
      }
      const statuses = await getTemplateStatuses(config);
      if (!statuses.ok) throw new HttpError(502, statuses.error);
      const results: string[] = [];
      for (const definition of [storeAlertTemplate(config), customerTemplate(config)]) {
        const current = statuses.templates.find((item) => item.name === definition.name);
        if (current && current.status !== "MISSING") {
          results.push(`${definition.name}: já existe (${current.status}).`);
          continue;
        }
        const created = await createTemplate(config, definition);
        results.push(created.ok ? `${definition.name}: enviado para análise da Meta.` : `${definition.name}: ${created.message}`);
      }
      return NextResponse.json({ message: results.join(" ") }, { headers: noStore });
    }

    if (body.action === "send-test") {
      const missing = missingSendSettings(config);
      if (missing.length > 0) throw new HttpError(409, `Falta configurar na Vercel: ${missing.join(", ")}.`);
      const example = [...storeAlertTemplate(config).example];
      example[0] = "#TESTE pelo painel";
      example[7] = "Mensagem de teste do painel. Pode ignorar.";
      const result = await sendTemplate(config, { to: config.storeAlertPhone, template: config.storeAlertTemplate, params: example });
      if (!result.ok) throw new HttpError(502, result.message, result.code);
      return NextResponse.json({ message: `Teste enviado para ${formatPhoneBR(config.storeAlertPhone)}. Confira o WhatsApp da loja.` }, { headers: noStore });
    }

    throw new HttpError(400, "Ação inválida.");
  } catch (error) {
    return apiError(error, "whatsapp-setup", "Não foi possível falar com a Meta agora. Tente novamente.");
  }
}
