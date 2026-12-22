(function(){
"use strict";
const URL="https://cjsiycrqhzfydrfdznyb.supabase.co";
const KEY="sb_publishable_AO7iewGKxu4jt7AgAx5nOA_kR8afP5Y";
const db=window.supabase.createClient(URL,KEY);
const $=id=>document.getElementById(id);
let user=null,items=[],warehouses=[],categories=[],suppliers=[];
function message(t,bad=false){const e=$("msg");e.textContent=t;e.className="notice"+(bad?" error":"");e.style.display="block";}
function fill(id,rows,label){$(id).innerHTML=rows.map(x=>'<option value="'+x.id+'">'+String(label(x)).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</option>').join("");}
async function has(permission){const {data,error}=await db.rpc("bd_tiene_permiso",{p_permiso:permission});if(error)throw error;return data===true;}
async function start(session){
 user=session.user;
 const {data,error}=await db.from("bd_perfiles").select("activo").eq("id",user.id).maybeSingle();
 if(error)throw error;if(!data?.activo)throw new Error("Perfil no activo.");
 if(!(await has("inventario.leer")) && !(await has("inventario.gestionar")))throw new Error("Tu cuenta no tiene permiso para consultar inventario.");
 $("login").style.display="none";$("app").style.display="block";
 await load();
}
async function load(){
 const [a,c,w,s,r,d]=await Promise.all([
 db.from("bd_articulos").select("id,codigo,nombre,tipo,unidad,precio,categoria_id,controla_inventario").order("nombre"),
 db.from("bd_categorias").select("id,nombre").order("nombre"),
 db.from("bd_almacenes").select("id,nombre,codigo").eq("activo",true).order("nombre"),
 db.from("bd_proveedores").select("id,nombre").eq("activo",true).order("nombre"),
 db.from("bd_recetas").select("id,articulo_final_id,rendimiento,unidad_rendimiento").eq("activa",true),
 db.from("bd_receta_detalles").select("receta_id,insumo_id,cantidad,unidad")
 ]);
 for(const x of [a,c,w,s,r,d])if(x.error)throw x.error;
 items=a.data||[];categories=c.data||[];warehouses=w.data||[];suppliers=s.data||[];
 fill("itemCategory",categories,x=>x.nombre);fill("moveItem",items,x=>x.nombre);fill("recipeFinal",items.filter(x=>x.tipo==="producto"),x=>x.nombre);fill("ingredient",items.filter(x=>x.tipo==="insumo"),x=>x.nombre);fill("purchaseItem",items,x=>x.nombre);fill("moveWarehouse",warehouses,x=>x.nombre);fill("purchaseWarehouse",warehouses,x=>x.nombre);
 $("purchaseSupplier").innerHTML='<option value="">Sin proveedor</option>'+suppliers.map(x=>'<option value="'+x.id+'">'+x.nombre+'</option>').join("");
 const stock=await db.from("bd_existencias").select("articulo_id,almacen_id,cantidad,minimo");
 if(stock.error)throw stock.error;
 const stocks=stock.data||[];
 $("resumen").innerHTML='<div><b>'+items.length+'</b><div class="small">Artículos registrados</div></div><div><b>'+warehouses.length+'</b><div class="small">Almacenes activos</div></div><div><b>'+r.data.length+'</b><div class="small">Recetas activas</div></div>';
 $("stockRows").innerHTML=stocks.map(x=>{const item=items.find(i=>i.id===x.articulo_id),wh=warehouses.find(i=>i.id===x.almacen_id);return '<tr><td>'+(item?.nombre||"Artículo")+'</td><td>'+(item?.codigo||"—")+'</td><td>'+(item?.unidad||"")+'</td><td>'+Number(x.cantidad).toLocaleString("es-MX")+'</td><td>'+Number(x.minimo).toLocaleString("es-MX")+'</td><td>'+(wh?.nombre||"")+'</td></tr>';}).join("")||'<tr><td colspan="6">Sin existencias registradas. Registra una compra para generar entradas auditadas.</td></tr>';
 const byRecipe=d.data.map(x=>{const rec=r.data.find(y=>y.id===x.receta_id),final=items.find(y=>y.id===rec?.articulo_final_id),ing=items.find(y=>y.id===x.insumo_id);return '<tr><td>'+(final?.nombre||"")+'</td><td>'+(rec?.rendimiento||"")+' '+(rec?.unidad_rendimiento||"")+'</td><td>'+(ing?.nombre||"")+'</td><td>'+x.cantidad+' '+x.unidad+'</td></tr>';});
 $("recipeRows").innerHTML=byRecipe.join("")||'<tr><td colspan="4">No hay ingredientes de receta.</td></tr>';
}
$("loginForm").addEventListener("submit",async e=>{e.preventDefault();try{const {data,error}=await db.auth.signInWithPassword({email:$("email").value.trim(),password:$("password").value});if(error)throw error;await start(data.session);}catch(err){const m=$("loginMsg");m.textContent=err.message;m.style.display="block";m.className="notice error";}});
$("itemForm").addEventListener("submit",async e=>{e.preventDefault();try{if(!(await has("inventario.gestionar")))throw new Error("Sin permiso para crear artículos.");const row={nombre:$("itemName").value.trim(),codigo:$("itemCode").value.trim(),categoria_id:$("itemCategory").value,tipo:$("itemType").value,unidad:$("itemUnit").value,precio:Number($("itemPrice").value||0),controla_inventario:true,disponible:true,publicado:false,descripcion:"Artículo de inventario. No publicado en menú."};const {error}=await db.from("bd_articulos").insert(row);if(error)throw error;e.target.reset();await load();message("Artículo creado. No se publicó en el menú.");}catch(err){message(err.message,true);}});
$("moveForm").addEventListener("submit",async e=>{e.preventDefault();try{if(!(await has("inventario.gestionar")))throw new Error("Sin permiso para mover inventario.");const type=$("moveType").value,qty=Number($("moveQty").value);let args={p_articulo_id:$("moveItem").value,p_tipo:type==="merma"?"salida":type,p_cantidad:qty,p_almacen_origen_id:(type==="salida"||type==="merma")?$("moveWarehouse").value:null,p_almacen_destino_id:type==="entrada"||type==="ajuste"?$("moveWarehouse").value:null,p_observaciones:(type==="merma"?"MERMA: ":"")+($("moveNote").value||"Movimiento desde panel inventario"),p_costo_unitario:null,p_sesion_operativa_id:null};if(type==="ajuste")args.p_cantidad=qty;const {error}=await db.rpc("bd_registrar_movimiento_inventario",args);if(error)throw error;e.target.reset();await load();message("Movimiento registrado y auditado.");}catch(err){message(err.message,true);}});
$("recipeForm").addEventListener("submit",async e=>{e.preventDefault();try{if(!(await has("inventario.gestionar")))throw new Error("Sin permiso para editar recetas.");const final=$("recipeFinal").value,ingredient=$("ingredient").value,yieldQty=Number($("yield").value),qty=Number($("ingredientQty").value);if(final===ingredient)throw new Error("El producto final no puede ser su propio ingrediente.");let {data:rec,error}=await db.from("bd_recetas").select("id").eq("articulo_final_id",final).eq("activa",true).maybeSingle();if(error)throw error;if(!rec){const made=await db.from("bd_recetas").insert({articulo_final_id:final,rendimiento:yieldQty,unidad_rendimiento:$("yieldUnit").value,activa:true}).select("id").single();if(made.error)throw made.error;rec=made.data;}else{const updated=await db.from("bd_recetas").update({rendimiento:yieldQty,unidad_rendimiento:$("yieldUnit").value,updated_at:new Date().toISOString()}).eq("id",rec.id);if(updated.error)throw updated.error;}const added=await db.from("bd_receta_detalles").insert({receta_id:rec.id,insumo_id:ingredient,cantidad:qty,unidad:$("ingredientUnit").value});if(added.error)throw added.error;await load();message("Ingrediente agregado a la receta.");}catch(err){message(err.message,true);}});
$("purchaseForm").addEventListener("submit",async e=>{e.preventDefault();try{if(!(await has("compras.gestionar")))throw new Error("Sin permiso para registrar compras.");const args={p_almacen_id:$("purchaseWarehouse").value,p_detalles:[{articulo_id:$("purchaseItem").value,cantidad:Number($("purchaseQty").value),costo_unitario:Number($("purchaseCost").value)}],p_proveedor_id:$("purchaseSupplier").value||null,p_impuestos:0,p_notas:"Compra registrada desde panel de inventario"};const made=await db.rpc("bd_registrar_compra",args);if(made.error)throw made.error;const received=await db.rpc("bd_recibir_compra",{p_compra_id:made.data});if(received.error)throw received.error;e.target.reset();await load();message("Compra recibida. Existencias y costo actualizados con movimientos auditables.");}catch(err){message(err.message,true);}});
db.auth.getSession().then(async({data,error})=>{if(error)console.error(error);if(data?.session){try{await start(data.session);}catch(err){$("login").style.display="block";const m=$("loginMsg");m.textContent=err.message;m.style.display="block";m.className="notice error";}}else $("login").style.display="block";});
})();