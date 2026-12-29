/* =========================================================
   MAR Y CHELAS P.V. — CATÁLOGO PÚBLICO
   Supabase como fuente principal y JSON como respaldo.
   Los módulos especiales se conservan en el HTML.
========================================================= */
(function () {
  "use strict";

  const SUPABASE_URL = "https://cjsiycrqhzfydrfdznyb.supabase.co";
  const SUPABASE_KEY = "sb_publishable_AO7iewGKxu4jt7AgAx5nOA_kR8afP5Y";

  const SECCIONES = {
    entradas: "Entradas",
    ceviches: "Ceviches",
    calientes: "Calientes",
    camarones: "Camarones al gusto",
    aguachiles: "Aguachiles",
    tostadas: "Tostadas",
    charolas: "Charolas",
    extras: "Extras",
    bebidas: "Bebidas"
  };

  const cliente = window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false
        }
      })
    : null;

  function normalizar(valor) {
    return String(valor || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function obtenerSeccion(categoria) {
    const nombre = normalizar(categoria);
    for (const [id, etiqueta] of Object.entries(SECCIONES)) {
      if (normalizar(etiqueta) === nombre) return id;
    }
    if (nombre.includes("caliente")) return "calientes";
    return "";
  }

  function rutaImagen(ruta) {
    if (!ruta) return "";
    if (/^(https?:|data:|blob:)/i.test(ruta)) return ruta;
    return ruta.startsWith("/") ? ruta : "./" + ruta.replace(/^\.\//, "");
  }

  function agregarAlPedido(producto) {
    if (typeof window.agregar === "function") {
      window.agregar(producto.nombre, Number(producto.precio || 0));
    }
  }

  function crearTarjeta(producto) {
    const articulo = document.createElement("article");
    articulo.className = "producto";

    const foto = document.createElement("div");
    foto.className = "producto-foto";

    if (producto.imagen_path) {
      const imagen = document.createElement("img");
      imagen.src = rutaImagen(producto.imagen_path);
      imagen.alt = producto.nombre || "Platillo";
      imagen.loading = "lazy";
      imagen.onerror = function () {
        foto.replaceChildren();
        const sinFoto = document.createElement("span");
        sinFoto.className = "sin-foto";
        sinFoto.textContent = "Fotografía no disponible";
        foto.appendChild(sinFoto);
      };
      foto.appendChild(imagen);
    } else {
      const sinFoto = document.createElement("span");
      sinFoto.className = "sin-foto";
      sinFoto.textContent = "Mar y Chelas";
      foto.appendChild(sinFoto);
    }

    const contenido = document.createElement("div");
    contenido.className = "producto-contenido";

    const titulo = document.createElement("h3");
    titulo.textContent = producto.nombre || "Platillo";
    contenido.appendChild(titulo);

    if (producto.descripcion) {
      const descripcion = document.createElement("p");
      descripcion.className = "producto-descripcion";
      descripcion.textContent = producto.descripcion;
      contenido.appendChild(descripcion);
    }

    if (producto.precio !== null && producto.precio !== undefined) {
      const precio = document.createElement("div");
      precio.className = "precio";
      precio.textContent = "$" + Number(producto.precio).toLocaleString("es-MX");
      contenido.appendChild(precio);
    }

    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "btn-agregar";
    boton.textContent = "🛒 Agregar al pedido";
    boton.addEventListener("click", function () {
      agregarAlPedido(producto);
    });
    contenido.appendChild(boton);

    articulo.append(foto, contenido);
    return articulo;
  }

  function crearFilaSimple(producto) {
    const fila = document.createElement("div");
    fila.className = "bebida";

    const nombre = document.createElement("span");
    nombre.textContent = producto.nombre || "Producto";

    const precio = document.createElement("strong");
    precio.textContent = producto.precio === null || producto.precio === undefined
      ? "Consultar"
      : "$" + Number(producto.precio).toLocaleString("es-MX");

    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = "categoria-btn";
    boton.textContent = "+";
    boton.setAttribute("aria-label", "Agregar " + (producto.nombre || "producto"));
    boton.addEventListener("click", function () {
      agregarAlPedido(producto);
    });

    fila.append(nombre, precio, boton);
    return fila;
  }

  function mostrarCatalogo(productosPorSeccion) {
    Object.keys(SECCIONES).forEach(function (id) {
      const seccion = document.getElementById(id);
      if (!seccion) return;

      const productos = productosPorSeccion[id] || [];

      if (id === "camarones" || id === "charolas") {
        const selector = id === "camarones" ? "#modalCamarones .camarones-grid" : "#modalCharolas .charolas-modal-grid";
        const contenedor = document.querySelector(selector);
        if (!contenedor) return;
        const fragmento = document.createDocumentFragment();
        productos.forEach(function (producto) {
          const tarjeta = document.createElement("article");
          tarjeta.className = id === "camarones" ? "camaron-card" : "charola-modal-card";
          const foto = document.createElement("div");
          foto.className = id === "camarones" ? "producto-foto" : "charola-modal-foto";
          if (producto.imagen_path) {
            const imagen = document.createElement("img");
            imagen.src = rutaImagen(producto.imagen_path);
            imagen.alt = producto.nombre || "Platillo";
            imagen.onerror = function () { imagen.remove(); };
            foto.appendChild(imagen);
          }
          const cuerpo = document.createElement("div");
          cuerpo.className = id === "camarones" ? "camaron-card-contenido" : "charola-modal-card-contenido";
          const titulo = document.createElement("h3");
          titulo.textContent = producto.nombre || "Producto";
          const descripcion = document.createElement("p");
          descripcion.textContent = producto.descripcion || "";
          const precio = document.createElement("div");
          precio.className = id === "camarones" ? "camaron-card-precio" : "charola-modal-precio";
          precio.textContent = "$" + Number(producto.precio || 0).toLocaleString("es-MX");
          const boton = document.createElement("button");
          boton.type = "button";
          boton.className = id === "camarones" ? "btn-ordenar-camaron" : "btn-ordenar-charola";
          boton.textContent = "🛒 AGREGAR AL PEDIDO";
          boton.addEventListener("click", function () { agregarAlPedido(producto); });
          cuerpo.append(titulo, descripcion, precio, boton);
          tarjeta.append(foto, cuerpo);
          fragmento.appendChild(tarjeta);
        });
        contenedor.replaceChildren(fragmento);
        return;
      }

      if (id === "extras" || id === "bebidas") {
        const contenedor = seccion.querySelector(".bebidas-grid");
        if (!contenedor) return;
        const fragmento = document.createDocumentFragment();

        productos.forEach(function (producto) {
          if (id === "extras") {
            fragmento.appendChild(crearTarjeta(producto));
          } else {
            fragmento.appendChild(crearFilaSimple(producto));
          }
        });

        contenedor.replaceChildren(fragmento);
        return;
      }

      const contenedor = seccion.querySelector(".productos");
      if (!contenedor) return;

      const fragmento = document.createDocumentFragment();

      productos.forEach(function (producto) {
        fragmento.appendChild(crearTarjeta(producto));
      });

      if (id === "calientes") {
        const especial = contenedor.querySelector(".producto:has(.btn-ver-camarones)");
        if (especial) fragmento.appendChild(especial);
      }

      contenedor.replaceChildren(fragmento);
    });
  }

  async function cargarRespaldoJSON() {
    const respuesta = await fetch("./data/menu.json", { cache: "no-store" });
    if (!respuesta.ok) throw new Error("No se pudo cargar el menú de respaldo.");
    const menu = await respuesta.json();
    const agrupado = {};

    Object.keys(SECCIONES).forEach(function (id) {
      agrupado[id] = (menu[id] || []).map(function (producto) {
        return {
          id: producto.id,
          nombre: producto.nombre,
          descripcion: producto.descripcion || "",
          precio: Number(producto.precio || 0),
          imagen_path: producto.foto || null
        };
      });
    });

    return agrupado;
  }

  async function cargarCatalogo() {
    try {
      if (cliente) {
        const { data, error } = await cliente
          .from("bd_menu_publico")
          .select("id,categoria,nombre,descripcion,precio,imagen_path,orden")
          .order("orden", { ascending: true })
          .order("nombre", { ascending: true });

        if (error) throw error;

        if (Array.isArray(data) && data.length) {
          const agrupado = {};
          Object.keys(SECCIONES).forEach(id => agrupado[id] = []);

          data.forEach(function (producto) {
            const seccion = obtenerSeccion(producto.categoria);
            if (seccion) agrupado[seccion].push(producto);
          });

          mostrarCatalogo(agrupado);
          document.documentElement.dataset.catalogo = "supabase";
          return;
        }
      }

      throw new Error("Catálogo remoto no disponible; se usará el respaldo.");
    } catch (error) {
      console.warn("Mar y Chelas: usando menú de respaldo.", error);

      try {
        const respaldo = await cargarRespaldoJSON();
        mostrarCatalogo(respaldo);
        document.documentElement.dataset.catalogo = "respaldo";
      } catch (errorRespaldo) {
        console.error("No se pudo cargar el menú.", errorRespaldo);
      }
    }
  }

  window.marYChelasRecargarCatalogo = cargarCatalogo;
  document.addEventListener("DOMContentLoaded", cargarCatalogo);
})();
