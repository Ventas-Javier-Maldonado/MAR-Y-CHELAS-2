/* =========================================================
   MAR Y CHELAS P.V. — ADMINISTRACIÓN CON SUPABASE
   Login Auth + permisos RLS + catálogo + Storage público.
========================================================= */
"use strict";

const SUPABASE_URL = "https://cjsiycrqhzfydrfdznyb.supabase.co";
const SUPABASE_KEY = "sb_publishable_AO7iewGKxu4jt7AgAx5nOA_kR8afP5Y";
// La autenticación debe procesar enlaces de invitación y recuperación al volver desde el correo.
const parametrosHashIniciales = new URLSearchParams(location.hash.replace(/^#/, ""));
const parametrosQueryIniciales = new URLSearchParams(location.search);
const tipoEnlaceInicial = parametrosHashIniciales.get("type") || parametrosQueryIniciales.get("type") || "";
const errorAuthInicial = parametrosetrosAuthError();

function parametrosetrosAuthError() {
  const hash = new URLSearchParams(location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(location.search);
  return {
    code: hash.get("error") || query.get("error") || "",
    description: hash.get("error_description") || query.get("error_description") || ""
  };
}

const clienteAdmin = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: true,
    flowType: "implicit"
  }
});

const nombresSecciones = {
  entradas:"Entradas",
  ceviches:"Ceviches",
  calientes:"Calientes",
  camarones:"Camarones al gusto",
  aguachiles:"Aguachiles",
  tostadas:"Tostadas",
  charolas:"Charolas",
  extras:"Extras",
  bebidas:"Bebidas"
};

let usuarioActual = null;
let seccionActual = "entradas";
let categoriasDB = [];
let menuDB = {};
let productoActual = null;
let fotoTemporal = "";
let fotoArchivo = null;

const $ = id => document.getElementById(id);

function mensaje(texto, tipo = "ok") {
  const panel = $("panelAdmin");
  const nodo = panel && panel.style.display !== "none"
    ? $("mensaje")
    : ($("passwordPanel").style.display !== "none" ? $("mensajePassword") : $("mensajeLogin"));
  nodo.textContent = texto;
  nodo.className = "mensaje activo " + tipo;
}

function ocultarMensaje() {
  ["mensaje","mensajeLogin","mensajePassword"].forEach(id => {
    if ($(id)) $(id).className = "mensaje";
  });
}

