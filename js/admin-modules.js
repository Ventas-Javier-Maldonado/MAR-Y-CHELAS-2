/* MAR Y CHELAS 2 — Centro de control de módulos */
(() => {
  "use strict";
  const URL = "https://cjsiycrqhzfydrfdznyb.supabase.co";
  const KEY = "sb_publishable_AO7iewGKxu4jt7AgAx5nOA_kR8afP5Y";
  const db = window.supabase.createClient(URL, KEY);
  const modules = [
    ["administracion","Administración","Control general, configuración y permisos","#usuariosPanel"],
    ["caja","Caja","Apertura, movimientos, cortes y cierres","./caja.html"],
    ["catalogo","Catálogo","Platillos, productos, precios y publicación","#selectorSeccion"],
    ["clientes","Clientes","Directorio e historial de clientes","./operaciones-admin.html#clients"],
    ["compras","Compras","Proveedores, órdenes y recepción","./inventario.html"],
    ["qr","Control QR","Áreas, códigos y accesos por QR","./operaciones-admin.html#qr"],
    ["cuentas","Cuentas","Cuentas abiertas, cargos y pagos","./caja.html"],
    ["domicilios","Domicilios","Gestión de entregas y seguimiento desde caja","./caja.html"],
    ["inventario","Inventario","Artículos, existencias, recetas y movimientos","./inventario.html"],
    ["mesas","Mesas","Plano, disponibilidad y cuentas por mesa","./operaciones-admin.html#tables"],
    ["multicaja","Multicaja","Varias cajas, responsables y cortes independientes","./operaciones-admin.html#cash"],
    ["multiinventario","Multiinventario","Varios almacenes, sucursales y traspasos","./operaciones-admin.html#warehouses"],
    ["pedidos","Pedidos","Comandas, preparación y estados","./caja.html"],
    ["promociones","Promociones","Promociones y publicación","./promociones-admin.html"],
    ["reportes","Reportes","Indicadores, ventas, inventario y operación","./operaciones-admin.html#reports"],
    ["sucursales","Sucursales","Unidades, almacenes y configuración","./operaciones-admin.html#branches"],
    ["ventas","Ventas","Historial, cobros, cancelaciones y métodos de pago","./operaciones-admin.html#reports"]
  ];
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const permissionByCode = {
    administracion:"usuarios.leer",caja:"caja.operar",catalogo:"catalogo.gestionar",clientes:"clientes.leer",
    compras:"compras.leer",qr:"qr.gestionar",cuentas:"cuentas.gestionar",domicilios:"domicilios.gestionar",
    inventario:"inventario.leer",mesas:"mesas.gestionar",multicaja:"caja.leer",multiinventario:"inventario.leer",
    pedidos:"pedidos.gestionar",promociones:"promociones.gestionar",reportes:"reportes.leer",
    sucursales:"negocio.leer",ventas:"reportes.leer"
  };

  let mounted = false;

  function mount() {
    const panel = document.getElementById("panelAdmin");
    if (!panel || mounted) return;
    mounted = true;
    const section = document.createElement("section");
    section.id = "centroControlModulos";
    section.innerHTML = `
      <style>
        #centroControlModulos{margin:0 0 24px}
        #centroControlModulos .mc-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:14px}
        #centroControlModulos h2{color:#06452f;font: bold 25px Georgia,serif;margin:0 0 5px}
        #centroControlModulos .mc-sub{color:#647067;font-size:13px;line-height:1.5}
        #centroControlModulos .mc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px}
        #centroControlModulos .mc-card{background:#fff;border:1px solid rgba(6,69,47,.18);border-radius:14px;padding:15px;display:flex;flex-direction:column;gap:9px;min-height:150px}
        #centroControlModulos .mc-card h3{font-size:16px;color:#06452f;margin:0}
        #centroControlModulos .mc-card p{font-size:13px;color:#526158;line-height:1.45;margin:0;flex:1}
        #centroControlModulos .mc-status{font-size:11px;font-weight:bold;letter-spacing:.03em;color:#53635a}
        #centroControlModulos .mc-status.ok{color:#14633d}
        #centroControlModulos .mc-status.wait{color:#8a5a00}
        #centroControlModulos .mc-action{display:inline-block;align-self:flex-start;text-decoration:none;background:#06452f;color:#fff;padding:9px 12px;border-radius:9px;font-size:12px;font-weight:bold}
        #centroControlModulos .mc-action.off{background:#e8eee9;color:#526158;cursor:not-allowed}
        #centroControlModulos .mc-summary{background:#f3faf6;border:1px solid rgba(6,69,47,.15);border-radius:12px;padding:12px 14px;margin-bottom:14px;color:#30443a;font-size:13px}
      </style>
      <div class="mc-head"><div><h2>Centro de control</h2><p class="mc-sub">Administración de los 17 módulos del sistema. El acceso y la disponibilidad se consultan desde Supabase.</p></div></div>
      <div id="mcSummary" class="mc-summary">Consultando módulos y configuración del negocio…</div>
      <div id="mcGrid" class="mc-grid"></div>`;
    panel.insertBefore(section, panel.firstChild);
    load();
  }

  async function load() {
    const summary = document.getElementById("mcSummary");
    const grid = document.getElementById("mcGrid");
    try {
      const [modResult, linkResult] = await Promise.all([
        db.from("bd_modulos").select("id,codigo,nombre"),
        db.from("bd_negocio_modulos").select("modulo_id,habilitado")
      ]);
      if (modResult.error) throw modResult.error;
      if (linkResult.error) throw linkResult.error;
      const byCode = new Map((modResult.data || []).map(m => [m.codigo, m]));
      const enabledIds = new Set((linkResult.data || []).filter(x => x.habilitado).map(x => x.modulo_id));
      const permissions = await Promise.all(modules.map(async item => {
        const {data,error}=await db.rpc("bd_tiene_permiso",{p_permiso:permissionByCode[item[0]]});
        if(error)throw error;
        return [item[0],data===true];
      }));
      const allowed = new Map(permissions);
      const enabledCount = (modResult.data || []).filter(m => enabledIds.has(m.id)).length;
      const accessibleCount = modules.filter(m=>allowed.get(m[0])===true).length;
      summary.textContent = enabledCount + " de " + modules.length + " módulos habilitados en el negocio; tu cuenta tiene acceso a " + accessibleCount + ". Los módulos sin pantalla propia se dirigen a la consola operativa correspondiente.";
      grid.innerHTML = modules.map(([code, title, description, href]) => {
        const module = byCode.get(code);
        const isEnabled = module ? enabledIds.has(module.id) : false;
        const canAccess = allowed.get(code)===true;
        const status = !module ? "No encontrado en catálogo" : !isEnabled ? "Deshabilitado en configuración" : !canAccess ? "Sin permiso para este rol" : "Habilitado y accesible";
        const statusClass = isEnabled && canAccess ? "ok" : "wait";
        const action = href && isEnabled && canAccess
          ? '<a class="mc-action" href="' + esc(href) + '">' + (code === "catalogo" ? "IR AL CATÁLOGO ↓" : "ABRIR MÓDULO →") + '</a>'
          : '<span class="mc-action off">' + (!canAccess ? "Acceso restringido" : !isEnabled ? "Módulo deshabilitado" : "Pantalla pendiente") + '</span>';
        return '<article class="mc-card"><div class="mc-status ' + statusClass + '">' + esc(status) + '</div><h3>' + esc(title) + '</h3><p>' + esc(description) + '</p>' + action + '</article>';
      }).join("");
    } catch (error) {
      console.error("Centro de control:", error);
      summary.textContent = "No se pudo consultar la configuración de módulos: " + (error.message || "error de conexión");
      grid.innerHTML = "";
    }
  }
  document.addEventListener("DOMContentLoaded", () => {
    const panel = document.getElementById("panelAdmin");
    if (!panel) return;
    const observer = new MutationObserver(() => {
      if (panel.style.display !== "none" && panel.style.display !== "") mount();
    });
    observer.observe(panel, {attributes:true,attributeFilter:["style"]});
    if (panel.style.display !== "none" && panel.style.display !== "") mount();
  });
})();