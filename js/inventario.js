(function(){
"use strict";
const URL="https://cjsiycrqhzfydrfdznyb.supabase.co";
const KEY="sb_publishable_AO7iewGKxu4jt7AgAx5nOA_kR8afP5Y";
const db=window.supabase.createClient(URL,KEY);
const $=id=>document.getElementById(id);
let user=null,items=[],warehouses=[],categories=[],suppliers=[];
function esc(v){return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;");}
function message(text,bad=false){const el=$("msg");el.textContent=text;el.className="notice"+(bad?" error":"");el.style.display="block";}
function fill(id,rows,label){$(id).innerHTML=rows.map(x=>'<option value="'+esc(x.id)+'">'+esc(label(x))+'</option>').join("");}
async function has(permission){const {data,error}=await db.rpc("bd_tiene_permiso",{p_permiso:permission});if(error)throw error;return data===true;}
async function start(session){
 user=session.user;
 const {data:profile,error}=await db.from("bd_perfiles").select("activo").eq("id",user.id).maybeSingle();
 if(error)throw error;
 if(!profile?.activo)throw new Error("Perfil no activo.");
 const canManage=await has("inventario.gestionar");
 const canPurchase=await has("compras.gestionar");
 const canRead=await has("inventario.leer");
 if(!canRead&&!canManage)throw new Error("Tu cuenta no tiene permiso para consultar inventario.");
 $("itemForm").hidden=!canManage;
 $("moveForm").hidden=!canManage;
 $("recipeForm").hidden=!canManage;
 $("supplierForm").hidden=!canPurchase;
 $("purchaseForm").hidden=!canPurchase;
 $("login").style.display="none";
 $("app").style.display="block";
 await load();
}
async function load(){
 const canPurchRead=await has("compras.leer");
 const [a,c,w,s,r,d,m,p]=await Promise.all([
  db.from("bd_articulos").select("id,codigo,nombre,tipo,unidad,precio,categoria_id,controla_inventario").order("nombre"),
  db.from("bd_categorias").select("id,nombre").order("nombre"),
  db.from("bd_almacenes").select("id,nombre,codigo").eq("activo",true).order("nombre"),
  canPurchRead?db.from("bd_proveedores").select("id,nombre,contacto,telefono,correo,activo").order("nombre"):Promise.resolve({data:[],error:null}),
  db.from("bd_recetas").select("id,articulo_final_id,rendimiento,unidad_rendimiento").eq("activa",true),
  db.from("bd_receta_detalles").select("receta_id,insumo_id,cantidad,unidad"),
  db.from("bd_movimientos_inventario").select("id,articulo_id,tipo,cantidad,almacen_origen_id,almacen_destino_id,observaciones,created_at").order("created_at",{ascending:false}).limit(100),
  canPurchRead?db.from("bd_compras").select("id,folio,proveedor_id,almacen_id,estado,total,fecha_compra").order("fecha_compra",{ascending:false}).limit(50):Promise.resolve({data:[],error:null})
 ]);
 for(const result of [a,c,w,s,r,d,m,p])if(result.error)throw result.error;
 items=a.data||[];
 categories=c.data||[];
 warehouses=w.data||[];
 suppliers=s.data||[];
 fill("itemCategory",categories,x=>x.nombre);
 fill("moveItem",items,x=>x.nombre);
 fill("recipeFinal",items.filter(x=>x.tipo==="producto"),x=>x.nombre);
 fill("ingredient",items.filter(x=>x.tipo==="insumo"),x=>x.nombre);
 fill("purchaseItem",items,x=>x.nombre);
 fill("moveWarehouse",warehouses,x=>x.nombre);
 fill("moveDestination",warehouses,x=>x.nombre);
 fill("purchaseWarehouse",warehouses,x=>x.nombre);
 $("purchaseSupplier").innerHTML='<option value="">Sin proveedor</option>'+suppliers.filter(x=>x.activo).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.nombre)+'</option>').join("");
 $("supplierRows").innerHTML=suppliers.map(x=>'<tr><td>'+esc(x.nombre)+'</td><td>'+esc(x.contacto||"—")+'</td><td>'+esc(x.telefono||"—")+'</td><td>'+esc(x.correo||"—")+'</td><td>'+(x.activo?"Activo":"Inactivo")+'</td></tr>').join("")||'<tr><td colspan="5">No hay proveedores registrados.</td></tr>';
 const stock=await db.from("bd_existencias").select("articulo_id,almacen_id,cantidad,minimo");
 if(stock.error)throw stock.error;
 const stocks=stock.data||[];
 const low=stocks.filter(x=>Number(x.cantidad)<=Number(x.minimo)).length;
 $("resumen").innerHTML=
  '<div><b>'+items.length+'</b><div class="small">Artículos registrados</div></div>'+
  '<div><b>'+warehouses.length+'</b><div class="small">Almacenes activos</div></div>'+
  '<div><b>'+r.data.length+'</b><div class="small">Recetas activas</div></div>'+
  '<div><b>'+low+'</b><div class="small">Existencias en mínimo o debajo</div></div>';
 $("stockRows").innerHTML=stocks.map(x=>{
  const item=items.find(i=>i.id===x.articulo_id),wh=warehouses.find(i=>i.id===x.almacen_id);
  return '<tr><td>'+esc(item?.nombre||"Artículo")+'</td><td>'+esc(item?.codigo||"—")+'</td><td>'+esc(item?.unidad||"")+'</td><td>'+Number(x.cantidad).toLocaleString("es-MX")+'</td><td>'+Number(x.minimo).toLocaleString("es-MX")+'</td><td>'+esc(wh?.nombre||"")+'</td></tr>';
 }).join("")||'<tr><td colspan="6">Sin existencias registradas.</td></tr>';
 const recipeRows=(d.data||[]).map(x=>{
  const recipe=r.data.find(y=>y.id===x.receta_id),final=items.find(y=>y.id===recipe?.articulo_final_id),ingredient=items.find(y=>y.id===x.insumo_id);
  return '<tr><td>'+esc(final?.nombre||"")+'</td><td>'+esc(recipe?.rendimiento||"")+' '+esc(recipe?.unidad_rendimiento||"")+'</td><td>'+esc(ingredient?.nombre||"")+'</td><td>'+esc(x.cantidad)+' '+esc(x.unidad)+'</td></tr>';
 });
 $("recipeRows").innerHTML=recipeRows.join("")||'<tr><td colspan="4">No hay ingredientes de receta.</td></tr>';
 $("movementRows").innerHTML=(m.data||[]).map(x=>{
  const item=items.find(i=>i.id===x.articulo_id),origin=warehouses.find(v=>v.id===x.almacen_origen_id),dest=warehouses.find(v=>v.id===x.almacen_destino_id);
  return '<tr><td>'+new Date(x.created_at).toLocaleString("es-MX")+'</td><td>'+esc(item?.nombre||"Artículo")+'</td><td>'+esc(x.tipo)+'</td><td>'+Number(x.cantidad).toLocaleString("es-MX")+'</td><td>'+esc(origin?.nombre||"—")+'</td><td>'+esc(dest?.nombre||"—")+'</td><td>'+esc(x.observaciones||"—")+'</td></tr>';
 }).join("")||'<tr><td colspan="7">Sin movimientos registrados.</td></tr>';
 $("purchaseRows").innerHTML=(p.data||[]).map(x=>{
  const supplier=suppliers.find(y=>y.id===x.proveedor_id),warehouse=warehouses.find(y=>y.id===x.almacen_id);
  return '<tr><td>'+esc(x.folio||x.id.slice(0,8))+'</td><td>'+(x.fecha_compra?new Date(x.fecha_compra).toLocaleString("es-MX"):"—")+'</td><td>'+esc(supplier?.nombre||"—")+'</td><td>'+esc(warehouse?.nombre||"—")+'</td><td>'+esc(x.estado)+'</td><td>$'+Number(x.total||0).toLocaleString("es-MX")+'</td></tr>';
 }).join("")||'<tr><td colspan="6">Sin compras registradas.</td></tr>';
 updateMoveFields();
}
function updateMoveFields(){
 const type=$("moveType").value,transfer=type==="transferencia";
 $("moveDestinationWrap").hidden=!transfer;
 $("moveWarehouseLabel").textContent=type==="entrada"||type==="ajuste"?"Almacén destino":transfer?"Almacén origen":"Almacén";
 $("moveWarehouse").disabled=warehouses.length===0;
 $("moveDestination").disabled=!transfer||warehouses.length<2;
}
$("loginForm").addEventListener("submit",async e=>{
 e.preventDefault();
 try{const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)throw error;await start(data.session);}
 catch(err){const el=$("loginMsg");el.textContent=err.message;el.style.display="block";el.className="notice error";}
});
$("itemForm").addEventListener("submit",async e=>{
 e.preventDefault();
 try{
  if(!(await has("inventario.gestionar")))throw new Error("Sin permiso para crear artículos.");
  const row={nombre:$("itemName").value.trim(),codigo:$("itemCode").value.trim(),categoria_id:$("itemCategory").value,tipo:$("itemType").value,unidad:$("itemUnit").value,precio:Number($("itemPrice").value||0),controla_inventario:true,disponible:true,publicado:false,descripcion:"Artículo de inventario. No publicado en menú."};
  if(!row.nombre||!row.codigo||!row.categoria_id)throw new Error("Completa nombre, código y categoría.");
  const {error}=await db.from("bd_articulos").insert(row);if(error)throw error;
  e.target.reset();await load();message("Artículo creado. No se publicó en el menú.");
 }catch(err){message(err.message,true);}
});
$("moveType").addEventListener("change",updateMoveFields);
$("moveForm").addEventListener("submit",async e=>{
 e.preventDefault();
 try{
  if(!(await has("inventario.gestionar")))throw new Error("Sin permiso para mover inventario.");
  const type=$("moveType").value,quantity=Number($("moveQty").value);
  if(!Number.isFinite(quantity)||quantity<=0)throw new Error("La cantidad debe ser mayor que cero.");
  const origin=["salida","merma","transferencia"].includes(type)?$("moveWarehouse").value:null;
  const destination=["entrada","ajuste"].includes(type)?$("moveWarehouse").value:type==="transferencia"?$("moveDestination").value:null;
  if(type==="transferencia"&&(!origin||!destination||origin===destination))throw new Error("Selecciona dos almacenes diferentes.");
  const args={p_articulo_id:$("moveItem").value,p_tipo:type==="merma"?"salida":type,p_cantidad:quantity,p_almacen_origen_id:origin,p_almacen_destino_id:destination,p_observaciones:(type==="merma"?"MERMA: ":type==="transferencia"?"TRASPASO: ":"")+($("moveNote").value||"Movimiento desde panel inventario"),p_costo_unitario:null,p_sesion_operativa_id:null};
  const {error}=await db.rpc("bd_registrar_movimiento_inventario",args);if(error)throw error;
  e.target.reset();await load();message(type==="transferencia"?"Traspaso registrado entre almacenes y auditado.":"Movimiento registrado y auditado.");
 }catch(err){message(err.message,true);}
});
$("recipeForm").addEventListener("submit",async e=>{
 e.preventDefault();
 try{
  if(!(await has("inventario.gestionar")))throw new Error("Sin permiso para editar recetas.");
  const final=$("recipeFinal").value,ingredient=$("ingredient").value,yieldQty=Number($("yield").value),quantity=Number($("ingredientQty").value);
  if(!final||!ingredient||final===ingredient)throw new Error("Selecciona un platillo y un ingrediente distintos.");
  if(yieldQty<=0||quantity<=0)throw new Error("El rendimiento y la cantidad deben ser mayores que cero.");
  let {data:recipe,error}=await db.from("bd_recetas").select("id").eq("articulo_final_id",final).eq("activa",true).maybeSingle();
  if(error)throw error;
  if(!recipe){const made=await db.from("bd_recetas").insert({articulo_final_id:final,rendimiento:yieldQty,unidad_rendimiento:$("yieldUnit").value,activa:true}).select("id").single();if(made.error)throw made.error;recipe=made.data;}
  else{const updated=await db.from("bd_recetas").update({rendimiento:yieldQty,unidad_rendimiento:$("yieldUnit").value,updated_at:new Date().toISOString()}).eq("id",recipe.id);if(updated.error)throw updated.error;}
  const added=await db.from("bd_receta_detalles").insert({receta_id:recipe.id,insumo_id:ingredient,cantidad:quantity,unidad:$("ingredientUnit").value});if(added.error)throw added.error;
  await load();message("Ingrediente agregado a la receta.");
 }catch(err){message(err.message,true);}
});
$("supplierForm").addEventListener("submit",async e=>{
 e.preventDefault();
 try{
  if(!(await has("compras.gestionar")))throw new Error("Sin permiso para administrar proveedores.");
  const row={nombre:$("supplierName").value.trim(),contacto:$("supplierContact").value.trim()||null,telefono:$("supplierPhone").value.trim()||null,correo:$("supplierEmail").value.trim()||null,direccion:$("supplierAddress").value.trim()||null,notas:$("supplierNotes").value.trim()||null,activo:true};
  if(!row.nombre)throw new Error("Indica el nombre del proveedor.");
  const {error}=await db.from("bd_proveedores").insert(row);if(error)throw error;
  e.target.reset();await load();message("Proveedor registrado correctamente.");
 }catch(err){message(err.message,true);}
});
$("purchaseForm").addEventListener("submit",async e=>{
 e.preventDefault();
 try{
  if(!(await has("compras.gestionar")))throw new Error("Sin permiso para registrar compras.");
  const quantity=Number($("purchaseQty").value),cost=Number($("purchaseCost").value);
  if(!Number.isFinite(quantity)||quantity<=0||!Number.isFinite(cost)||cost<0)throw new Error("Revisa la cantidad y el costo unitario.");
  const args={p_almacen_id:$("purchaseWarehouse").value,p_detalles:[{articulo_id:$("purchaseItem").value,cantidad:quantity,costo_unitario:cost}],p_proveedor_id:$("purchaseSupplier").value||null,p_impuestos:0,p_notas:"Compra registrada desde panel de inventario"};
  const made=await db.rpc("bd_registrar_compra",args);if(made.error)throw made.error;
  const received=await db.rpc("bd_recibir_compra",{p_compra_id:made.data});if(received.error)throw received.error;
  e.target.reset();await load();message("Compra recibida. Existencias y costo actualizados con movimientos auditables.");
 }catch(err){message(err.message,true);}
});
db.auth.getSession().then(async({data,error})=>{
 if(error)console.error(error);
 if(data?.session){try{await start(data.session);}catch(err){$("login").style.display="block";const el=$("loginMsg");el.textContent=err.message;el.style.display="block";el.className="notice error";}}
 else $("login").style.display="block";
});
})();