function escapar(texto) {
  return String(texto ?? "")
    .replace(/&/g,"&amp;")
    .replace(/</g,"&lt;")
    .replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;")
    .replace(/'/g,"&#039;");
}

function categoriaDeSeccion(seccion) {
  return {
    entradas:"Entradas",
    ceviches:"Ceviches",
    calientes:"Calientes",
    camarones:"Camarones al gusto",
    aguachiles:"Aguachiles",
    tostadas:"Tostadas",
    charolas:"Charolas",
    extras:"Extras",
    bebidas:"Bebidas"
  }[seccion] || "";
}

function productosDeSeccion() {
  return menuDB[seccionActual] || [];
}

function normalizarFoto(ruta) {
  if (!ruta) return "";
  if (/^(https?:|data:|blob:)/i.test(ruta)) return ruta;
  return ruta.startsWith("/") ? ruta : "../" + ruta.replace(/^\.\//, "");
}

function mostrarFotoActual() {
  const contenedor = $("fotoPreview");
  if (fotoTemporal) {
    const imagen = document.createElement("img");
    imagen.src = fotoTemporal;
    imagen.alt = "Vista previa";
    contenedor.replaceChildren(imagen);
  } else {
    const texto = document.createElement("span");
    texto.textContent = "Sin fotografía";
    contenedor.replaceChildren(texto);
  }
}

function actualizarContador() {
  $("contador").textContent = ($("descripcion").value || "").length + " caracteres";
}

function limpiarEditor() {
  productoActual = null;
  fotoTemporal = "";
  fotoArchivo = null;
  $("nombre").value = "";
  $("precio").value = "";
  $("descripcion").value = "";
  $("foto").value = "";
  $("editor").style.display = "none";
  mostrarFotoActual();
  actualizarContador();
}

function mostrarSeccion() {
  seccionActual = $("selectorSeccion").value;
  limpiarEditor();

  const lista = $("listaProductos");
  const productos = productosDeSeccion();

  if (!productos.length) {
    lista.innerHTML = '<div class="cargando">No hay platillos registrados en esta sección.</div>';
    return;
  }

  lista.innerHTML = productos.map(producto => `
    <div class="item-lista ${productoActual?.id === producto.id ? "activo" : ""}" data-id="${producto.id}">
      <strong>${escapar(producto.nombre)}</strong>
      <span>$${Number(producto.precio || 0).toLocaleString("es-MX")}</span>
      <small style="display:block;margin-top:6px;color:#647067;">${producto.publicado ? "Publicado" : "No publicado"} · ${producto.disponible ? "Disponible" : "Agotado"}</small>
    </div>
  `).join("");

  lista.querySelectorAll(".item-lista").forEach(elemento => {
    elemento.addEventListener("click", () => editarPlatillo(elemento.dataset.id));
  });
}

function editarPlatillo(id) {
  const producto = productosDeSeccion().find(item => item.id === id);
  if (!producto) return;

  productoActual = producto;
  fotoTemporal = producto.imagen_path || "";
  fotoArchivo = null;

  $("nombre").value = producto.nombre || "";
  $("precio").value = producto.precio ?? "";
  $("descripcion").value = producto.descripcion || "";
  $("foto").value = "";

  mostrarFotoActual();
  actualizarContador();
  $("editor").style.display = "block";

  document.querySelectorAll(".item-lista").forEach(item => {
    item.classList.toggle("activo", item.dataset.id === id);
  });

  $("editor").scrollIntoView({ behavior:"smooth", block:"start" });
}

function nuevoPlatillo() {
  productoActual = null;
  fotoTemporal = "";
  fotoArchivo = null;

  $("nombre").value = "";
  $("precio").value = "";
  $("descripcion").value = "";
  $("foto").value = "";

  mostrarFotoActual();
  actualizarContador();
  $("editor").style.display = "block";

  document.querySelectorAll(".item-lista").forEach(item => item.classList.remove("activo"));
  $("nombre").focus();
}

function cargarFoto(event) {
  const archivo = event.target.files?.[0];
  if (!archivo) return;

  if (!["image/jpeg","image/png","image/webp","image/avif"].includes(archivo.type)) {
    mensaje("Usa una imagen JPG, PNG, WEBP o AVIF.", "error");
    event.target.value = "";
    return;
  }

  if (archivo.size > 10 * 1024 * 1024) {
    mensaje("La fotografía supera el límite de 10 MB.", "error");
    event.target.value = "";
    return;
  }

  fotoArchivo = archivo;
  fotoTemporal = URL.createObjectURL(archivo);
  mostrarFotoActual();
}

async function subirFoto() {
  if (!fotoArchivo) return productoActual?.imagen_path || null;

  const extension = fotoArchivo.name.split(".").pop().toLowerCase();
  const ruta = "mar-y-chelas/" + crypto.randomUUID() + "." + extension;

  const { error } = await clienteAdmin.storage
    .from("bd-publico")
    .upload(ruta, fotoArchivo, {
      cacheControl:"3600",
      upsert:false,
      contentType:fotoArchivo.type
    });

  if (error) throw error;

  const { data } = clienteAdmin.storage.from("bd-publico").getPublicUrl(ruta);
  return data.publicUrl;
}

async function guardarCambios() {
  const nombre = $("nombre").value.trim();
  const precioTexto = $("precio").value;
  const precio = Number(precioTexto);
  const descripcion = $("descripcion").value.trim();

  if (!nombre) return mensaje("Escribe el nombre del platillo.", "error");
  if (precioTexto === "" || !Number.isFinite(precio) || precio < 0) {
    return mensaje("Escribe un precio válido.", "error");
  }

  const nombreCategoria = categoriaDeSeccion(seccionActual);
  const categoria = categoriasDB.find(item =>
    item.nombre.toLocaleLowerCase("es-MX") === nombreCategoria.toLocaleLowerCase("es-MX")
  );

  if (!categoria) return mensaje("No se encontró la categoría en Supabase.", "error");

  const boton = $("btnGuardar");
  boton.disabled = true;

  try {
    const imagen_path = await subirFoto();
    const datos = {
      categoria_id:categoria.id,
      nombre,
      descripcion:descripcion || null,
      tipo:"producto",
      unidad:"pieza",
      precio,
      imagen_path,
      controla_inventario:false,
      disponible:true,
      publicado:true,
      orden:productoActual?.orden ?? productosDeSeccion().length + 1,
      actualizado_por:usuarioActual.id
    };

    let respuesta;
    if (productoActual) {
      respuesta = await clienteAdmin
        .from("bd_articulos")
        .update(datos)
        .eq("id", productoActual.id)
        .select("id")
        .single();
    } else {
      datos.creado_por = usuarioActual.id;
      respuesta = await clienteAdmin
        .from("bd_articulos")
        .insert(datos)
        .select("id")
        .single();
    }

    if (respuesta.error) throw respuesta.error;

    await cargarCatalogoDB();
    mostrarSeccion();
    limpiarEditor();
    mensaje("Platillo guardado correctamente en Supabase.");
  } catch (error) {
    console.error(error);
    mensaje("No se pudo guardar: " + (error.message || "revisa los permisos."), "error");
  } finally {
    boton.disabled = false;
  }
}

async function eliminarPlatillo() {
  if (!productoActual) return mensaje("Primero selecciona un platillo.", "error");
  if (!confirm("¿Seguro que deseas eliminar este platillo del catálogo?")) return;

  const boton = $("btnEliminar");
  boton.disabled = true;

  try {
    const { error } = await clienteAdmin
      .from("bd_articulos")
      .update({
        publicado:false,
        disponible:false,
        actualizado_por:usuarioActual.id
      })
      .eq("id", productoActual.id);

    if (error) throw error;

    await cargarCatalogoDB();
    limpiarEditor();
    mostrarSeccion();
    mensaje("Platillo retirado del menú público. El registro se conserva para auditoría.");
  } catch (error) {
    console.error(error);
    mensaje("No se pudo eliminar: " + (error.message || "revisa los permisos."), "error");
  } finally {
    boton.disabled = false;
  }
}

function htmlPreview(producto) {
  const imagen = producto.imagen_path
    ? '<img src="' + escapar(producto.imagen_path) + '" alt="' + escapar(producto.nombre) + '">'
    : '<span>Sin fotografía</span>';

  return `
    <div class="preview-producto">
      <div class="preview-foto">${imagen}</div>
      <div class="preview-contenido">
        <h3>${escapar(producto.nombre)}</h3>
        <div class="preview-descripcion">${escapar(producto.descripcion || "Sin descripción")}</div>
        <div class="preview-precio">$${Number(producto.precio || 0).toLocaleString("es-MX")}</div>
        <button class="preview-boton" type="button">AGREGAR AL PEDIDO</button>
      </div>
    </div>`;
}

function mostrarPreview() {
  const nombre = $("nombre").value.trim();
  if (!nombre) return mensaje("Primero escribe el nombre del platillo.", "error");

  $("previewContenido").innerHTML = htmlPreview({
    nombre,
    precio:$("precio").value,
    descripcion:$("descripcion").value,
    imagen_path:fotoTemporal
  });
  abrirModal("modalPreview");
}

function mostrarSeccionPreview() {
  const productos = productosDeSeccion();
  $("tituloSeccionPreview").textContent = nombresSecciones[seccionActual] || seccionActual;
  $("contenidoSeccionPreview").innerHTML = productos.length
    ? '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:16px;">' +
      productos.map(htmlPreview).join("") + '</div>'
    : '<div class="cargando">No hay productos en esta sección.</div>';
  abrirModal("modalSeccion");
}

function abrirModal(id) { $(id).classList.add("activo"); }
function cerrarModal(id) { $(id).classList.remove("activo"); }

async function cargarCatalogoDB() {
  const [categorias, articulos] = await Promise.all([
    clienteAdmin.from("bd_categorias").select("id,nombre,orden,activa").order("orden"),
    clienteAdmin.from("bd_articulos")
      .select("id,categoria_id,nombre,descripcion,precio,imagen_path,disponible,publicado,orden")
      .order("orden").order("nombre")
  ]);

  if (categorias.error) throw categorias.error;
  if (articulos.error) throw articulos.error;

  categoriasDB = categorias.data || [];
  menuDB = {};
  Object.keys(nombresSecciones).forEach(id => menuDB[id] = []);

  (articulos.data || []).forEach(producto => {
    const categoria = categoriasDB.find(item => item.id === producto.categoria_id);
    if (!categoria) return;

    const seccion = Object.keys(nombresSecciones).find(id =>
      categoriaDeSeccion(id).toLowerCase() === categoria.nombre.toLowerCase()
    );

    if (seccion) menuDB[seccion].push(producto);
  });
}

async function verificarPermiso() {
  const { data, error } = await clienteAdmin.rpc("bd_tiene_permiso", {
    p_permiso:"catalogo.gestionar"
  });

  if (error) throw error;
  return data === true;
}

async function abrirAdministrador(session) {
  usuarioActual = session.user;

  // Alta inicial protegida: solo la cuenta verificada del administrador principal.
  if ((usuarioActual.email || "").toLowerCase() === "ventas.rodrigomaldonado@gmail.com") {
    const [{ data: perfilInicial, error: perfilInicialError }, { data: permisoInicial, error: permisoInicialError }] = await Promise.all([
      clienteAdmin.from("bd_perfiles").select("activo").eq("id", usuarioActual.id).maybeSingle(),
      clienteAdmin.rpc("bd_tiene_permiso", { p_permiso: "catalogo.gestionar" })
    ]);
    if (perfilInicialError) throw perfilInicialError;
    if (permisoInicialError) throw permisoInicialError;

    if (!perfilInicial?.activo || permisoInicial !== true) {
      const { error: bootstrapError } = await clienteAdmin.functions.invoke("bd-bootstrap-admin", { body: {} });
      if (bootstrapError) throw bootstrapError;
    }
  }
  const { data: p, error: pe } = await clienteAdmin.from("bd_perfiles").select("activo").eq("id", usuarioActual.id).maybeSingle();
  if (pe) throw pe;
  if (!p?.activo) throw new Error("Tu perfil está inactivo.");
  const { data: ur, error: ue } = await clienteAdmin.from("bd_usuario_roles").select("rol_id").eq("usuario_id", usuarioActual.id).eq("activo", true);
  if (ue) throw ue;
  const { data: rr, error: re } = await clienteAdmin.from("bd_roles").select("codigo").in("id", (ur || []).map(x => x.rol_id));
  if (re) throw re;
  if ((rr || []).some(x => ["mesero","cajera"].includes(x.codigo))) { location.replace("./caja.html"); return; }

  const { data: perfil, error: perfilError } = await clienteAdmin
    .from("bd_perfiles")
    .select("id,activo")
    .eq("id", usuarioActual.id)
    .maybeSingle();

  if (perfilError) throw perfilError;

  let autorizado = await verificarPermiso();

  if (!autorizado) {
    throw new Error("Tu cuenta todavía no tiene permiso para administrar el catálogo. El propietario o administrador debe asignarte el acceso.");
  }

  const { data: puedeInvitar, error: errorInvitar } = await clienteAdmin.rpc("bd_tiene_permiso", { p_permiso:"usuarios.gestionar" });
  if (errorInvitar) throw errorInvitar;
  const {data:puedeLeerPersonal,error:errorLeerPersonal}=await clienteAdmin.rpc("bd_tiene_permiso",{p_permiso:"usuarios.leer"});
  if(errorLeerPersonal)throw errorLeerPersonal;
  $("usuariosPanel").style.display = (puedeInvitar || puedeLeerPersonal) ? "block" : "none";
  $("invitarForm").style.display = puedeInvitar ? "block" : "none";
  if ($("usuariosPanel").style.display === "block") await cargarPersonal();
  $("rolPropietario").hidden = (usuarioActual.email || "").toLowerCase() !== "ventas.rodrigomaldonado@gmail.com";

  $("loginPanel").style.display = "none";
  $("panelAdmin").style.display = "block";
  $("estadoSesion").textContent = "Sesión: " + (usuarioActual.email || "");
  await cargarCatalogoDB();
  mostrarSeccion();
}

async function iniciarSesion(event) {
  event.preventDefault();
  ocultarMensaje();

  const boton = $("btnLogin");
  boton.disabled = true;
  boton.textContent = "ENTRANDO...";

  try {
    const { data, error } = await clienteAdmin.auth.signInWithPassword({
      email:$("loginEmail").value.trim(),
      password:$("loginPassword").value
    });

    if (error) throw error;
    await abrirAdministrador(data.session);
    mensaje("Acceso autorizado.");
  } catch (error) {
    console.error(error);
    mensaje(error.message || "No se pudo iniciar sesión.", "error");
    await clienteAdmin.auth.signOut();
  } finally {
    boton.disabled = false;
    boton.textContent = "INICIAR SESIÓN";
  }
}

async function guardarNuevaPassword(event) {
  event.preventDefault();
  const password = $("nuevaPassword").value;
  const confirmacion = $("confirmarPassword").value;

  if (password.length < 8) return mensaje("La contraseña debe tener al menos 8 caracteres.", "error");
  if (password !== confirmacion) return mensaje("Las contraseñas no coinciden.", "error");

  const boton = $("btnGuardarPassword");
  boton.disabled = true;
  try {
    const { error } = await clienteAdmin.auth.updateUser({ password });
    if (error) throw error;

    // La contraseña ya quedó guardada; se limpia el token del navegador después del cambio.
    history.replaceState({}, document.title, location.pathname + location.search);
    const { data: sesion, error: errorSesion } = await clienteAdmin.auth.getSession();
    if (errorSesion) throw errorSesion;
    if (!sesion.session) {
      $("passwordPanel").style.display = "none";
      $("loginPanel").style.display = "block";
      throw new Error("La contraseña se guardó. Ahora inicia sesión con tu correo y la nueva contraseña.");
    }

    $("passwordPanel").style.display = "none";
    try {
      await abrirAdministrador(sesion.session);
      mensaje("Contraseña configurada correctamente. Tu acceso ya está listo.");
    } catch (errorAcceso) {
      console.error(errorAcceso);
      mensaje("La contraseña se guardó, pero no se pudo abrir el administrador: " + (errorAcceso.message || "verifica tu acceso con el administrador."), "error");
    }
  } catch (error) {
    console.error(error);
    mensaje(error.message || "No se pudo guardar la contraseña.", "error");
  } finally {
    boton.disabled = false;
  }
}

async function recuperarPassword() {
  const email = $("loginEmail").value.trim();
  if (!email) return mensaje("Escribe tu correo para enviarte el enlace de recuperación.", "error");

  const boton = $("btnRecuperar");
  boton.disabled = true;
  try {
    const redirectTo = location.origin + location.pathname;
    const { error } = await clienteAdmin.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
    mensaje("Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.");
  } catch (error) {
    console.error(error);
    mensaje(error.message || "No se pudo solicitar la recuperación.", "error");
  } finally {
    boton.disabled = false;
  }
}

async function cerrarSesion() {
  await clienteAdmin.auth.signOut();
  usuarioActual = null;
  $("panelAdmin").style.display = "none";
  $("loginPanel").style.display = "block";
  $("loginPassword").value = "";
  $("estadoSesion").textContent = "";
  mensaje("Sesión cerrada.");
}

async function cargarPersonal() {
  const lista=$("personalLista");
  const aviso=$("personalMensaje");
  try {
    const {data:puedeLeer,error:errorLeer}=await clienteAdmin.rpc("bd_tiene_permiso",{p_permiso:"usuarios.leer"});
    if(errorLeer)throw errorLeer;
    const {data:puedeGestionar,error:errorGestionar}=await clienteAdmin.rpc("bd_tiene_permiso",{p_permiso:"usuarios.gestionar"});
    if(errorGestionar)throw errorGestionar;
    if(!puedeLeer){lista.textContent="Tu cuenta no tiene permiso para consultar el personal.";return;}
    const [perfiles,roles,asignaciones]=await Promise.all([
      clienteAdmin.from("bd_perfiles").select("id,nombre,email,activo").order("nombre"),
      clienteAdmin.from("bd_roles").select("id,codigo,nombre").order("nombre"),
      clienteAdmin.from("bd_usuario_roles").select("usuario_id,rol_id,activo").eq("activo",true)
    ]);
    for(const r of [perfiles,roles,asignaciones])if(r.error)throw r.error;
    const roleById=new Map((roles.data||[]).map(x=>[x.id,x]));
    const opciones=(roles.data||[]).filter(x=>!["administrador","propietario"].includes(x.codigo));
    lista.innerHTML='<table style="width:100%;border-collapse:collapse;font-size:13px;min-width:620px;"><thead><tr><th style="text-align:left;padding:9px;">Personal</th><th style="text-align:left;padding:9px;">Roles</th><th style="text-align:left;padding:9px;">Estado</th><th style="text-align:left;padding:9px;">Administrar</th></tr></thead><tbody>'+
      (perfiles.data||[]).map(p=>{
        const asignados=(asignaciones.data||[]).filter(a=>a.usuario_id===p.id).map(a=>roleById.get(a.rol_id)).filter(Boolean);
        const roleText=asignados.map(x=>escapar(x.nombre)+(puedeGestionar&&p.id!==usuarioActual.id&&!["administrador","propietario"].includes(x.codigo)?' <button type="button" data-quitar-rol="'+p.id+'" data-codigo-rol="'+escapar(x.codigo)+'" style="padding:4px 7px;margin:2px;background:#a52a22;color:white;">Quitar</button>':"")).join(" ")||"Sin rol activo";
        const select=puedeGestionar?'<select data-rol-usuario="'+p.id+'" style="max-width:190px;padding:8px;">'+opciones.map(x=>'<option value="'+escapar(x.codigo)+'">'+escapar(x.nombre)+'</option>').join("")+'</select>':'';
        const actions=puedeGestionar&&p.id!==usuarioActual.id?'<button type="button" data-asignar-rol="'+p.id+'" style="padding:8px 10px;">Asignar rol</button> <button type="button" data-estado-usuario="'+p.id+'" data-activo="'+p.activo+'" style="padding:8px 10px;background:'+(p.activo?"#a52a22":"#0b6847")+';color:white;">'+(p.activo?"Desactivar":"Reactivar")+'</button>':'';
        return '<tr style="border-top:1px solid #dce5df;"><td style="padding:9px;">'+escapar(p.nombre||"Sin nombre")+'<small style="display:block;color:#647067;">'+escapar(p.email||"")+'</small></td><td style="padding:9px;">'+roleText+'</td><td style="padding:9px;">'+(p.activo?"Activo":"Inactivo")+'</td><td style="padding:9px;"><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">'+select+actions+'</div></td></tr>';
      }).join("")+'</tbody></table>';
    lista.querySelectorAll("[data-asignar-rol]").forEach(b=>b.addEventListener("click",async()=>{
      b.disabled=true;
      try{const id=b.dataset.asignarRol,select=lista.querySelector('[data-rol-usuario="'+id+'"]');const {error}=await clienteAdmin.rpc("bd_asignar_rol",{p_usuario_id:id,p_codigo_rol:select.value});if(error)throw error;aviso.textContent="Rol asignado correctamente.";aviso.className="mensaje activo ok";await cargarPersonal();}
      catch(e){aviso.textContent=e.message;aviso.className="mensaje activo error";}
      finally{b.disabled=false;}
    }));
    lista.querySelectorAll("[data-quitar-rol]").forEach(b=>b.addEventListener("click",async()=>{
      if(!confirm("¿Retirar este rol a la persona seleccionada?"))return;
      b.disabled=true;
      try{const {error}=await clienteAdmin.rpc("bd_quitar_rol",{p_usuario_id:b.dataset.quitarRol,p_codigo_rol:b.dataset.codigoRol});if(error)throw error;aviso.textContent="Rol retirado correctamente.";aviso.className="mensaje activo ok";await cargarPersonal();}
      catch(e){aviso.textContent=e.message;aviso.className="mensaje activo error";}
      finally{b.disabled=false;}
    }));
    lista.querySelectorAll("[data-estado-usuario]").forEach(b=>b.addEventListener("click",async()=>{
      const activo=b.dataset.activo!=="true";
      if(!confirm(activo?"¿Reactivar este perfil?":"¿Desactivar este perfil?"))return;
      b.disabled=true;
      try{const {error}=await clienteAdmin.rpc("bd_cambiar_estado_usuario",{p_usuario_id:b.dataset.estadoUsuario,p_activo:!activo});if(error)throw error;aviso.textContent="Estado del perfil actualizado.";aviso.className="mensaje activo ok";await cargarPersonal();}
      catch(e){aviso.textContent=e.message;aviso.className="mensaje activo error";}
      finally{b.disabled=false;}
    }));
  } catch(error) {
    console.error(error);
    lista.textContent="No se pudo cargar el personal: "+(error.message||"error de consulta");
  }
}

async function invitarPersonal(event) {
  event.preventDefault();
  const boton = $("btnInvitar");
  const resultado = $("resultadoInvitacion");
  boton.disabled = true;
  resultado.textContent = "Enviando invitación...";

  try {
    const { data, error } = await clienteAdmin.functions.invoke("bd-invitar-usuario", {
      body: {
        nombre:$("usuarioNombre").value.trim(),
        email:$("usuarioEmail").value.trim(),
        rol:$("usuarioRol").value
      }
    });
    if (error) throw error;
    if (!data?.ok) throw new Error(data?.error || "No se pudo enviar la invitación.");
    resultado.textContent = "Invitación enviada a " + data.email + " con el rol " + data.rol + ".";
    $("invitarForm").reset();
  } catch (error) {
    console.error(error);
    let detalle = error.message || "No se pudo enviar la invitación.";
    if (error.context && typeof error.context.json === "function") {
      try {
        const respuesta = await error.context.json();
        detalle = respuesta.error || detalle;
      } catch (_) {}
    }
    resultado.textContent = detalle;
  } finally {
    boton.disabled = false;
  }
}

async function iniciar() {
  $("selectorSeccion").addEventListener("change", mostrarSeccion);
  $("descripcion").addEventListener("input", actualizarContador);
  $("foto").addEventListener("change", cargarFoto);
  $("btnGuardar").addEventListener("click", guardarCambios);
  $("btnPreview").addEventListener("click", mostrarPreview);
  $("btnEliminar").addEventListener("click", eliminarPlatillo);
  $("btnCancelar").addEventListener("click", limpiarEditor);
  $("btnNuevo").addEventListener("click", nuevoPlatillo);
  $("btnRevisar").addEventListener("click", mostrarSeccionPreview);
  $("loginForm").addEventListener("submit", iniciarSesion);
  $("passwordSetupForm").addEventListener("submit", guardarNuevaPassword);
  $("btnRecuperar").addEventListener("click", recuperarPassword);
  $("invitarForm").addEventListener("submit", invitarPersonal);
  $("btnCerrarSesion").addEventListener("click", cerrarSesion);

  document.querySelectorAll("[data-password]").forEach(boton => {
    boton.addEventListener("click", () => {
      const campo = $(boton.dataset.password);
      const mostrar = campo.type === "password";
      campo.type = mostrar ? "text" : "password";
      boton.textContent = mostrar ? "◉̸" : "◉";
      boton.setAttribute("aria-label", mostrar ? "Ocultar contraseña" : "Mostrar contraseña");
      boton.setAttribute("aria-pressed", String(mostrar));
    });
  });

  document.querySelectorAll("[data-cerrar]").forEach(boton => {
    boton.addEventListener("click", () => cerrarModal(boton.dataset.cerrar));
  });

  document.querySelectorAll(".modal").forEach(modal => {
    modal.addEventListener("click", event => {
      if (event.target === modal) modal.classList.remove("activo");
    });
  });

  // Escuchar primero los eventos de Auth: PASSWORD_RECOVERY y SIGNED_IN pueden
  // llegar al completar la validación del enlace que abrió el correo.
  let eventoDeRecuperacion = false;
  clienteAdmin.auth.onAuthStateChange((evento, session) => {
    if (evento === "PASSWORD_RECOVERY") eventoDeRecuperacion = true;
    const esEnlaceDeAcceso = tipoEnlaceInicial === "invite" ||
      tipoEnlaceInicial === "recovery" ||
      eventoDeRecuperacion;

    if (session && esEnlaceDeAcceso) {
      $("loginPanel").style.display = "none";
      $("panelAdmin").style.display = "none";
      $("passwordPanel").style.display = "block";
      $("mensajePassword").className = "mensaje";
    }
  });

  if (errorAuthInicial.code || errorAuthInicial.description) {
    $("loginPanel").style.display = "block";
    mensaje(
      "El enlace no pudo validarse o ya venció. Solicita una nueva invitación o recuperación. " +
      decodeURIComponent(errorAuthInicial.description.replace(/\\+/g, " ")),
      "error"
    );
    return;
  }

  let resultadoSesion;
  try {
    // getSession espera a que Supabase termine la detección del callback en la URL.
    resultadoSesion = await clienteAdmin.auth.getSession();
  } catch (errorSesion) {
    console.error(errorSesion);
    mensaje("No se pudo procesar el enlace de acceso. Vuelve a abrirlo desde el correo en el navegador.", "error");
    return;
  }

  if (resultadoSesion.error) {
    console.error(resultadoSesion.error);
    mensaje("No se pudo validar la sesión del enlace: " + resultadoSesion.error.message, "error");
    return;
  }

  const session = resultadoSesion.data.session;
  const esEnlaceDeAcceso = tipoEnlaceInicial === "invite" ||
    tipoEnlaceInicial === "recovery" ||
    eventoDeRecuperacion;

  if (session && esEnlaceDeAcceso) {
    $("loginPanel").style.display = "none";
    $("panelAdmin").style.display = "none";
    $("passwordPanel").style.display = "block";
    return;
  }

  if (session) {
    try {
      await abrirAdministrador(session);
    } catch (errorSesion) {
      console.error(errorSesion);
      mensaje(errorSesion.message || "No se pudo validar la sesión.", "error");
      await clienteAdmin.auth.signOut();
      $("loginPanel").style.display = "block";
    }
    return;
  }

  // Si el navegador abrió la página pero no conservó la sesión, no mostrar un
  // formulario de contraseña que no podría guardarse. Explicar cómo reintentar.
  if (esEnlaceDeAcceso) {
    $("loginPanel").style.display = "none";
    $("passwordPanel").style.display = "block";
    $("btnGuardarPassword").disabled = true;
    mensaje("El enlace llegó al administrador, pero el navegador no conservó la sesión segura. Abre el enlace original en Chrome (no dentro de la vista previa del correo) y vuelve a intentarlo.", "error");
    return;
  }

  $("loginPanel").style.display = "block";
}

document.addEventListener("DOMContentLoaded", iniciar);
