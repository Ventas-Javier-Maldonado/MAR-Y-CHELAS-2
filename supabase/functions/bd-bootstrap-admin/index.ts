import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json(405, { error: "Método no permitido." });

  try {
    const url = Deno.env.get("SUPABASE_URL") || "";
    const publishableRaw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") || "{}";
    const secretRaw = Deno.env.get("SUPABASE_SECRET_KEYS") || "{}";
    const publishable = JSON.parse(publishableRaw).default;
    const secret = JSON.parse(secretRaw).default;
    if (!url || !publishable || !secret) return json(503, { error: "Falta configuración segura del proyecto." });

    const authorization = req.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) return json(401, { error: "Inicia sesión para continuar." });

    const userClient = createClient(url, publishable, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return json(401, { error: "La sesión no es válida." });

    const user = userData.user;
    const email = (user.email || "").toLowerCase();
    if (email !== "ventas.rodrigomaldonado@gmail.com" || !user.email_confirmed_at) {
      return json(403, { error: "Esta cuenta verificada no está autorizada para el inicio administrativo." });
    }

    const admin = createClient(url, secret, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: role, error: roleError } = await admin
      .from("bd_roles")
      .select("id")
      .eq("codigo", "administrador")
      .single();
    if (roleError || !role) throw roleError || new Error("No existe el rol administrador.");

    const { error: profileError } = await admin
      .from("bd_perfiles")
      .upsert({
        id: user.id,
        email,
        nombre: user.user_metadata?.full_name || "Administración principal",
        activo: true,
      }, { onConflict: "id" });
    if (profileError) throw profileError;

    const { error: roleLinkError } = await admin
      .from("bd_usuario_roles")
      .upsert({
        usuario_id: user.id,
        rol_id: role.id,
        activo: true,
        asignado_por: user.id,
      }, { onConflict: "usuario_id,rol_id" });
    if (roleLinkError) throw roleLinkError;

    return json(200, { ok: true, message: "Acceso administrativo principal activado." });
  } catch (error) {
    console.error("bd-bootstrap-admin:", error);
    return json(500, { error: "No se pudo activar el acceso administrativo." });
  }
});
