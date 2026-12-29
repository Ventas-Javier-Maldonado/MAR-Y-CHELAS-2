import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" } });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "Método no permitido." }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !serviceKey) return json({ ok: false, error: "Configuración del servidor incompleta." }, 503);

  const authorization = req.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  if (!token) return json({ ok: false, error: "Inicia sesión para continuar." }, 401);

  const userClient = createClient(url, anon, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth, error: authError } = await userClient.auth.getUser(token);
  if (authError || !auth.user) return json({ ok: false, error: "La sesión no es válida." }, 401);

  const { data: allowed, error: permissionError } = await userClient.rpc("bd_tiene_permiso", {
    p_permiso: "domicilios.gestionar",
  });
  if (permissionError || allowed !== true) return json({ ok: false, error: "Tu cuenta no tiene permiso para gestionar reparto." }, 403);

  let input: Record<string, unknown>;
  try { input = await req.json(); } catch { return json({ ok: false, error: "JSON no válido." }, 400); }

  const action = String(input.action || "").trim();
  const permittedActions = new Set(["create_service", "list_services", "list_messages", "send_message", "accept_proposal"]);
  if (!permittedActions.has(action)) return json({ ok: false, error: "Acción no reconocida." }, 400);

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: integration, error: configError } = await admin
    .from("bd_integracion_bfd")
    .select("source_system,source_key,api_url,branch_id,activo")
    .eq("id", true)
    .eq("activo", true)
    .maybeSingle();
  if (configError || !integration) return json({ ok: false, error: "La integración de Barrio Food no está configurada." }, 503);

  let bridgeUrl: URL;
  try {
    bridgeUrl = new URL(integration.api_url);
  } catch {
    return json({ ok: false, error: "La URL de integración no es válida." }, 503);
  }
  if (bridgeUrl.hostname !== "ttytqbebxjvafjemetay.supabase.co") {
    return json({ ok: false, error: "El destino de integración no está autorizado." }, 503);
  }
  bridgeUrl.pathname = "/functions/v1/bfd-restaurant-bridge";
  bridgeUrl.search = "";

  const branchId = String(input.branch_id || integration.branch_id || "").trim();
  if (!branchId || branchId !== integration.branch_id) return json({ ok: false, error: "La sucursal no coincide con la integración configurada." }, 403);

  const response = await fetch(bridgeUrl.toString(), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-bfd-source-key": integration.source_key,
      "x-bfd-source-system": integration.source_system,
    },
    body: JSON.stringify({ ...input, action, branch_id: branchId }),
  });
  const result = await response.json().catch(() => ({}));
  return json(result, response.status);
});