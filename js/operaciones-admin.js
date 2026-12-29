"use strict";
(() => {
const URL="https://cjsiycrqhzfydrfdznyb.supabase.co";
const KEY="sb_publishable_AO7iewGKxu4jt7AgAx5nOA_kR8afP5Y";
const db=window.supabase.createClient(URL,KEY);
const $=id=>document.getElementById(id);
const state={user:null,permissions:{},branches:[],boxes:[],warehouses:[],tables:[],clients:[],qr:[],devices:[]};
const money=n=>new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"}).format(Number(n)||0);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]));
function notice(text,bad=false){const el=$("notice");el.textContent=text;el.className="notice show"+(bad?" error":"");}
function localNotice(id,text,bad=false){const el=$(id);if(!el)return;el.textContent=text;el.className="notice show"+(bad?" error":"");}
async function has(code){if(code in state.permissions)return state.permissions[code];const {data,error}=await db.rpc("bd_tiene_permiso",{p_permiso:code});if(error)throw error;state.permissions[code]=data===true;return state.permissions[code];}
async function requirePermission(code){if(!(await has(code)))throw new Error("Tu cuenta no tiene el permiso "+code+".");}
function setTab(name){if(!document.getElementById("tab-"+name))name="branches";document.querySelectorAll("[data-tab]").forEach(b=>b.classList.toggle("active",b.dataset.tab===name));document.querySelectorAll(".tab-panel").forEach(p=>p.hidden=p.id!=="tab-"+name);if(name==="reports")loadReport().catch(e=>notice(e.message,true));}
function rows(id,data,render,empty){$(id).innerHTML=data.length?data.map(render).join(""):'<tr><td colspan="8">'+esc(empty||"Sin registros.")+'</td></tr>';}
function branchOptions(id){const select=$(id);select.innerHTML=state.branches.filter(x=>x.activa).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.nombre)+" · "+esc(x.codigo)+'</option>').join("");if(!select.options.length)select.innerHTML='<option value="">Primero registra una sucursal</option>';}
function metric(label,value){return '<div class="metric"><b>'+esc(value)+'</b><span class="small">'+esc(label)+'</span></div>';}
async function loadBranches(){
 if(!(await has("negocio.leer")))return;
 const {data,error}=await db.from("bd_sucursales").select("id,codigo,nombre,direccion,telefono,activa").order("nombre");if(error)throw error;
 state.branches=data||[];
 rows("branchRows",state.branches,x=>'<tr><td>'+esc(x.codigo)+'</td><td>'+esc(x.nombre)+'</td><td>'+esc(x.direccion||"—")+'</td><td>'+esc(x.telefono||"—")+'</td><td>'+(x.activa?"Activa":"Inactiva")+'</td><td><div class="row-actions"><button class="'+(x.activa?"danger":"secondary")+'" data-branch="'+esc(x.id)+'" data-active="'+x.activa+'">'+(x.activa?"Desactivar":"Reactivar")+'</button></div></td></tr>');
 ["boxBranch","warehouseBranch","tableBranch"].forEach(branchOptions);
 document.querySelectorAll("[data-branch]").forEach(b=>b.onclick=()=>toggle("bd_sucursales","activa",b.dataset.branch,b.dataset.active!=="true","sucursales.gestionar",loadBranches));
}
async function loadBoxes(){
 if(!(await has("caja.leer")))return;
 const {data,error}=await db.from("bd_cajas").select("id,codigo,nombre,activa,sucursal_id").order("nombre");if(error)throw error;state.boxes=data||[];
 rows("boxRows",state.boxes,x=>'<tr><td>'+esc(x.codigo)+'</td><td>'+esc(x.nombre)+'</td><td>'+esc(state.branches.find(b=>b.id===x.sucursal_id)?.nombre||"Sin sucursal")+'</td><td>'+(x.activa?"Activa":"Inactiva")+'</td><td><button class="'+(x.activa?"danger":"secondary")+'" data-box="'+esc(x.id)+'" data-active="'+x.activa+'">'+(x.activa?"Desactivar":"Reactivar")+'</button></td></tr>');
 document.querySelectorAll("[data-box]").forEach(b=>b.onclick=()=>toggle("bd_cajas","activa",b.dataset.box,b.dataset.active!=="true","caja.operar",loadBoxes));
}
async function loadWarehouses(){
 if(!(await has("inventario.leer")))return;
 const {data,error}=await db.from("bd_almacenes").select("id,codigo,nombre,descripcion,activo,sucursal_id").order("nombre");if(error)throw error;state.warehouses=data||[];
 rows("warehouseRows",state.warehouses,x=>'<tr><td>'+esc(x.codigo)+'</td><td>'+esc(x.nombre)+'<div class="small">'+esc(x.descripcion||"")+'</div></td><td>'+esc(state.branches.find(b=>b.id===x.sucursal_id)?.nombre||"Sin sucursal")+'</td><td>'+(x.activo?"Activo":"Inactivo")+'</td><td><button class="'+(x.activo?"danger":"secondary")+'" data-warehouse="'+esc(x.id)+'" data-active="'+x.activo+'">'+(x.activo?"Desactivar":"Reactivar")+'</button></td></tr>');
 document.querySelectorAll("[data-warehouse]").forEach(b=>b.onclick=()=>toggle("bd_almacenes","activo",b.dataset.warehouse,b.dataset.active!=="true","sucursales.gestionar",loadWarehouses));
}
async function loadTables(){
 if(!(await has("mesas.gestionar")) && !(await has("pedidos.gestionar")))return;
 const {data,error}=await db.from("bd_mesas").select("id,codigo,nombre,sucursal_id,capacidad,estado,activa").order("codigo");if(error)throw error;state.tables=data||[];
 rows("tableRows",state.tables,x=>'<tr><td>'+esc(x.codigo)+'</td><td>'+esc(x.nombre)+'</td><td>'+esc(state.branches.find(b=>b.id===x.sucursal_id)?.nombre||"Sin sucursal")+'</td><td>'+esc(x.capacidad||"—")+'</td><td>'+esc(x.estado)+(x.activa?"":" · inactiva")+'</td><td><button class="'+(x.activa?"danger":"secondary")+'" data-table="'+esc(x.id)+'" data-active="'+x.activa+'">'+(x.activa?"Desactivar":"Reactivar")+'</button></td></tr>');
 document.querySelectorAll("[data-table]").forEach(b=>b.onclick=()=>toggle("bd_mesas","activa",b.dataset.table,b.dataset.active!=="true","mesas.gestionar",loadTables));
}
async function loadClients(){
 if(!(await has("clientes.leer")))return;
 const {data,error}=await db.from("bd_clientes").select("id,nombre,telefono,correo,direccion,activo").order("nombre").limit(500);if(error)throw error;state.clients=data||[];
 rows("clientRows",state.clients,x=>'<tr><td>'+esc(x.nombre)+'</td><td>'+esc(x.telefono||"—")+'</td><td>'+esc(x.correo||"—")+'</td><td>'+esc(x.direccion||"—")+'</td><td>'+ (x.activo?"Activo":"Inactivo")+'</td></tr>');
}
async function loadQr(){
 if(!(await has("qr.gestionar")))return;
 const {data,error}=await db.from("bd_areas_qr").select("id,codigo,nombre,tipo,descripcion,activo").order("nombre");if(error)throw error;state.qr=data||[];
 rows("qrRows",state.qr,x=>'<tr><td>'+esc(x.codigo)+'</td><td>'+esc(x.nombre)+'</td><td>'+esc(x.tipo)+'</td><td>'+esc(x.descripcion||"—")+'</td><td>'+(x.activo?"Activo":"Inactivo")+'</td><td><button class="'+(x.activo?"danger":"secondary")+'" data-qr="'+esc(x.id)+'" data-active="'+x.activo+'">'+(x.activo?"Desactivar":"Reactivar")+'</button></td></tr>');
 document.querySelectorAll("[data-qr]").forEach(b=>b.onclick=()=>toggle("bd_areas_qr","activo",b.dataset.qr,b.dataset.active!=="true","qr.gestionar",loadQr));
}
async function loadDevices(){
 if(!(await has("qr.gestionar")))return;
 const {data,error}=await db.from("bd_dispositivos").select("id,nombre,identificador,tipo,activo").order("nombre");
 if(error)throw error;
 state.devices=data||[];
 rows("deviceRows",state.devices,x=>'<tr><td>'+esc(x.nombre)+'</td><td>'+esc(x.identificador)+'</td><td>'+esc(x.tipo)+'</td><td>'+(x.activo?"Autorizado":"Desactivado")+'</td><td><button class="'+(x.activo?"danger":"secondary")+'" data-device="'+esc(x.id)+'" data-active="'+x.activo+'">'+(x.activo?"Revocar":"Reactivar")+'</button></td></tr>');
 document.querySelectorAll("[data-device]").forEach(b=>b.onclick=()=>toggle("bd_dispositivos","activo",b.dataset.device,b.dataset.active!=="true","qr.gestionar",loadDevices));
}
async function toggle(table,column,id,value,permission,refresh){try{
 await requirePermission(permission);
 if(!value&&table==="bd_cajas"){const r=await db.from("bd_caja_sesiones").select("id",{count:"exact",head:true}).eq("caja_id",id).eq("estado","abierta");if(r.error)throw r.error;if(r.count>0)throw new Error("No puedes desactivar una caja con un turno abierto.");}
 if(!value&&table==="bd_almacenes"){const r=await db.from("bd_existencias").select("articulo_id",{count:"exact",head:true}).eq("almacen_id",id).gt("cantidad",0);if(r.error)throw r.error;if(r.count>0)throw new Error("Mueve o regulariza las existencias antes de desactivar este almacén.");}
 if(!value&&table==="bd_mesas"){const r=await db.from("bd_cuentas").select("id",{count:"exact",head:true}).eq("mesa_id",id).eq("estado","abierta");if(r.error)throw r.error;if(r.count>0)throw new Error("No puedes desactivar una mesa que tiene una cuenta abierta.");}
 if(!value&&table==="bd_sucursales"){
  const checks=await Promise.all([
   db.from("bd_cajas").select("id",{count:"exact",head:true}).eq("sucursal_id",id).eq("activa",true),
   db.from("bd_almacenes").select("id",{count:"exact",head:true}).eq("sucursal_id",id).eq("activo",true),
   db.from("bd_mesas").select("id",{count:"exact",head:true}).eq("sucursal_id",id).eq("activa",true)
  ]);
  for(const r of checks)if(r.error)throw r.error;
  if(checks.some(r=>r.count>0))throw new Error("Primero desactiva las cajas, almacenes y mesas activos de esta sucursal.");
 }
 const {error}=await db.from(table).update({[column]:value}).eq("id",id);if(error)throw error;await refresh();notice("Estado actualizado.");
 }catch(e){notice(e.message,true);}}
