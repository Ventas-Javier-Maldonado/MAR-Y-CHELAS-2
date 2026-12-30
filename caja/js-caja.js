"use strict";
(() => {
const URL="https://cjsiycrqhzfydrfdznyb.supabase.co",KEY="sb_publishable_AO7iewGKxu4jt7AgAx5nOA_kR8afP5Y";
const db=window.supabase.createClient(URL,KEY),$=id=>document.getElementById(id);
const S={user:null,session:null,boxes:[],branches:[],box:null,shift:null,warehouse:null,warehouses:[],recipeIds:[],products:[],categories:[],cart:[],category:"all",services:[],proposals:[],selectedService:null,unread:0,timer:null};
const mx=n=>new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"}).format(Number(n)||0);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
const notify=(t,bad=false)=>{$("notice").textContent=t;$("notice").className="notice show"+(bad?" bad":"");};
const rpc=async(n,a={})=>{const {data,error}=await db.rpc(n,a);if(error)throw error;return data;};
async function permission(code){return await rpc("bd_tiene_permiso",{p_permiso:code})===true;}
function view(name){document.querySelectorAll("[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===name));["cash","sale","tables","orders","delivery","history"].forEach(n=>{$("view-"+n).hidden=n!==name;});if(name==="cash")loadCashDashboard().catch(e=>notify(e.message,true));if(name==="tables")loadTables();if(name==="orders")loadNewAccounts().catch(e=>notify(e.message,true));if(name==="delivery")loadDelivery();if(name==="history"){loadSales();loadShiftHistory().catch(e=>notify(e.message,true));loadCashMovements().catch(e=>notify(e.message,true));}}
async function loadBoxes(){
if(S.role==="mesero"){S.boxes=[];S.box=null;S.shift=null;await showWorkspace();return;}
let boxQuery=db.from("bd_cajas").select("id,codigo,nombre,activa,sucursal_id").eq("activa",true).order("nombre");
if(S.role==="cajera"){
 const {data:assigned,error:assignError}=await db.from("bd_caja_asignaciones").select("caja_id").eq("usuario_id",S.user.id).eq("activa",true);
 if(assignError)throw assignError;
 const ids=(assigned||[]).map(x=>x.caja_id);
 if(!ids.length){S.boxes=[];S.box=null;S.shift=null;$("cashSetup").hidden=true;$("openShift").hidden=true;$("workspace").hidden=true;throw Error("No tienes una caja asignada. Solicita al administrador que te asigne una.");}
 boxQuery=boxQuery.in("id",ids);
}
const {data,error}=await boxQuery;if(error)throw error;S.boxes=data||[];
$("boxPicker").hidden=true;
$("assignBoxPanel").hidden=true;
if(!S.boxes.length){$("cashSetup").hidden=false;$("createBox").hidden=![ "administrador","gerente"].includes(S.role);$("openShift").hidden=true;$("workspace").hidden=true;return;}
$("createBox").hidden=![ "administrador","gerente"].includes(S.role);
$("cashSetup").hidden=true;
const {data:open,error:oe}=await db.from("bd_caja_sesiones").select("id,caja_id,fondo_inicial,apertura_at,usuario_apertura,estado").eq("estado","abierta").eq("usuario_apertura",S.user.id).order("apertura_at",{ascending:false}).limit(1).maybeSingle();if(oe)throw oe;
if(open){S.box=S.boxes.find(x=>x.id===open.caja_id)||S.boxes[0];S.shift=open;await showWorkspace();return;}
if(S.boxes.length>1){$("boxSelect").innerHTML=S.boxes.map(x=>`<option value="${x.id}">${esc(x.nombre)} · ${esc(x.codigo)}</option>`).join("");$("boxPicker").hidden=false;$("openShift").hidden=true;$("workspace").hidden=true;return;}
S.box=S.boxes[0];$("boxTitle").textContent=S.box.nombre;$("openShift").hidden=false;$("workspace").hidden=true;
}

async function chooseBox(){const selected=S.boxes.find(x=>x.id===$("boxSelect").value);if(!selected)throw Error("Selecciona una caja válida.");S.box=selected;S.shift=null;$("boxPicker").hidden=true;$("boxTitle").textContent=S.box.nombre;if(S.role==="administrador"||S.role==="gerente")await showWorkspace();else{$("openShift").hidden=false;$("workspace").hidden=true;}}
async function createBox(){
if(!["administrador","gerente"].includes(S.role))throw Error("Solo administración o gerencia puede crear cajas.");
if(!await permission("caja.operar"))throw Error("Tu cuenta no puede configurar una caja.");
const name=$("boxName").value.trim(),code=$("boxCode").value.trim().toUpperCase();if(name.length<2||code.length<2)throw Error("Indica nombre y código de caja.");
const {data:branches,error:branchError}=await db.from("bd_sucursales").select("id,nombre").eq("activa",true).order("nombre");if(branchError)throw branchError;const realBranches=(branches||[]).filter(b=>!String(b.nombre||"").trim().toLowerCase().startsWith("[prueba]"));if(!realBranches.length)throw Error("No hay una sucursal real activa. Registra una sucursal que no sea de pruebas desde Centro de operaciones.");
const {data,error}=await db.from("bd_cajas").insert({nombre:name,codigo:code,sucursal_id:realBranches[0].id,activa:true}).select("id,codigo,nombre,activa,sucursal_id").single();if(error)throw error;S.box=data;notify("Caja creada. Ahora abre el turno con el fondo inicial.");await loadBoxes();
}
async function openCash(){const fund=Number($("openingCash").value||0);if(!Number.isFinite(fund)||fund<0)throw Error("Fondo inicial no válido.");const id=await rpc("bd_abrir_caja",{p_caja_id:S.box.id,p_fondo_inicial:fund});const {data,error}=await db.from("bd_caja_sesiones").select("id,caja_id,fondo_inicial,apertura_at,usuario_apertura,estado").eq("id",id).single();if(error)throw error;S.shift=data;showWorkspace();notify("Turno abierto correctamente.");}
async function showWorkspace(){$("openShift").hidden=!!S.shift||S.role==="mesero";$("cashSetup").hidden=true;$("workspace").hidden=false;$("communication").hidden=false;$("quickActions").hidden=false;$("showAssignPanel").hidden=!["administrador","gerente"].includes(S.role);const strip=document.querySelector(".shift-strip");if(strip)strip.hidden=!S.shift;if(S.shift)view("cash");$("shiftName").textContent=S.box?.nombre||"Área de mesas";$("shiftFund").textContent=mx(S.shift?.fondo_inicial);await loadCatalog();if(S.canCharge)await loadWarehouse();if(S.role==="mesero")view("tables");}
async function loadWarehouse(){
S.warehouse=null;S.warehouses=[];S.recipeIds=[];
if(S.box?.sucursal_id){
const {data,error}=await db.from("bd_almacenes").select("id,nombre").eq("sucursal_id",S.box.sucursal_id).eq("activo",true).order("nombre");if(error)throw error;
S.warehouses=(data||[]).filter(x=>!String(x.nombre||"").toLowerCase().startsWith("[prueba]"));
}
if(S.warehouses.length){S.warehouse=S.warehouses[0];$("warehouseSelect").innerHTML=S.warehouses.map(x=>"<option value=\""+x.id+"\">"+esc(x.nombre)+"</option>").join("");$("warehouseSelect").value=S.warehouse.id;$("warehousePickerWrap").hidden=S.warehouses.length<2;}
else{$("warehousePickerWrap").hidden=true;$("warehouseSelect").innerHTML="";}
const {data:recipes,error:recipeError}=await db.from("bd_recetas").select("articulo_final_id").eq("activa",true);if(recipeError)throw recipeError;
S.recipeIds=(recipes||[]).map(x=>x.articulo_final_id);
}
async function loadCatalog(){
const [p,c]=await Promise.all([db.from("bd_articulos").select("id,nombre,descripcion,precio,categoria_id,disponible,publicado,controla_inventario").eq("disponible",true).eq("publicado",true).gt("precio",0).order("orden").order("nombre"),db.from("bd_categorias").select("id,nombre,orden").eq("activa",true).order("orden").order("nombre")]);
if(p.error)throw p.error;if(c.error)throw c.error;S.products=(p.data||[]).filter(x=>!x.nombre.toLowerCase().includes("[prueba]"));S.categories=c.data||[];renderCategories();renderProducts();renderCart();const sel=$("accountProductSelect");if(sel)sel.innerHTML="<option value=\"\">Selecciona del menú</option>"+S.products.map(p=>"<option value=\""+p.id+"\">"+esc(p.nombre)+" · "+mx(p.precio)+"</option>").join("");
}
function renderCategories(){const all=[{id:"all",nombre:"Todos"},...S.categories];$("categories").innerHTML=all.map(c=>'<button data-category="'+esc(c.id)+'" class="'+(S.category===c.id?"active":"")+'">'+esc(c.nombre)+'</button>').join("");$("categories").querySelectorAll("button").forEach(b=>b.onclick=()=>{S.category=b.dataset.category;renderCategories();renderProducts();});}
function renderProducts(){const term=$("search").value.trim().toLowerCase(),rows=S.products.filter(p=>(S.category==="all"||p.categoria_id===S.category)&&(!term||(p.nombre+" "+(p.descripcion||"")).toLowerCase().includes(term)));$("products").innerHTML=rows.length?rows.map(p=>'<article class="product"><h3>'+esc(p.nombre)+'</h3><p>'+esc(p.descripcion||"")+'</p><div class="product-foot"><b>'+mx(p.precio)+'</b><button data-add="'+p.id+'">+</button></div></article>').join(""):'<div class="empty">No hay productos disponibles en esta búsqueda.</div>';$("products").querySelectorAll("[data-add]").forEach(b=>b.onclick=()=>addProduct(b.dataset.add));}
function addProduct(id){const p=S.products.find(x=>x.id===id);if(!p)return;const item=S.cart.find(x=>x.id===id);if(item)item.quantity++;else S.cart.push({id:p.id,name:p.nombre,price:Number(p.precio),quantity:1});renderCart();}
function changeQty(id,delta){const item=S.cart.find(x=>x.id===id);if(!item)return;item.quantity+=delta;if(item.quantity<=0)S.cart=S.cart.filter(x=>x.id!==id);renderCart();}
function renderCart(){
$("cartItems").innerHTML=S.cart.length?S.cart.map(x=>'<div class="cart-line"><div><strong>'+esc(x.name)+'</strong><small>'+mx(x.price)+' c/u</small></div><div class="qty"><button data-dec="'+x.id+'">−</button><b>'+x.quantity+'</b><button data-inc="'+x.id+'">+</button></div></div>').join(""):'<div class="empty">Agrega productos para comenzar.</div>';
$("cartItems").querySelectorAll("[data-dec]").forEach(b=>b.onclick=()=>changeQty(b.dataset.dec,-1));$("cartItems").querySelectorAll("[data-inc]").forEach(b=>b.onclick=()=>changeQty(b.dataset.inc,1));
const subtotal=S.cart.reduce((s,x)=>s+x.price*x.quantity,0),discount=Math.max(0,Number($("discount").value)||0),total=Math.max(0,subtotal-discount),received=Number($("cashReceived").value)||0;
$("subtotal").textContent=mx(subtotal);$("total").textContent=mx(total);$("change").textContent=mx($("paymentMethod").value==="efectivo"?Math.max(0,received-total):0);$("charge").disabled=!S.cart.length||!S.shift;
}
function deliveryFields(){$("deliveryFields").hidden=$("orderType").value!=="domicilio";}
function wa(phone,text){const digits=String(phone||"").replace(/\D/g,"");return digits?"https://wa.me/52"+digits.slice(-10)+"?text="+encodeURIComponent(text):"";}
function openRestaurantWhatsApp(){const phone="523118761067";const mobile=/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);const url=mobile?"https://wa.me/"+phone:"https://web.whatsapp.com/send?phone="+phone;const opened=window.open(url,"_blank","noopener,noreferrer");if(!opened)notify("Permite las ventanas emergentes para abrir WhatsApp.",true);}
async function charge(){
if(!S.canCharge)throw Error("Tu perfil no puede cobrar ventas.");
if(!S.cart.length||!S.shift)throw Error("Abre la caja y agrega productos.");
const subtotal=S.cart.reduce((s,x)=>s+x.price*x.quantity,0),discount=Math.max(0,Number($("discount").value)||0),total=Math.round((subtotal-discount)*100)/100;
if(discount>subtotal)throw Error("El descuento no puede superar el subtotal.");
const method=$("paymentMethod").value,received=Number($("cashReceived").value)||0;
if(method==="efectivo"&&received<total)throw Error("El efectivo recibido no cubre el total.");
const type=$("orderType").value,isDelivery=type==="domicilio",name=$("customerName").value.trim(),phone=$("customerPhone").value.trim(),destination=$("destination").value.trim(),zone=$("zone").value.trim(),notes=$("deliveryNotes").value.trim();
if(isDelivery&&(!name||phone.replace(/\D/g,"").length<10||destination.length<4))throw Error("Para domicilio captura nombre, teléfono y dirección completa.");
const needsWarehouse=S.cart.some(x=>{const p=S.products.find(y=>y.id===x.id);return !!p?.controla_inventario||S.recipeIds.includes(x.id);});
if(needsWarehouse&&!S.warehouse)throw Error("Hay productos con inventario o receta, pero esta sucursal no tiene un almacén operativo configurado.");
const details=S.cart.map(x=>({articulo_id:x.id,cantidad:x.quantity,descuento:0})),payments=[{metodo:method,monto:total,referencia:null}],btn=$("charge");
btn.disabled=true;btn.textContent="Registrando…";
let pedidoId=null,ventaId=null;
try{
if(isDelivery)pedidoId=await rpc("bd_crear_pedido",{p_detalles:details,p_tipo:"domicilio",p_cliente_id:null,p_mesa_id:null,p_notas:"Cliente: "+name+". Tel: "+phone+". "+notes});
try{
ventaId=await rpc("bd_registrar_venta",{p_detalles:details,p_pagos:payments,p_almacen_id:S.warehouse?.id||null,p_cliente_id:null,p_sucursal_id:S.box.sucursal_id||null,p_sesion_caja_id:S.shift.id,p_descuento:discount,p_impuestos:0,p_notas:isDelivery?"Pedido domicilio "+pedidoId+". Cliente "+name+", teléfono "+phone+".":(type==="recoger"?"Pedido para recoger.":type==="mesa"?"Pedido de mesa.":"Venta de mostrador.")});
}catch(error){if(pedidoId)throw Error("El pedido local "+pedidoId+" quedó creado, pero la venta no se registró. Revisa ese pedido antes de volver a cobrar. Detalle: "+error.message);throw error;}
if(isDelivery){
try{
await rpc("bd_crear_entrega",{p_pedido_id:pedidoId,p_direccion:destination,p_costo:0,p_referencias:zone+" "+notes});
await rpc("bd_actualizar_estado_pedido",{p_pedido_id:pedidoId,p_estado:"aceptado"});
const res=await bridge("create_service",{destination,customer_name:name,customer_phone:phone,zone,details:("Pedido "+pedidoId+" · "+S.cart.map(x=>x.quantity+"x "+x.name).join(", ")+" · Total "+mx(total)+". "+notes).slice(0,1000),ready_in_minutes:0,offered_amount:Number($("courierAmount").value)||0});
notify("Cobro registrado. Pedido "+pedidoId+" y servicio "+(res.service?.folio||"") +" publicados en Barrio Food Reparto.");
}catch(e){notify("Venta registrada ("+ventaId+"). Pedido local "+pedidoId+". Atención: "+e.message+". Revisa el pedido antes de intentar cobrar de nuevo.",true);}
}else notify("Cobro registrado correctamente. Folio de venta "+ventaId+".");
if(method==="efectivo"&&received>total)notify("Cobro registrado. Cambio: "+mx(received-total)+".");
const url=isDelivery?wa(phone,"Hola "+name+", recibimos tu pedido en Mar y Chelas 2. Total "+mx(total)+". Te avisaremos cuando avance tu entrega."):"";
S.cart=[];$("discount").value="0";$("cashReceived").value="";renderCart();
if(url){const a=document.createElement("a");a.href=url;a.target="_blank";a.rel="noopener";a.className="primary";a.textContent="Abrir WhatsApp para confirmar al cliente";a.style.display="inline-block";a.style.marginTop="10px";$("view-orders").prepend(a);}
if(isDelivery){$("orderType").value="mostrador";deliveryFields();}void loadOrders();void loadDelivery();void loadSales();
}finally{btn.disabled=false;btn.textContent="Cobrar y registrar";renderCart();}
}
async function loadTables(){
 await refreshQuickOpenAccounts();
 let tableQuery=db.from("bd_mesas").select("id,codigo,nombre,estado,activa,sucursal_id").eq("activa",true).order("codigo");
 if(S.box?.sucursal_id)tableQuery=tableQuery.eq("sucursal_id",S.box.sucursal_id);
 const [{data:t,error:te},{data:a,error:ae}]=await Promise.all([tableQuery,db.from("bd_cuentas").select("id,mesa_id,nombre,estado,total,pedido_id").eq("estado","abierta").not("mesa_id","is",null)]);
 if(te)throw te;if(ae)throw ae;
 S.tables=t||[];S.accounts=a||[];
 $("tablesList").innerHTML=S.tables.length?S.tables.map(m=>{const x=S.accounts.find(z=>z.mesa_id===m.id);return '<article class="record"><div class="record-head"><h3>'+esc(m.nombre||m.codigo)+'</h3><span class="status">'+(x?"Ocupada":"Disponible")+'</span></div><p>'+esc(m.codigo)+' · '+(x?"Cuenta "+esc(x.nombre||"abierta")+" · "+mx(x.total):"Sin cuenta abierta")+'</p><button class="primary" data-open-table="'+m.id+'">'+(x?"Ver cuenta":"Abrir cuenta")+'</button></article>';}).join(""):'<div class="empty">No hay mesas activas registradas.</div>';
 $("tablesList").querySelectorAll("[data-open-table]").forEach(b=>b.onclick=()=>openTable(b.dataset.openTable).catch(e=>notify(e.message,true)));
 await loadOpenOrderAccounts();
}
async function refreshQuickOpenAccounts(){try{const {count,error}=await db.from("bd_cuentas").select("id",{count:"exact",head:true}).eq("estado","abierta");if(error)throw error;const n=Number(count||0);$("accountsQuickBadge").hidden=!n;$("accountsQuickBadge").textContent=String(n);}catch(e){$("accountsQuickBadge").hidden=true;console.warn("No se pudo actualizar el contador de cuentas abiertas:",e.message);}}
async function loadOpenOrderAccounts(){
 await refreshQuickOpenAccounts();
 const {data,error}=await db.from("bd_cuentas").select("id,nombre,total,mesa_id,pedido_id,abierta_at").eq("estado","abierta").not("pedido_id","is",null).order("abierta_at",{ascending:false});
 if(error)throw error;
 const rows=data||[];
 $("openOrderAccountsList").innerHTML=rows.length?rows.map(x=>'<article class="record"><div class="record-head"><h3>'+esc(x.nombre||("Pedido "+String(x.pedido_id).slice(0,8).toUpperCase()))+'</h3><span class="status">Abierta</span></div><p>'+mx(x.total)+' · '+new Date(x.abierta_at).toLocaleString("es-MX")+'</p><button class="primary" data-open-order-account="'+x.id+'">Abrir cuenta</button></article>').join(""):'<div class="empty">Todavía no hay pedidos aceptados como cuentas abiertas.</div>';
 $("openOrderAccountsList").querySelectorAll("[data-open-order-account]").forEach(b=>b.onclick=()=>loadAccount(b.dataset.openOrderAccount).catch(e=>notify(e.message,true)));
}
async function openTable(tableId){let account=S.accounts.find(x=>x.mesa_id===tableId);if(!account){const name=prompt("Nombre o referencia de la cuenta (opcional):","");if(name===null)return;const id=await rpc("bd_abrir_cuenta",{p_mesa_id:tableId,p_nombre:name.trim()||null});account={id,mesa_id:tableId};}await loadAccount(account.id);}
async function loadAccount(id){const [{data:a,error:ae},{data:d,error:de}]=await Promise.all([db.from("bd_cuentas").select("id,mesa_id,nombre,total,estado").eq("id",id).single(),db.from("bd_cuenta_detalles").select("nombre_articulo,cantidad,precio_unitario,notas").eq("cuenta_id",id).order("created_at")]);if(ae)throw ae;if(de)throw de;S.currentAccount=a;const mesa=S.tables.find(x=>x.id===a.mesa_id);$("accountTitle").textContent=(mesa?.nombre||mesa?.codigo||"Mesa")+" · "+(a.nombre||"Cuenta");$("accountItems").innerHTML=(d||[]).length?d.map(x=>'<div class="cart-line"><div><strong>'+esc(x.nombre_articulo)+'</strong><small>'+x.cantidad+' × '+mx(x.precio_unitario)+'</small></div><b>'+mx(Number(x.cantidad)*Number(x.precio_unitario))+'</b></div>').join(""):'<div class="empty">Cuenta sin productos.</div>';$("accountTotal").textContent=mx(a.total);$("accountCharge").hidden=!S.canCharge||!S.shift;$("moveTable").innerHTML='<option value="">Mover a otra mesa…</option>'+S.tables.filter(x=>x.id!==a.mesa_id).map(x=>'<option value="'+x.id+'">'+esc(x.nombre||x.codigo)+'</option>').join("");$("accountPanel").hidden=false;}
async function addAccountItem(){const product=$("accountProductSelect").value;if(!product)throw Error("Selecciona un producto.");const quantity=Number($("accountQuantity").value||1);if(quantity<=0)throw Error("Cantidad inválida.");await rpc("bd_agregar_articulo_cuenta",{p_cuenta_id:S.currentAccount.id,p_articulo_id:product,p_cantidad:quantity,p_notas:$("accountNotes").value.trim()||null});await loadAccount(S.currentAccount.id);await loadTables();notify("Producto agregado a la cuenta.");}
async function moveAccount(){const target=$("moveTable").value;if(!target)throw Error("Selecciona una mesa de destino.");await rpc("bd_mover_cuenta_mesa",{p_cuenta_id:S.currentAccount.id,p_mesa_destino_id:target});await loadTables();await loadAccount(S.currentAccount.id);notify("Cuenta movida de mesa. El cambio queda en auditoría.");}

async function chargeAccount(){if(!S.canCharge||!S.shift)throw Error("Solo caja o administración pueden cobrar una cuenta y deben tener turno abierto.");const amount=Number(S.currentAccount?.total||0);if(amount<=0)throw Error("La cuenta no tiene saldo.");const method=prompt("Método de pago: efectivo, transferencia o tarjeta","efectivo");if(!method)return;const payment=method.trim().toLowerCase();if(!["efectivo","transferencia","tarjeta"].includes(payment))throw Error("Método de pago no válido.");const sale=await rpc("bd_cobrar_cuenta",{p_cuenta_id:S.currentAccount.id,p_pagos:[{metodo:payment,monto:amount,referencia:null}],p_almacen_id:S.warehouse?.id||null,p_sesion_caja_id:S.shift.id,p_descuento:0,p_impuestos:0});notify("Cuenta cobrada y cerrada. Venta "+sale+".");$("accountPanel").hidden=true;await loadTables();}
async function loadNewAccounts(){
 const {data,error}=await db.from("bd_pedidos").select("id,tipo,estado,subtotal,total,notas,created_at,mesa_id").eq("estado","nuevo").order("created_at",{ascending:true}).limit(60);
 if(error)throw error;
 const rows=data||[];
 $("newAccountsBadge").hidden=!rows.length;
 $("newAccountsBadge").textContent=String(rows.length);
 $("ordersList").innerHTML=rows.length?rows.map(x=>{
  const note=String(x.notas||"");
  const match=note.match(/(?:tel(?:éfono)?\\s*[:.]?\\s*)([+\\d\\s()-]{10,})/i);
  const phone=match?match[1].replace(/\\D/g,"").slice(-10):"";
  const message="Hola, recibimos tu pedido "+String(x.id).slice(0,8).toUpperCase()+" en Mar y Chelas. Total: "+mx(x.total)+". En breve lo atenderemos.";
  const whatsapp=phone?'<a class="secondary" target="_blank" rel="noopener" href="'+wa(phone,message)+'">Abrir WhatsApp</a>':'<button class="secondary" type="button" disabled>Sin teléfono registrado</button>';
  return '<article class="record"><div class="record-head"><h3>Pedido '+esc(x.id.slice(0,8).toUpperCase())+' · '+esc(x.tipo)+'</h3><span class="status">Pendiente</span></div><p>'+mx(x.total)+' · '+new Date(x.created_at).toLocaleString("es-MX")+'</p><p>'+esc(note||"Sin notas del cliente")+'</p><div class="record-actions"><button class="primary" data-accept-order="'+x.id+'">Aceptar y abrir cuenta</button>'+whatsapp+'</div></article>';
 }).join(""):'<div class="empty">No hay pedidos pendientes de aceptar.</div>';
 $("ordersList").querySelectorAll("[data-accept-order]").forEach(btn=>btn.onclick=async()=>{
  btn.disabled=true;btn.textContent="Aceptando…";
  try{await rpc("bd_actualizar_estado_pedido",{p_pedido_id:btn.dataset.acceptOrder,p_estado:"aceptado"});notify("Pedido aceptado y convertido en cuenta abierta.");await loadNewAccounts();await loadOpenOrderAccounts();}
  catch(e){btn.disabled=false;btn.textContent="Aceptar y abrir cuenta";notify(e.message,true);}
 });
}
async function loadOrders(){await loadNewAccounts();}
async function _legacyLoadOrders(){const {data,error}=await db.from("bd_pedidos").select("id,tipo,estado,subtotal,total,notas,created_at").order("created_at",{ascending:false}).limit(40);if(error)throw error;$("ordersList").innerHTML=(data||[]).length?data.map(x=>'<article class="record"><div class="record-head"><h3>Pedido '+esc(x.id.slice(0,8).toUpperCase())+' · '+esc(x.tipo)+'</h3><span class="status">'+esc(x.estado)+'</span></div><p>'+mx(x.total)+' · '+new Date(x.created_at).toLocaleString("es-MX")+'</p><p>'+esc(x.notas||"")+'</p></article>').join(""):'<div class="empty">Todavía no hay pedidos registrados.</div>';}
async function loadSales(){let salesQuery=db.from("bd_ventas").select("id,folio,estado,total,fecha_venta,notas,sucursal_id").order("fecha_venta",{ascending:false}).limit(50);if(S.box?.sucursal_id)salesQuery=salesQuery.eq("sucursal_id",S.box.sucursal_id);const {data,error}=await salesQuery;if(error)throw error;$("salesList").innerHTML=(data||[]).length?data.map(x=>'<article class="record"><div class="record-head"><h3>Venta '+esc(x.folio||x.id.slice(0,8).toUpperCase())+'</h3><span class="status">'+esc(x.estado)+'</span></div><p>'+mx(x.total)+' · '+new Date(x.fecha_venta).toLocaleString("es-MX")+'</p><p>'+esc(x.notas||"")+'</p></article>').join(""):'<div class="empty">Todavía no hay ventas registradas.</div>';}
async function loadCashDashboard(){
if(!S.shift){$("cashGrandTotal").textContent=mx(0);return;}
const {data:sales,error:se}=await db.from("bd_ventas").select("id,folio,total,estado,fecha_venta").eq("sesion_caja_id",S.shift.id).order("fecha_venta",{ascending:false});
if(se)throw se;
const paidSales=(sales||[]).filter(x=>x.estado==="registrada");
const saleIds=paidSales.map(x=>x.id);
let payments=[];
if(saleIds.length){const p=await db.from("bd_pagos").select("venta_id,metodo,monto").in("venta_id",saleIds);if(p.error)throw p.error;payments=p.data||[];}
const sums={efectivo:0,transferencia:0,tarjeta:0};
payments.forEach(p=>{const method=String(p.metodo||"").toLowerCase();if(Object.prototype.hasOwnProperty.call(sums,method))sums[method]+=Number(p.monto||0);});
const total=Object.values(sums).reduce((a,b)=>a+b,0);
const [{count:openCount,error:oe},{data:movements,error:me}]=await Promise.all([
db.from("bd_cuentas").select("id",{count:"exact",head:true}).eq("estado","abierta"),
db.from("bd_movimientos_caja").select("tipo,monto,metodo_pago").eq("sesion_caja_id",S.shift.id)
]);
if(oe)throw oe;if(me)throw me;
let cashIn=0,cashOut=0;
(movements||[]).forEach(m=>{if(String(m.metodo_pago||"").toLowerCase()!=="efectivo")return;if(m.tipo==="entrada")cashIn+=Number(m.monto||0);if(m.tipo==="salida")cashOut+=Number(m.monto||0);});
const expected=Number(S.shift.fondo_inicial||0)+sums.efectivo+cashIn-cashOut;
$("cashGrandTotal").textContent=mx(total);
$("cashPaidCash").textContent=mx(sums.efectivo);
$("cashPaidTransfer").textContent=mx(sums.transferencia);
$("cashPaidCard").textContent=mx(sums.tarjeta);
$("cashOpeningFund").textContent=mx(S.shift.fondo_inicial);
$("cashExpected").textContent=mx(expected);
$("cashTransactionCount").textContent=payments.length+" transacciones";
$("cashOpenAccounts").textContent=String(openCount||0);
$("cashClosedOrders").textContent=String(paidSales.length);
$("cashTransactions").textContent=String(payments.length);
const transferRows=payments.filter(p=>String(p.metodo||"").toLowerCase()==="transferencia");
const saleMap=new Map(paidSales.map(s=>[s.id,s]));
$("transferRows").innerHTML=transferRows.length?transferRows.map(p=>{const sale=saleMap.get(p.venta_id);return '<article class="record"><div class="record-head"><h3>'+esc(sale?.folio||("Venta "+String(p.venta_id).slice(0,8)))+'</h3><b>'+mx(p.monto)+'</b></div><p>Transferencia · '+(sale?.fecha_venta?new Date(sale.fecha_venta).toLocaleString("es-MX"):"Fecha no disponible")+'</p></article>';}).join(""):'<div class="empty">No hay transferencias registradas en este turno.</div>';
}
async function loadCashMovements(){
 const panel=$("cashMovementPanel"),form=$("cashMovementForm");
 if(!await permission("caja.leer")){panel.hidden=true;return;}
 panel.hidden=false;form.hidden=!(S.shift&&S.canCharge);
 let query=db.from("bd_movimientos_caja").select("id,tipo,concepto,monto,metodo_pago,created_at,sesion_caja_id").order("created_at",{ascending:false}).limit(50);
 if(S.shift)query=query.eq("sesion_caja_id",S.shift.id);
 const {data,error}=await query;if(error)throw error;
 const rows=data||[];
 $("cashMovementRows").innerHTML=rows.length?rows.map(x=>'<article class="record"><div class="record-head"><h3>'+esc(x.tipo==="entrada"?"Entrada":"Salida")+' · '+mx(x.monto)+'</h3><span class="status">'+esc(x.metodo_pago)+'</span></div><p>'+esc(x.concepto)+'</p><p class="small">'+new Date(x.created_at).toLocaleString("es-MX")+'</p></article>').join(""):'<div class="empty">No hay movimientos de caja registrados.</div>';
}
async function registerCashMovement(event){
 event.preventDefault();
 if(!S.shift)throw Error("Abre un turno de caja antes de registrar movimientos.");
 if(!await permission("caja.operar"))throw Error("Tu cuenta no tiene permiso para operar caja.");
 const concept=$("cashMovementConcept").value.trim(),amount=Number($("cashMovementAmount").value);
 if(concept.length<2||!Number.isFinite(amount)||amount<=0)throw Error("Indica un concepto y un monto válido.");
 const {data,error}=await db.rpc("bd_registrar_movimiento_caja",{p_sesion_caja_id:S.shift.id,p_tipo:$("cashMovementType").value,p_concepto:concept,p_monto:amount,p_metodo_pago:$("cashMovementMethod").value});
 if(error)throw error;
 $("cashMovementForm").reset();
 await loadCashMovements();
 notify("Movimiento registrado. Se considerará en el cierre de caja.");
}
async function loadShiftHistory(){
if(!["administrador","gerente"].includes(S.role)){$("shiftHistoryPanel").hidden=true;return;}
$("shiftHistoryPanel").hidden=false;
const {data:sessions,error}=await db.from("bd_caja_sesiones").select("id,caja_id,usuario_apertura,apertura_at,cierre_at,fondo_inicial,efectivo_esperado,efectivo_contado,diferencia,estado,observaciones").order("apertura_at",{ascending:false}).limit(50);
if(error)throw error;
const rows=sessions||[];
if(!rows.length){$("shiftHistoryList").innerHTML='<div class="empty">Todavía no hay turnos registrados.</div>';return;}
const ids=rows.map(x=>x.id);
const [boxes,profiles,sales]=await Promise.all([
db.from("bd_cajas").select("id,nombre"),
db.from("bd_perfiles").select("id,nombre,email"),
db.from("bd_ventas").select("id,sesion_caja_id,total,estado").in("sesion_caja_id",ids)
]);
if(boxes.error)throw boxes.error;if(profiles.error)throw profiles.error;if(sales.error)throw sales.error;
const saleRows=(sales.data||[]).filter(x=>x.estado==="registrada");
const saleIds=saleRows.map(x=>x.id);
let payments=[];
if(saleIds.length){const p=await db.from("bd_pagos").select("venta_id,metodo,monto").in("venta_id",saleIds);if(p.error)throw p.error;payments=p.data||[];}
const boxMap=new Map((boxes.data||[]).map(x=>[x.id,x.nombre]));
const profileMap=new Map((profiles.data||[]).map(x=>[x.id,x.nombre||x.email||"Usuario"]));
const bySale=new Map();for(const p of payments){if(!bySale.has(p.venta_id))bySale.set(p.venta_id,{efectivo:0,tarjeta:0,transferencia:0,otro:0});const bucket=bySale.get(p.venta_id);bucket[p.metodo]=(bucket[p.metodo]||0)+Number(p.monto||0);}
$("shiftHistoryList").innerHTML=rows.map(s=>{
const ownSales=saleRows.filter(v=>v.sesion_caja_id===s.id);
const totals={efectivo:0,tarjeta:0,transferencia:0,otro:0};
ownSales.forEach(v=>{const p=bySale.get(v.id)||{};Object.keys(totals).forEach(k=>totals[k]+=Number(p[k]||0));});
return '<article class="record"><div class="record-head"><h3>'+esc(boxMap.get(s.caja_id)||"Caja")+' · '+esc(profileMap.get(s.usuario_apertura)||"Personal")+'</h3><span class="status">'+esc(s.estado)+'</span></div><p>Apertura: '+new Date(s.apertura_at).toLocaleString("es-MX")+' · Cierre: '+(s.cierre_at?new Date(s.cierre_at).toLocaleString("es-MX"):"Turno abierto")+'</p><p>Ventas: '+mx(ownSales.reduce((n,v)=>n+Number(v.total||0),0))+' ('+ownSales.length+') · Efectivo: '+mx(totals.efectivo)+' · Tarjeta: '+mx(totals.tarjeta)+' · Transferencia: '+mx(totals.transferencia)+' · Otros: '+mx(totals.otro)+'</p><p>Fondo inicial: '+mx(s.fondo_inicial)+' · Efectivo esperado: '+(s.efectivo_esperado==null?"Pendiente":mx(s.efectivo_esperado))+' · Contado: '+(s.efectivo_contado==null?"Pendiente":mx(s.efectivo_contado))+' · Diferencia: '+(s.diferencia==null?"Pendiente":mx(s.diferencia))+'</p><p>'+esc(s.observaciones||"")+'</p></article>';
}).join("");
}
async function bridge(action,payload={}){const {data:{session}}=await db.auth.getSession();if(!session)throw Error("Tu sesión expiró.");const response=await fetch(URL+"/functions/v1/bd-reparto-bridge",{method:"POST",headers:{"Content-Type":"application/json","apikey":KEY,"Authorization":"Bearer "+session.access_token},body:JSON.stringify(Object.assign({action},payload))});const result=await response.json().catch(()=>({}));if(!response.ok||result.ok!==true)throw Error(result.error||"No respondió la integración de Reparto.");return result;}
async function loadDelivery(){try{const result=await bridge("list_services");S.services=result.services||[];S.proposals=result.proposals||[];S.unread=result.unread_count||0;$("deliveryBadge").hidden=!S.unread;$("deliveryBadge").textContent=String(S.unread);$("messagesQuickBadge").hidden=true;renderDelivery();}catch(e){$("messagesQuickBadge").hidden=true;$("deliveryList").innerHTML='<div class="empty">La conexión con Reparto aún no está activa: '+esc(e.message)+'. La caja y los cobros siguen disponibles.</div>';}}
function renderDelivery(){const rows=S.services.slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at));$("deliveryList").innerHTML=rows.length?rows.map(s=>{const proposals=S.proposals.filter(p=>p.service_id===s.id&&p.status==="pending");return '<article class="record"><div class="record-head"><h3>'+esc(s.folio)+' · '+esc(s.destination)+'</h3><span class="status">'+esc(s.status)+'</span></div><p>'+esc(s.zone||"Sin zona")+' · Listo en '+s.ready_in_minutes+' min · Oferta '+mx(s.offered_amount)+'</p><p>'+esc(s.customer_name||"")+' '+esc(s.customer_phone||"")+'</p><div class="record-actions"><button class="secondary" data-messages="'+s.id+'">Abrir chat'+(s.unread_count?" ("+s.unread_count+")":"")+'</button>'+proposals.map(p=>'<button class="primary" data-accept="'+p.id+'">Aceptar '+esc(p.courier_name||"repartidor")+' · '+mx(p.proposed_amount)+'</button>').join("")+'</div></article>';}).join(""):'<div class="empty">No hay servicios de reparto todavía.</div>';$("deliveryList").querySelectorAll("[data-messages]").forEach(b=>b.onclick=()=>openChat(b.dataset.messages));$("deliveryList").querySelectorAll("[data-accept]").forEach(b=>b.onclick=()=>acceptProposal(b.dataset.accept));}
async function acceptProposal(id){if(!confirm("¿Confirmas la asignación de este repartidor?"))return;await bridge("accept_proposal",{proposal_id:id});notify("Repartidor asignado. El chat del servicio ya está habilitado.");await loadDelivery();}
async function openChat(id){S.selectedService=id;const service=S.services.find(x=>x.id===id);$("chatTitle").textContent=service?.folio||"Servicio";$("chatPanel").hidden=false;const result=await bridge("list_messages",{service_id:id});drawMessages(result);$("messageForm").hidden=!service||!["assigned","picked_up","in_transit"].includes(service.status);await loadDelivery();}
function drawMessages(result){$("messages").innerHTML=(result.messages||[]).map(m=>'<div class="message-bubble '+(m.sender_user_id===result.integration_user_id?"mine":"")+'">'+esc(m.body)+'<small>'+new Date(m.created_at).toLocaleString("es-MX")+'</small></div>').join("");$("messages").scrollTop=$("messages").scrollHeight;}
async function sendMessage(e){e.preventDefault();if(!S.selectedService)return;const body=$("messageText").value.trim();if(!body)return;await bridge("send_message",{service_id:S.selectedService,body});$("messageText").value="";await openChat(S.selectedService);}
async function refreshOpenChat(){if(!S.selectedService)return;try{const result=await bridge("list_messages",{service_id:S.selectedService});drawMessages(result);}catch{}}
async function closeCash(){if(!confirm("¿Deseas cerrar el turno de caja?"))return;const value=prompt("Efectivo contado en caja (MXN):","0");if(value===null)return;const counted=Number(value);if(!Number.isFinite(counted)||counted<0)throw Error("Cantidad contada no válida.");const result=await rpc("bd_cerrar_caja",{p_sesion_caja_id:S.shift.id,p_efectivo_contado:counted,p_observaciones:null});notify("Caja cerrada. Efectivo esperado "+mx(result.efectivo_esperado)+"; diferencia "+mx(result.diferencia)+".");S.shift=null;await loadBoxes();}
async function start(session){S.session=session;S.user=session.user;const {data:profile,error}=await db.from("bd_perfiles").select("activo").eq("id",S.user.id).maybeSingle();if(error)throw error;if(!profile?.activo)throw Error("Tu perfil no está activo.");const {data:assignments,error:roleError}=await db.from("bd_usuario_roles").select("rol_id").eq("usuario_id",S.user.id).eq("activo",true);if(roleError)throw roleError;const ids=(assignments||[]).map(x=>x.rol_id);const {data:roles,error:rolesError}=await db.from("bd_roles").select("codigo").in("id",ids);if(rolesError)throw rolesError;const codes=(roles||[]).map(x=>x.codigo);S.role=codes.includes("administrador")||codes.includes("propietario")?"administrador":codes.includes("gerente")?"gerente":(codes.includes("cajera")||codes.includes("operador"))?"cajera":codes.includes("mesero")?"mesero":"";if(!S.role)throw Error("Tu cuenta no tiene un perfil operativo autorizado.");$("operationsLink").hidden=!["administrador","gerente"].includes(S.role);$("showAssignPanel").hidden=!["administrador","gerente"].includes(S.role);S.canCharge=S.role==="administrador"||(S.role==="gerente"&&await permission("ventas.crear")&&await permission("caja.operar")&&await permission("caja.leer"))||(S.role==="cajera"&&await permission("ventas.crear")&&await permission("caja.operar")&&await permission("caja.leer"));if(S.role==="mesero"&&!(await permission("cuentas.gestionar")||await permission("mesas.gestionar")))throw Error("Tu cuenta no tiene permiso para gestionar cuentas de mesa.");if(!S.canCharge&&S.role!=="mesero")throw Error("Tu cuenta no tiene permisos de caja.");$("loginPanel").hidden=true;$("app").hidden=false;$("logout").hidden=false;$("sessionLabel").textContent=(S.user.email||"Sesión activa")+" · "+S.role;document.querySelectorAll("[data-view]").forEach(b=>{b.disabled=(S.role==="mesero"&&b.dataset.view!=="tables")||(!S.canCharge&&["sale","history"].includes(b.dataset.view));});if(S.canCharge){await loadBoxes();if(["administrador","gerente"].includes(S.role))await loadAssignmentPanel();if(S.shift)await loadDelivery();}else{await showWorkspace();}S.timer=setInterval(()=>{if(S.session){void loadDelivery();if(S.selectedService)void refreshOpenChat();}},12000);}
async function login(e){e.preventDefault();$("loginMessage").textContent="";const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)throw error;await start(data.session);}
async function logout(){clearInterval(S.timer);await db.auth.signOut();location.reload();}
async function loadAssignmentPanel(){
 if(!["administrador","gerente"].includes(S.role)){$("assignBoxPanel").hidden=true;return;}
 $("assignBoxPanel").hidden=true;
 const [{data:boxes,error:be},{data:users,error:ue}]=await Promise.all([
  db.from("bd_cajas").select("id,nombre,codigo").eq("activa",true).order("nombre"),
  db.from("bd_perfiles").select("id,nombre,email,activo").eq("activo",true).order("email")
 ]);
 if(be)throw be;if(ue)throw ue;
 $("assignBoxSelect").innerHTML=(boxes||[]).map(b=>'<option value="'+b.id+'">'+esc(b.nombre)+' · '+esc(b.codigo)+'</option>').join("");
 $("assignUserSelect").innerHTML=(users||[]).map(u=>'<option value="'+u.id+'">'+esc(u.nombre||u.email)+' · '+esc(u.email)+'</option>').join("");
 const {data:assignments,error}=await db.from("bd_caja_asignaciones").select("id,caja_id,usuario_id,activa");
 if(error)throw error;
 const boxMap=new Map((boxes||[]).map(b=>[b.id,b]));
 const userMap=new Map((users||[]).map(u=>[u.id,u]));
 $("assignmentsList").innerHTML=(assignments||[]).map(a=>{const b=boxMap.get(a.caja_id),u=userMap.get(a.usuario_id);return '<article class="record"><div class="record-head"><h3>'+esc(b?.nombre||"Caja")+' · '+esc(u?.nombre||u?.email||"Personal")+'</h3><span class="status">'+(a.activa?"Activa":"Inactiva")+'</span></div><p>'+esc(u?.email||"")+'</p><button class="secondary" data-toggle-assignment="'+a.id+'" data-active="'+a.activa+'">'+(a.activa?"Retirar asignación":"Reactivar asignación")+'</button></article>';}).join("")||'<div class="empty">Todavía no hay asignaciones.</div>';
 $("assignmentsList").querySelectorAll("[data-toggle-assignment]").forEach(btn=>btn.onclick=async()=>{const {error}=await db.from("bd_caja_asignaciones").update({activa:btn.dataset.active!=="true"}).eq("id",btn.dataset.toggleAssignment);if(error)throw error;await loadAssignmentPanel();});
}
async function saveAssignment(e){
 e.preventDefault();
 if(!["administrador","gerente"].includes(S.role))throw Error("No autorizado.");
 const caja_id=$("assignBoxSelect").value,usuario_id=$("assignUserSelect").value;
 if(!caja_id||!usuario_id)throw Error("Selecciona una caja y una persona.");
 const {error}=await db.from("bd_caja_asignaciones").upsert({caja_id,usuario_id,activa:true},{onConflict:"caja_id,usuario_id"});
 if(error)throw error;
 notify("Caja asignada correctamente.");
 await loadAssignmentPanel();
}
function bind(){
$("selectBox").onclick=()=>chooseBox().catch(e=>notify(e.message,true));
$("assignmentForm").onsubmit=e=>saveAssignment(e).catch(err=>notify(err.message,true));
$("showAssignPanel").onclick=()=>{$("assignBoxPanel").hidden=!$("assignBoxPanel").hidden;};
$("refreshCashDashboard").onclick=()=>loadCashDashboard().catch(e=>notify(e.message,true));
$("showTransfers").onclick=()=>{const panel=$("transferDetails"),open=panel.hidden;panel.hidden=!open;$("showTransfers").setAttribute("aria-expanded",String(open));$("transferChevron").textContent=open?"⌃":"⌄";};
$("printCashCut").onclick=()=>{loadCashDashboard().then(()=>window.print()).catch(e=>notify(e.message,true));};
$("warehouseSelect").onchange=()=>{S.warehouse=S.warehouses.find(x=>x.id===$("warehouseSelect").value)||null;};
$("loginForm").onsubmit=e=>login(e).catch(err=>$("loginMessage").textContent=err.message);
$("refreshTables").onclick=()=>loadTables().catch(e=>notify(e.message,true));$("refreshOpenOrderAccounts").onclick=()=>loadOpenOrderAccounts().catch(e=>notify(e.message,true));$("addAccountProduct").onclick=()=>addAccountItem().catch(e=>notify(e.message,true));$("moveAccount").onclick=()=>moveAccount().catch(e=>notify(e.message,true));$("accountCharge").onclick=()=>chargeAccount().catch(e=>notify(e.message,true));$("closeAccount").onclick=()=>{$("accountPanel").hidden=true;S.currentAccount=null;};$("createBox").onclick=()=>createBox().catch(e=>notify(e.message,true));$("openCash").onclick=()=>openCash().catch(e=>notify(e.message,true));$("closeCash").onclick=()=>closeCash().catch(e=>notify(e.message,true));$("logout").onclick=logout;
document.querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>view(b.dataset.view));
$("search").oninput=renderProducts;$("clearCart").onclick=()=>{S.cart=[];renderCart();};$("discount").oninput=renderCart;$("cashReceived").oninput=renderCart;$("paymentMethod").onchange=()=>{$("cashReceivedWrap").hidden=$("paymentMethod").value!=="efectivo";renderCart();};$("orderType").onchange=deliveryFields;
$("charge").onclick=()=>charge().catch(e=>notify(e.message,true));$("refreshOrders").onclick=()=>loadOrders().catch(e=>notify(e.message,true));$("refreshDelivery").onclick=loadDelivery;$("refreshSales").onclick=()=>loadSales().catch(e=>notify(e.message,true));$("refreshShiftHistory").onclick=()=>loadShiftHistory().catch(e=>notify(e.message,true));$("refreshCashMovements").onclick=()=>loadCashMovements().catch(e=>notify(e.message,true));$("cashMovementForm").onsubmit=e=>registerCashMovement(e).catch(err=>notify(err.message,true));
$("closeChat").onclick=()=>{$("chatPanel").hidden=true;S.selectedService=null;};$("messageForm").onsubmit=e=>sendMessage(e).catch(err=>notify(err.message,true));$("accountsQuick").onclick=()=>view("tables");$("messagesQuick").onclick=openRestaurantWhatsApp;$("communication").onclick=()=>view("delivery");$("cashReceivedWrap").hidden=false;
}
async function boot(){bind();const {data,error}=await db.auth.getSession();if(error)throw error;if(data.session){try{await start(data.session);}catch(e){notify(e.message,true);await db.auth.signOut();$("loginPanel").hidden=false;$("app").hidden=true;}}db.auth.onAuthStateChange((_event,session)=>{if(!session){S.session=null;clearInterval(S.timer);}});}
boot().catch(e=>{$("loginMessage").textContent=e.message||"No se pudo iniciar la aplicación.";});
})();