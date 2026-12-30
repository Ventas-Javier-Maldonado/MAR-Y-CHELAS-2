"use strict";
(() => {
  const SUPABASE_URL = "https://cjsiycrqhzfydrfdznyb.supabase.co";
  const SUPABASE_KEY = "sb_publishable_AO7iewGKxu4jt7AgAx5nOA_kR8afP5Y";
  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
  const $ = id => document.getElementById(id);
  const state = { user: null, session: null, role: "", tables: [], products: [], cart: [], qrReady: false };
  const money = value => new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(Number(value) || 0);
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
  const notify = (message, error = false) => { $("notice").textContent = message; $("notice").className = "notice show" + (error ? " bad" : ""); };
  const rpc = async (name, args) => { const { data, error } = await db.rpc(name, args); if (error) throw error; return data; };

  async function hasPermission(code) {
    return await rpc("bd_tiene_permiso", { p_permiso: code }) === true;
  }

  async function start(session) {
    state.session = session;
    state.user = session.user;
    const { data: profile, error: profileError } = await db.from("bd_perfiles").select("activo").eq("id", state.user.id).maybeSingle();
    if (profileError) throw profileError;
    if (!profile?.activo) throw new Error("Tu perfil no está activo.");

    const { data: assignments, error: roleError } = await db.from("bd_usuario_roles").select("rol_id").eq("usuario_id", state.user.id).eq("activo", true);
    if (roleError) throw roleError;
    const roleIds = (assignments || []).map(row => row.rol_id);
    const { data: roles, error: rolesError } = await db.from("bd_roles").select("codigo").in("id", roleIds);
    if (rolesError) throw rolesError;
    const roleCodes = (roles || []).map(row => row.codigo);
    state.role = roleCodes.includes("administrador") || roleCodes.includes("propietario") ? "administrador" : roleCodes.includes("mesero") ? "mesero" : "";
    if (!state.role) throw new Error("Esta cuenta no tiene asignado el rol de mesero.");
    if (!(await hasPermission("pedidos.gestionar"))) throw new Error("Tu cuenta no tiene permiso para registrar pedidos.");
    if (!(await hasPermission("catalogo.leer"))) throw new Error("Tu cuenta no tiene permiso para consultar el menú.");
    if (!(await hasPermission("mesas.gestionar"))) throw new Error("Tu cuenta no tiene permiso para consultar y gestionar las mesas.");
    $("loginPanel").hidden = true;
    $("workspace").hidden = false;
    $("logout").hidden = false;
    $("sessionLabel").textContent = state.user.email + " · " + state.role;
    await loadData();
  }

  async function loadData() {
    const [{ data: tables, error: tableError }, { data: products, error: productError }] = await Promise.all([
      db.from("bd_mesas").select("id,codigo,nombre,estado,activa").eq("activa", true).order("codigo"),
      db.from("bd_articulos").select("id,nombre,descripcion,precio,categoria_id,disponible,publicado").eq("disponible", true).eq("publicado", true).gt("precio", 0).order("orden").order("nombre")
    ]);
    if (tableError) throw tableError;
    if (productError) throw productError;
    state.tables = tables || [];
    state.products = (products || []).filter(product => !String(product.nombre || "").toLowerCase().includes("[prueba]"));
    $("tableSelect").innerHTML = '<option value="">Selecciona una mesa</option>' + state.tables.map(table => '<option value="' + escapeHtml(table.id) + '">' + escapeHtml(table.nombre || table.codigo) + " · " + escapeHtml(table.codigo || "") + "</option>").join("");
    renderProducts();
    renderCart();
    updateOrderFields();
    if (state.qrReady) renderQrs();
  }

  function renderProducts() {
    const term = $("search").value.trim().toLocaleLowerCase("es-MX");
    const products = state.products.filter(product => (product.nombre + " " + (product.descripcion || "")).toLocaleLowerCase("es-MX").includes(term));
    $("products").innerHTML = products.length ? products.map(product => '<article class="product"><h3>' + escapeHtml(product.nombre) + '</h3><p>' + escapeHtml(product.descripcion || "") + '</p><div class="product-foot"><strong>' + money(product.precio) + '</strong><button type="button" data-add="' + product.id + '" aria-label="Agregar ' + escapeHtml(product.nombre) + '">+</button></div></article>').join("") : '<p class="empty">No hay productos disponibles con esa búsqueda.</p>';
    $("products").querySelectorAll("[data-add]").forEach(button => button.addEventListener("click", () => addProduct(button.dataset.add)));
  }

  function addProduct(id) {
    const product = state.products.find(item => item.id === id);
    if (!product) return;
    const existing = state.cart.find(item => item.id === id);
    if (existing) existing.quantity += 1;
    else state.cart.push({ id: product.id, name: product.nombre, price: Number(product.precio), quantity: 1, notes: "" });
    renderCart();
  }

  function changeQuantity(id, change) {
    const item = state.cart.find(row => row.id === id);
    if (!item) return;
    item.quantity += change;
    if (item.quantity <= 0) state.cart = state.cart.filter(row => row.id !== id);
    renderCart();
  }

  function renderCart() {
    $("cartItems").innerHTML = state.cart.length ? state.cart.map(item => '<div class="cart-item"><div><strong>' + escapeHtml(item.name) + '</strong><small>' + money(item.price) + " c/u · " + money(item.price * item.quantity) + '</small></div><div class="qty"><button type="button" data-dec="' + item.id + '">−</button><b>' + item.quantity + '</b><button type="button" data-inc="' + item.id + '">+</button></div></div>').join("") : '<p class="empty">Agrega productos para comenzar.</p>';
    $("cartItems").querySelectorAll("[data-dec]").forEach(button => button.addEventListener("click", () => changeQuantity(button.dataset.dec, -1)));
    $("cartItems").querySelectorAll("[data-inc]").forEach(button => button.addEventListener("click", () => changeQuantity(button.dataset.inc, 1)));
    const total = state.cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    $("total").textContent = money(total);
    $("sendToCash").disabled = !state.cart.length;
  }

  function updateOrderFields() {
    const type = $("orderType").value;
    const isTable = type === "mesa";
    const isDelivery = type === "domicilio";
    $("tableWrap").hidden = !isTable;
    $("customerFields").hidden = !isDelivery && type !== "recoger";
    $("addressWrap").hidden = !isDelivery;
    $("phoneWrap").hidden = !isDelivery;
  }

  async function sendToCash() {
    if (!state.cart.length) throw new Error("Agrega al menos un producto.");
    const type = $("orderType").value;
    const tableId = type === "mesa" ? $("tableSelect").value : null;
    if (type === "mesa" && !tableId) throw new Error("Selecciona la mesa del pedido.");
    const name = $("customerName").value.trim();
    const phone = $("customerPhone").value.trim();
    const address = $("customerAddress").value.trim();
    if (type === "domicilio" && (!name || phone.replace(/\D/g, "").length < 10 || address.length < 4)) throw new Error("Para domicilio captura nombre, teléfono y dirección completa.");
    if (type === "recoger" && !name) throw new Error("Captura el nombre del cliente para llevar.");
    const notes = $("orderNotes").value.trim();
    const typeMap = { mesa: "mesa", barra: "mostrador", recoger: "recoger", domicilio: "domicilio" };
    const detailRows = state.cart.map(item => ({ articulo_id: item.id, cantidad: item.quantity, notas: item.notes || null }));
    const fullNotes = [
      type === "barra" ? "Área: BARRA" : "",
      type === "recoger" ? "Servicio: PARA LLEVAR" : "",
      type === "domicilio" ? "Cliente: " + name + ". Teléfono: " + phone + ". Dirección: " + address : "",
      notes
    ].filter(Boolean).join(" | ");
    $("sendToCash").disabled = true;
    $("sendToCash").textContent = "Enviando…";
    try {
      const orderId = await rpc("bd_crear_pedido", {
        p_detalles: detailRows,
        p_tipo: typeMap[type],
        p_cliente_id: null,
        p_mesa_id: tableId,
        p_notas: fullNotes || null
      });
      state.cart = [];
      $("orderNotes").value = "";
      $("customerName").value = "";
      $("customerPhone").value = "";
      $("customerAddress").value = "";
      renderCart();
      notify("Pedido enviado a Caja. Folio: " + String(orderId).slice(0, 8).toUpperCase() + ". Aparecerá en Cuentas nuevas.");
      await loadData();
    } finally {
      $("sendToCash").textContent = "Enviar a Caja";
      $("sendToCash").disabled = !state.cart.length;
    }
  }

  function buildMenuUrl(kind, value, token) {
    const url = new URL("../index.html", window.location.href);
    url.searchParams.set("qr", token);
    url.searchParams.set("tipo", kind);
    if (kind === "mesa") url.searchParams.set("mesa", value);
    return url.toString();
  }

  async function renderQrs() {
    const container = $("qrList");
    if (!window.QRCode) {
      container.innerHTML = '<p class="message">No se pudo cargar el generador QR. Revisa la conexión.</p>';
      return;
    }
    container.replaceChildren();
    const entries = [
      ...state.tables.map(table => ({ kind:"mesa", mesaId:table.id, label:table.nombre || table.codigo, detail:"Mesa " + (table.codigo || table.nombre), mesa:table.nombre || table.codigo })),
      { kind:"barra", mesaId:null, label:"Barra", detail:"Pedidos desde barra" },
      { kind:"recoger", mesaId:null, label:"Para llevar", detail:"Pedidos para recoger" }
    ];
    for (const entry of entries) {
      const card = document.createElement("article");
      card.className = "qr-card";
      const title = document.createElement("strong");
      title.textContent = entry.label;
      const canvas = document.createElement("canvas");
      const caption = document.createElement("small");
      caption.textContent = "Generando código seguro…";
      const printButton = document.createElement("button");
      printButton.type = "button";
      printButton.textContent = "Imprimir este QR";
      printButton.disabled = true;
      card.append(title, canvas, caption, printButton);
      container.appendChild(card);
      try {
        const {data:token,error} = await db.rpc("bd_emitir_qr_publico",{p_tipo:entry.kind,p_mesa_id:entry.mesaId});
        if(error) throw error;
        const url = buildMenuUrl(entry.kind,entry.mesa,token);
        await QRCode.toCanvas(canvas,url,{width:220,margin:2,errorCorrectionLevel:"H"});
        caption.textContent = entry.detail + " · Código activo";
        printButton.disabled = false;
        printButton.addEventListener("click",() => printQr(entry.label,canvas));
      } catch(error) {
        caption.textContent = "No se pudo generar: " + error.message;
      }
    }
  }

  function printQr(title, canvas) {
    const data = canvas.toDataURL("image/png");
    const printWindow = window.open("", "_blank", "width=500,height=600");
    if (!printWindow) { notify("Permite ventanas emergentes para imprimir el QR.", true); return; }
    printWindow.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><title>QR ' + escapeHtml(title) + '</title><style>body{font-family:Arial;text-align:center;padding:30px}img{width:300px;height:300px}h1{font-size:24px}</style></head><body><h1>MAR Y CHELAS</h1><h2>' + escapeHtml(title) + '</h2><img src="' + data + '"><p>Escanea para abrir el menú digital</p><script>window.onload=()=>window.print()<\/script></body></html>');
    printWindow.document.close();
  }

  async function login(event) {
    event.preventDefault();
    $("loginMessage").textContent = "";
    const { data, error } = await db.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
    if (error) throw error;
    await start(data.session);
  }

  async function logout() {
    await db.auth.signOut();
    window.location.reload();
  }

  $("loginForm").addEventListener("submit", event => login(event).catch(error => $("loginMessage").textContent = error.message));
  $("logout").addEventListener("click", () => logout().catch(error => notify(error.message, true)));
  $("orderType").addEventListener("change", updateOrderFields);
  $("search").addEventListener("input", renderProducts);
  $("clearCart").addEventListener("click", () => { state.cart = []; renderCart(); });
  $("sendToCash").addEventListener("click", () => sendToCash().catch(error => notify(error.message, true)));
  $("refresh").addEventListener("click", () => loadData().then(() => notify("Catálogo y mesas actualizados.")).catch(error => notify(error.message, true)));
  $("generateQrs").addEventListener("click", () => { state.qrReady = true; renderQrs().catch(error => notify(error.message, true)); });
  db.auth.getSession().then(({ data, error }) => { if (error) throw error; if (data.session) return start(data.session); }).catch(error => $("loginMessage").textContent = error.message);
})();