async function loadMetrics(){
 const checks=[["Sucursales",()=>db.from("bd_sucursales").select("id",{count:"exact",head:true})],["Cajas",()=>db.from("bd_cajas").select("id",{count:"exact",head:true}).eq("activa",true)],["Almacenes",()=>db.from("bd_almacenes").select("id",{count:"exact",head:true}).eq("activo",true)],["Mesas",()=>db.from("bd_mesas").select("id",{count:"exact",head:true}).eq("activa",true)]];
 const values=await Promise.all(checks.map(async([name,fn])=>{try{const r=await fn();if(r.error)throw r.error;return metric(name,r.count??0);}catch(_){return metric(name,"—");}}));
 $("metrics").innerHTML=values.join("");
}
async function loadReport(){
 await requirePermission("reportes.leer");
 const from=$("reportFrom").value,to=$("reportTo").value;
 let query=db.from("bd_ventas").select("id,folio,fecha_venta,estado,subtotal,descuento,total").order("fecha_venta",{ascending:false}).limit(500);
 if(from)query=query.gte("fecha_venta",new Date(from+"T00:00:00").toISOString());
 if(to)query=query.lte("fecha_venta",new Date(to+"T23:59:59.999").toISOString());
 const {data,error}=await query;if(error)throw error;const list=data||[];
 const valid=list.filter(x=>x.estado==="registrada");
 const cancelled=list.filter(x=>x.estado==="cancelada").length;
 const total=valid.reduce((s,x)=>s+Number(x.total||0),0);
 const ids=valid.map(x=>x.id);let payments=[];
 if(ids.length){const p=await db.from("bd_pagos").select("venta_id,metodo,monto").in("venta_id",ids);if(p.error)throw p.error;payments=p.data||[];}
 const methods={efectivo:0,tarjeta:0,transferencia:0,otro:0};
 payments.forEach(p=>{const key=Object.prototype.hasOwnProperty.call(methods,p.metodo)?p.metodo:"otro";methods[key]+=Number(p.monto||0);});
 let cashIn=0,cashOut=0;
 if(await has("caja.leer")){
  let cashQuery=db.from("bd_movimientos_caja").select("tipo,monto,created_at");
  if(from)cashQuery=cashQuery.gte("created_at",new Date(from+"T00:00:00").toISOString());
  if(to)cashQuery=cashQuery.lte("created_at",new Date(to+"T23:59:59.999").toISOString());
  const cashResult=await cashQuery;if(cashResult.error)throw cashResult.error;
  cashIn=(cashResult.data||[]).filter(x=>x.tipo==="entrada").reduce((s,x)=>s+Number(x.monto||0),0);
  cashOut=(cashResult.data||[]).filter(x=>x.tipo==="salida").reduce((s,x)=>s+Number(x.monto||0),0);
 }
 $("reportMetrics").innerHTML=metric("Ventas registradas",valid.length)+metric("Importe total",money(total))+metric("Canceladas",cancelled)+metric("Efectivo en ventas",money(methods.efectivo))+metric("Tarjeta",money(methods.tarjeta))+metric("Transferencia",money(methods.transferencia))+metric("Entradas de caja",money(cashIn))+metric("Salidas de caja",money(cashOut));
 rows("reportRows",list,x=>'<tr><td>'+esc(x.folio||x.id.slice(0,8))+'</td><td>'+esc(x.fecha_venta?new Date(x.fecha_venta).toLocaleString("es-MX"):"—")+'</td><td>'+esc(x.estado)+'</td><td>'+money(x.subtotal)+'</td><td>'+money(x.descuento)+'</td><td>'+money(x.total)+'</td></tr>',"No hay ventas en el periodo seleccionado.");
}
async function loadAll(){
 const jobs=[loadBranches(),loadBoxes(),loadWarehouses(),loadTables(),loadClients(),loadQr(),loadDevices(),loadMetrics()];
 const results=await Promise.allSettled(jobs);
 const failed=results.filter(x=>x.status==="rejected");
 if(failed.length)notice("Algunas secciones no pudieron cargarse: "+failed.map(x=>x.reason?.message||"Error").join(" · "),true);
}
async function start(session){
 state.user=session.user;
 const {data:profile,error}=await db.from("bd_perfiles").select("activo,nombre").eq("id",state.user.id).maybeSingle();
 if(error)throw error;if(!profile?.activo)throw new Error("El perfil no está activo.");
 const codes=["negocio.leer","sucursales.gestionar","caja.leer","caja.operar","inventario.leer","mesas.gestionar","pedidos.gestionar","clientes.leer","clientes.gestionar","qr.gestionar","reportes.leer"];
 await Promise.all(codes.map(async code=>{try{state.permissions[code]=await has(code);}catch(_){state.permissions[code]=false;}}));
 // El punto de entrada operativo para cualquier perfil autorizado de caja es el POS.
 // El parámetro stay=1 permite volver deliberadamente al Centro de operaciones.
 if(new URLSearchParams(location.search).get("stay")!=="1"&&state.permissions["caja.leer"]&&state.permissions["caja.operar"]){location.replace("./caja.html");return;}
 $("login").hidden=true;$("app").hidden=false;
 $("branchForm").hidden=!state.permissions["sucursales.gestionar"];
 $("boxForm").hidden=!(state.permissions["caja.operar"]&&state.permissions["negocio.leer"]);
 $("warehouseForm").hidden=!(state.permissions["sucursales.gestionar"]&&state.permissions["negocio.leer"]);
 $("tableForm").hidden=!(state.permissions["mesas.gestionar"]&&state.permissions["negocio.leer"]);
 $("clientForm").hidden=!state.permissions["clientes.gestionar"];
 $("qrForm").hidden=!state.permissions["qr.gestionar"];$("deviceForm").hidden=!state.permissions["qr.gestionar"];
 const access={"branches":state.permissions["negocio.leer"]||state.permissions["sucursales.gestionar"],"cash":state.permissions["caja.leer"]||state.permissions["caja.operar"],"warehouses":state.permissions["inventario.leer"]||state.permissions["sucursales.gestionar"],"tables":state.permissions["mesas.gestionar"]||state.permissions["pedidos.gestionar"],"clients":state.permissions["clientes.leer"]||state.permissions["clientes.gestionar"],"qr":state.permissions["qr.gestionar"],"reports":state.permissions["reportes.leer"]};
 document.querySelectorAll("[data-tab]").forEach(b=>{b.disabled=!access[b.dataset.tab];if(!access[b.dataset.tab])b.title="Tu rol no tiene acceso a esta sección.";});
 await loadAll();
 routeHash();
}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();const b=e.submitter;b.disabled=true;try{const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)throw error;await start(data.session);}catch(err){localNotice("loginMsg",err.message,true);}finally{b.disabled=false;}});
$("logout").addEventListener("click",async()=>{await db.auth.signOut();location.reload();});
document.querySelectorAll("[data-tab]").forEach(b=>b.addEventListener("click",()=>{setTab(b.dataset.tab);history.replaceState(null,"","#"+b.dataset.tab);}));
function routeHash(){const name=location.hash.replace(/^#/,"");if(name)setTab(name);}
window.addEventListener("hashchange",routeHash);
$("branchForm").addEventListener("submit",async e=>{e.preventDefault();try{await requirePermission("sucursales.gestionar");const row={codigo:$("branchCode").value.trim().toUpperCase(),nombre:$("branchName").value.trim(),telefono:$("branchPhone").value.trim()||null,direccion:$("branchAddress").value.trim()||null,activa:true};const {error}=await db.from("bd_sucursales").insert(row);if(error)throw error;e.target.reset();await loadBranches();await loadMetrics();notice("Sucursal creada.");}catch(err){notice(err.message,true);}});
$("boxForm").addEventListener("submit",async e=>{e.preventDefault();try{await requirePermission("caja.operar");const row={codigo:$("boxCode").value.trim().toUpperCase(),nombre:$("boxName").value.trim(),sucursal_id:$("boxBranch").value,activa:true};const {error}=await db.from("bd_cajas").insert(row);if(error)throw error;e.target.reset();await loadBoxes();await loadMetrics();notice("Caja creada. Los turnos se abren desde Caja y reparto.");}catch(err){notice(err.message,true);}});
$("warehouseForm").addEventListener("submit",async e=>{e.preventDefault();try{await requirePermission("sucursales.gestionar");const row={codigo:$("warehouseCode").value.trim().toUpperCase(),nombre:$("warehouseName").value.trim(),sucursal_id:$("warehouseBranch").value,descripcion:$("warehouseDescription").value.trim()||null,activo:true};const {error}=await db.from("bd_almacenes").insert(row);if(error)throw error;e.target.reset();await loadWarehouses();await loadMetrics();notice("Almacén creado. Las existencias se gestionan desde Inventario.");}catch(err){notice(err.message,true);}});
$("tableForm").addEventListener("submit",async e=>{e.preventDefault();try{await requirePermission("mesas.gestionar");const row={codigo:$("tableCode").value.trim().toUpperCase(),nombre:$("tableName").value.trim(),sucursal_id:$("tableBranch").value,capacidad:Number($("tableCapacity").value),estado:"disponible",activa:true};if(!Number.isInteger(row.capacidad)||row.capacidad<1)throw new Error("La capacidad debe ser un entero positivo.");const {error}=await db.from("bd_mesas").insert(row);if(error)throw error;e.target.reset();$("tableCapacity").value=4;await loadTables();await loadMetrics();notice("Mesa creada.");}catch(err){notice(err.message,true);}});
$("clientForm").addEventListener("submit",async e=>{e.preventDefault();try{await requirePermission("clientes.gestionar");const row={nombre:$("clientName").value.trim(),telefono:$("clientPhone").value.trim()||null,correo:$("clientEmail").value.trim()||null,direccion:$("clientAddress").value.trim()||null,activo:true};const {error}=await db.from("bd_clientes").insert(row);if(error)throw error;e.target.reset();await loadClients();notice("Cliente registrado.");}catch(err){notice(err.message,true);}});
$("deviceForm").addEventListener("submit",async e=>{e.preventDefault();try{await requirePermission("qr.gestionar");const row={nombre:$("deviceName").value.trim(),identificador:$("deviceIdentifier").value.trim(),tipo:$("deviceType").value,activo:true,creado_por:state.user.id};if(row.nombre.length<2||row.identificador.length<3)throw new Error("Indica nombre e identificador válido.");const {error}=await db.from("bd_dispositivos").insert(row);if(error)throw error;e.target.reset();await loadDevices();notice("Dispositivo autorizado. Puedes asociarlo a sesiones QR.");}catch(err){notice(err.message,true);}});
$("qrForm").addEventListener("submit",async e=>{e.preventDefault();try{await requirePermission("qr.gestionar");const row={codigo:$("qrCode").value.trim().toUpperCase(),nombre:$("qrName").value.trim(),tipo:$("qrType").value,descripcion:$("qrDescription").value.trim()||null,activo:true};const {error}=await db.from("bd_areas_qr").insert(row);if(error)throw error;e.target.reset();await loadQr();notice("Punto QR registrado. El código queda disponible para enlazarlo con su dispositivo o impresión.");}catch(err){notice(err.message,true);}});
$("refreshReport").addEventListener("click",()=>loadReport().then(()=>notice("Reporte actualizado.")).catch(e=>notice(e.message,true)));
$("reportTo").value=new Date().toISOString().slice(0,10);$("reportFrom").value=new Date(Date.now()-6*86400000).toISOString().slice(0,10);
db.auth.getSession().then(async({data,error})=>{if(error){$("login").hidden=false;return localNotice("loginMsg",error.message,true);}if(data.session){try{await start(data.session);}catch(e){await db.auth.signOut();$("login").hidden=false;localNotice("loginMsg",e.message,true);}}else $("login").hidden=false;});
})();
