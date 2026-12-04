// =========================================================
// PLANEA — Script Principal (Conectado con Spring Boot & PostgreSQL)
// ---------------------------------------------------------
// Cada página HTML declara <body data-page="..."> y este archivo
// ejecuta solo la lógica de esa página. La comunicación con la
// API REST es la misma de siempre (mismos endpoints y JSON).
// =========================================================

// 1. URLs de la API REST (Spring Boot en http://localhost:8080)
const API_BASE = "http://localhost:8080/api";
const API_USUARIOS = `${API_BASE}/usuarios`;
const API_PLANES = `${API_BASE}/planes`;
const API_INSCRIPCIONES = `${API_BASE}/inscripciones`;
const API_FAVORITOS = `${API_BASE}/favoritos`;
const API_CATEGORIAS = `${API_BASE}/categorias`;

// 2. ROLES
// La entidad Usuario del backend no tiene campo "rol", así que el rol
// Administrador se asigna en el frontend a los correos de esta lista.
// Para crear un admin: regístrate con uno de estos correos.
const CORREOS_ADMIN = ["admin@planea.com"];
const ROL_ADMIN = "ADMIN";
const ROL_USUARIO = "USUARIO";

// 3. Catálogo base de categorías (se usa si /api/categorias está vacío o caído)
const CATEGORIAS_BASE = [
    { id: 1, nombre: "Juegos", icono: "bi-controller" },
    { id: 2, nombre: "Entretenimiento", icono: "bi-film" },
    { id: 3, nombre: "Gastronomía", icono: "bi-cup-hot" },
    { id: 4, nombre: "Naturaleza", icono: "bi-tree" },
    { id: 5, nombre: "Deportes", icono: "bi-trophy" },
    { id: 6, nombre: "Música", icono: "bi-music-note-beamed" }
];

const ICONOS_CATEGORIA = {
    "Juegos": "bi-controller",
    "Entretenimiento": "bi-film",
    "Gastronomía": "bi-cup-hot",
    "Naturaleza": "bi-tree",
    "Deportes": "bi-trophy",
    "Música": "bi-music-note-beamed"
};

const IMAGENES_CATEGORIA = {
    "Juegos": "https://images.unsplash.com/photo-1610890716171-6b1bb98ffd09?auto=format&fit=crop&w=800&q=80",
    "Entretenimiento": "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=800&q=80",
    "Gastronomía": "https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=800&q=80",
    "Naturaleza": "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=800&q=80",
    "Deportes": "https://images.unsplash.com/photo-1461896836934-ffe607ba8211?auto=format&fit=crop&w=800&q=80",
    "Música": "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80"
};
const IMAGEN_GENERICA = "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=800&q=80";

const GRUPOS_PRIVADOS = [
    { valor: "Pareja", icono: "bi-heart-fill" },
    { valor: "Familia", icono: "bi-house-heart-fill" },
    { valor: "Amigos", icono: "bi-people-fill" }
];

// Planes demo (se muestran solo si el servidor Spring Boot está apagado)
const planesFigmaDemo = [
    {
        id: 1, nombre: "Torneo de Catan & Juegos de Mesa",
        categoria: { id: 1, nombre: "Juegos" },
        descripcion: "Tarde épica de estrategia, risas y pizza para fanáticos de los juegos de mesa clásicos y modernos.",
        lugar: "Café Lúdico El Tablero", cupos: 12, presupuesto: 15.00,
        fecha: "2026-12-15", hora: "17:00", tipo: "publico"
    },
    {
        id: 2, nombre: "Noche de Cine Clásico al Aire Libre",
        categoria: { id: 2, nombre: "Entretenimiento" },
        descripcion: "Proyección bajo las estrellas de películas de culto. Trae tu manta y tus snacks favoritos.",
        lugar: "Parque de las Aguas", cupos: 35, presupuesto: 0.00,
        fecha: "2026-12-18", hora: "19:30", tipo: "publico"
    },
    {
        id: 3, nombre: "Cata de Café de Especialidad & Postres",
        categoria: { id: 3, nombre: "Gastronomía" },
        descripcion: "Degustación guiada de 4 variedades de café peruano maridadas con postres artesanales de autor.",
        lugar: "Origen Tostadores", cupos: 10, presupuesto: 38.00,
        fecha: "2026-12-20", hora: "16:00", tipo: "publico"
    }
];

// Caché en memoria para sincronización en tiempo real
const estado = {
    planes: [],
    favoritos: [],
    inscripciones: [],         // inscripciones del usuario logueado
    inscripcionesTodas: null,  // todas (para calcular cupos disponibles)
    categorias: [],
    modoDemo: false
};

// Cada página define cómo volver a pintarse después de una acción
let refrescarVista = () => {};

// =========================================================
// INICIALIZACIÓN (enrutador por página)
// =========================================================
document.addEventListener("DOMContentLoaded", async () => {
    renderNavbar();
    renderFooter();
    mostrarFlash();

    const paginas = {
        inicio: initInicio,
        explorar: initExplorar,
        plan: initPlanDetalle,
        "crear-plan": initCrearPlan,
        favoritos: initFavoritos,
        "mis-planes": initMisPlanes,
        perfil: initPerfil,
        login: initLogin,
        registro: initRegistro,
        admin: typeof initAdmin === "function" ? initAdmin : null
    };

    const init = paginas[document.body.dataset.page];
    if (init) await init();
});

// =========================================================
// CLIENTE HTTP (fetch hacia Spring Boot)
// =========================================================
async function apiFetch(url, opciones = {}) {
    const config = { ...opciones };
    const headers = { ...(config.headers || {}) };
    if (config.body) headers["Content-Type"] = "application/json";

    // Spring Security + JWT: cada petición lleva "Authorization: Bearer <token>"
    const sesion = usuarioLogueado();
    if (sesion?.token) headers["Authorization"] = `Bearer ${sesion.token}`;
    config.headers = headers;

    const res = await fetch(url, config);

    // Token vencido o inválido -> se cierra la sesión y se vuelve al login
    if (res.status === 401 && sesion?.token && !url.endsWith("/auth/login")) {
        localStorage.removeItem("planeaSesion");
        sessionStorage.setItem("planeaVolverA", window.location.href);
        flash("Tu sesión expiró. Inicia sesión de nuevo.", "warning");
        window.location.href = "login.html";
        throw Object.assign(new Error("Sesión expirada"), { status: 401 });
    }

    if (!res.ok) {
        // El backend responde los errores como JSON: { estado, error, mensaje, fecha }
        const detalle = await res.text().catch(() => "");
        let mensaje = detalle;
        try { mensaje = JSON.parse(detalle).mensaje || detalle; } catch { /* no era JSON */ }
        const error = new Error(mensaje || `HTTP ${res.status}`);
        error.status = res.status;
        throw error;
    }
    if (res.status === 204) return null;
    const texto = await res.text();
    return texto ? JSON.parse(texto) : null;
}

const api = {
    get: url => apiFetch(url),
    post: (url, datos) => apiFetch(url, { method: "POST", body: JSON.stringify(datos) }),
    put: (url, datos) => apiFetch(url, { method: "PUT", body: JSON.stringify(datos) }),
    del: url => apiFetch(url, { method: "DELETE" })
};

// =========================================================
// SESIÓN DE USUARIO Y ROLES (localStorage)
// =========================================================
function usuarioLogueado() {
    try {
        const sesion = JSON.parse(localStorage.getItem("planeaSesion") || "null");
        // Sesiones antiguas sin JWT ya no sirven: hay que volver a iniciar sesión
        if (sesion && !sesion.token) {
            localStorage.removeItem("planeaSesion");
            return null;
        }
        return sesion;
    } catch {
        return null;
    }
}

function rolDeCorreo(correo) {
    return CORREOS_ADMIN.includes(String(correo || "").toLowerCase()) ? ROL_ADMIN : ROL_USUARIO;
}

// El rol viene del backend (login JWT). El servidor vuelve a verificarlo en cada petición.
function esAdmin(sesion = usuarioLogueado()) {
    return !!sesion && sesion.rol === ROL_ADMIN;
}

// Guarda el token JWT y los datos públicos del usuario que devuelve POST /api/auth/login
function guardarSesion(usuario, token) {
    localStorage.setItem("planeaSesion", JSON.stringify({
        id: usuario.id,
        nombre: usuario.nombre,
        apellido: usuario.apellido,
        correo: usuario.correo,
        rol: usuario.rol || rolDeCorreo(usuario.correo),
        token
    }));
}

// Mensaje legible para mostrar al usuario a partir de un error de la API
function mensajeError(error, porDefecto) {
    if (!error || !error.status) return "No se pudo conectar con el servidor Spring Boot (puerto 8080).";
    return error.message && !error.message.startsWith("HTTP ") ? error.message : porDefecto;
}

function cerrarSesion() {
    localStorage.removeItem("planeaSesion");
    flash("Sesión cerrada correctamente.");
    window.location.href = "Index.html";
}

// Si no hay sesión, manda al login y recuerda a dónde volver
function requerirSesion() {
    const sesion = usuarioLogueado();
    if (!sesion) {
        sessionStorage.setItem("planeaVolverA", window.location.href);
        flash("Inicia sesión para continuar.");
        window.location.href = "login.html";
        return null;
    }
    return sesion;
}

function irALogin(mensaje = "Inicia sesión para continuar.") {
    sessionStorage.setItem("planeaVolverA", window.location.href);
    flash(mensaje);
    window.location.href = "login.html";
}

function esCreador(plan, sesion = usuarioLogueado()) {
    return !!sesion && !!plan?.creador && String(plan.creador.id) === String(sesion.id);
}

// =========================================================
// LAYOUT COMPARTIDO: NAVBAR Y FOOTER
// =========================================================
function iniciales(nombre = "", apellido = "") {
    return ((nombre[0] || "") + (apellido[0] || "")).toUpperCase() || "U";
}

function renderNavbar() {
    const cont = document.getElementById("navbar");
    if (!cont) return;

    const pagina = document.body.dataset.page;
    const sesion = usuarioLogueado();
    const admin = esAdmin(sesion);

    const link = (href, id, icono, texto, extra = "") => `
        <li class="nav-item">
            <a class="nav-link ${pagina === id ? "active" : ""}" href="${href}" ${pagina === id ? 'aria-current="page"' : ""}>
                <i class="bi ${icono} me-1"></i>${texto}${extra}
            </a>
        </li>`;

    const enlaces = [
        link("Index.html", "inicio", "bi-house", "Inicio"),
        link("explorar.html", "explorar", "bi-compass", "Explorar")
    ];
    if (sesion) {
        enlaces.push(link("mis-planes.html", "mis-planes", "bi-calendar-check", "Mis planes"));
        enlaces.push(link("favoritos.html", "favoritos", "bi-heart", "Favoritos",
            `<span class="badge-nav" id="navNumFavoritos">0</span>`));
    }
    if (admin) {
        enlaces.push(link("admin.html", "admin", "bi-shield-lock", "Admin"));
    }

    const derecha = sesion ? `
        <a href="crear-plan.html" class="btn btn-nav-claro rounded-pill px-3 ${pagina === "crear-plan" ? "active" : ""}">
            <i class="bi bi-plus-lg me-1"></i>Crear plan
        </a>
        <div class="dropdown">
            <button class="btn btn-nav-ghost rounded-pill d-flex align-items-center gap-2 ps-1 pe-3 py-1" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Menú de usuario">
                <span class="avatar">${escaparHTML(iniciales(sesion.nombre, sesion.apellido))}</span>
                <span class="text-truncate" style="max-width:110px;">${escaparHTML(sesion.nombre)}</span>
                <i class="bi bi-chevron-down small"></i>
            </button>
            <ul class="dropdown-menu dropdown-menu-end">
                <li class="px-3 py-2">
                    <div class="fw-bold text-dark-purple">${escaparHTML(sesion.nombre)} ${escaparHTML(sesion.apellido || "")}</div>
                    <div class="small text-secondary text-truncate" style="max-width:220px;">${escaparHTML(sesion.correo)}</div>
                    <span class="badge rounded-pill mt-2 ${admin ? "admin-badge" : "text-bg-light border text-primary"}">
                        <i class="bi ${admin ? "bi-shield-check" : "bi-person"} me-1"></i>${admin ? "Administrador" : "Usuario"}
                    </span>
                </li>
                <li><hr class="dropdown-divider"></li>
                <li><a class="dropdown-item" href="perfil.html"><i class="bi bi-person me-2"></i>Mi perfil</a></li>
                <li><a class="dropdown-item" href="mis-planes.html"><i class="bi bi-calendar-check me-2"></i>Mis planes</a></li>
                <li><a class="dropdown-item" href="favoritos.html"><i class="bi bi-heart me-2"></i>Favoritos</a></li>
                ${admin ? `<li><a class="dropdown-item" href="admin.html"><i class="bi bi-shield-lock me-2"></i>Panel de administración</a></li>` : ""}
                <li><hr class="dropdown-divider"></li>
                <li><button class="dropdown-item text-danger" type="button" onclick="cerrarSesion()"><i class="bi bi-box-arrow-right me-2"></i>Cerrar sesión</button></li>
            </ul>
        </div>` : `
        <a href="login.html" class="btn btn-nav-ghost rounded-pill px-4">Iniciar sesión</a>
        <a href="registro.html" class="btn btn-nav-claro rounded-pill px-4">Registrarse</a>`;

    cont.innerHTML = `
    <header class="planea-header sticky-top">
        <div class="container">
            <nav class="navbar navbar-expand-xl planea-navbar navbar-capsula">
                <a href="Index.html" class="navbar-brand">
                    <svg class="logo-marca" viewBox="0 0 200 200" fill="currentColor" aria-hidden="true"><path d="M92.0 8.0L97.0 60.0L113.2 50.8L104.0 67.0L144.0 72.0L104.0 77.0L113.2 93.2L97.0 84.0L92.0 118.0L87.0 84.0L70.8 93.2L80.0 77.0L40.0 72.0L80.0 67.0L70.8 50.8L87.0 60.0Z"/><path d="M152.0 21.0L154.8 33.2L167.0 36.0L154.8 38.8L152.0 51.0L149.2 38.8L137.0 36.0L149.2 33.2Z"/><path d="M28.0 109.0L30.5 119.5L41.0 122.0L30.5 124.5L28.0 135.0L25.5 124.5L15.0 122.0L25.5 119.5Z"/><path d="M130 90C176 126 132 190 8 190C104 174 146 140 130 90Z"/><path d="M52 134C80 144 110 135 123 108C118 136 90 152 52 134Z"/></svg><span class="logo-texto">Planea</span>
                </a>
                <button class="navbar-toggler navbar-toggler-planea" type="button" data-bs-toggle="collapse" data-bs-target="#menuPrincipal" aria-controls="menuPrincipal" aria-expanded="false" aria-label="Abrir menú">
                    <i class="bi bi-list"></i>
                </button>
                <div class="collapse navbar-collapse" id="menuPrincipal">
                    <ul class="navbar-nav mx-xl-auto gap-xl-1">${enlaces.join("")}</ul>
                    <div class="acciones-nav d-flex flex-wrap align-items-center gap-2 py-2 py-xl-0">${derecha}</div>
                </div>
            </nav>
        </div>
    </header>`;
    // Cambia el ícono hamburguesa ↔ cerrar
    const menu = document.getElementById("menuPrincipal");
    const icono = cont.querySelector(".navbar-toggler-planea i");
    menu?.addEventListener("show.bs.collapse", () => { icono.className = "bi bi-x-lg"; });
    menu?.addEventListener("hide.bs.collapse", () => { icono.className = "bi bi-list"; });
}

function renderFooter() {
    const cont = document.getElementById("footer");
    if (!cont) return;
    cont.innerHTML = `
    <footer class="planea-footer pt-5 pb-4 mt-5">
        <div class="container">
            <div class="row g-4">
                <div class="col-lg-5">
                    <div class="brand fs-3 d-flex align-items-center gap-2 mb-2">
                        <svg class="logo-marca" viewBox="0 0 200 200" fill="currentColor" aria-hidden="true"><path d="M92.0 8.0L97.0 60.0L113.2 50.8L104.0 67.0L144.0 72.0L104.0 77.0L113.2 93.2L97.0 84.0L92.0 118.0L87.0 84.0L70.8 93.2L80.0 77.0L40.0 72.0L80.0 67.0L70.8 50.8L87.0 60.0Z"/><path d="M152.0 21.0L154.8 33.2L167.0 36.0L154.8 38.8L152.0 51.0L149.2 38.8L137.0 36.0L149.2 33.2Z"/><path d="M28.0 109.0L30.5 119.5L41.0 122.0L30.5 124.5L28.0 135.0L25.5 124.5L15.0 122.0L25.5 119.5Z"/><path d="M130 90C176 126 132 190 8 190C104 174 146 140 130 90Z"/><path d="M52 134C80 144 110 135 123 108C118 136 90 152 52 134Z"/></svg><span class="logo-texto">Planea</span>
                    </div>
                    <p class="mb-3" style="max-width:360px;">Donde cualquier momento es un plan. Crea, descubre y organiza actividades con personas que comparten tus intereses.</p>
                    <div class="d-flex gap-2">
                        <a href="#" class="btn btn-outline-light btn-icon btn-sm" aria-label="Instagram"><i class="bi bi-instagram"></i></a>
                        <a href="#" class="btn btn-outline-light btn-icon btn-sm" aria-label="Facebook"><i class="bi bi-facebook"></i></a>
                        <a href="#" class="btn btn-outline-light btn-icon btn-sm" aria-label="TikTok"><i class="bi bi-tiktok"></i></a>
                    </div>
                </div>
                <div class="col-6 col-lg-2 offset-lg-1">
                    <h6 class="fw-bold mb-3">Descubre</h6>
                    <ul class="list-unstyled d-grid gap-2 mb-0">
                        <li><a href="explorar.html">Explorar planes</a></li>
                        <li><a href="Index.html#categorias">Categorías</a></li>
                        <li><a href="Index.html#como-funciona">Cómo funciona</a></li>
                    </ul>
                </div>
                <div class="col-6 col-lg-2">
                    <h6 class="fw-bold mb-3">Tu cuenta</h6>
                    <ul class="list-unstyled d-grid gap-2 mb-0">
                        <li><a href="crear-plan.html">Crear plan</a></li>
                        <li><a href="mis-planes.html">Mis planes</a></li>
                        <li><a href="favoritos.html">Favoritos</a></li>
                    </ul>
                </div>
                <div class="col-lg-2">
                    <h6 class="fw-bold mb-3">Acceso</h6>
                    <ul class="list-unstyled d-grid gap-2 mb-0">
                        <li><a href="login.html">Iniciar sesión</a></li>
                        <li><a href="registro.html">Registrarse</a></li>
                    </ul>
                </div>
            </div>
            <hr class="border-light opacity-25 my-4">
            <p class="small mb-0 text-center">&copy; 2026 PLANEA. Todos los derechos reservados.</p>
        </div>
    </footer>`;
}

function actualizarContadoresNavbar() {
    const navFav = document.getElementById("navNumFavoritos");
    if (navFav) navFav.textContent = estado.favoritos.filter(f => f.plan).length;
}

// =========================================================
// CARGA DE DATOS DESDE LA API
// =========================================================
async function cargarCategorias() {
    try {
        const data = await api.get(API_CATEGORIAS);
        estado.categorias = (data && data.length) ? data : CATEGORIAS_BASE;
    } catch (error) {
        console.warn("No se pudieron cargar categorías, usando catálogo base:", error);
        estado.categorias = CATEGORIAS_BASE;
    }
    return estado.categorias;
}

// GET /api/planes
async function cargarPlanes() {
    try {
        estado.planes = (await api.get(API_PLANES)) || [];
        estado.modoDemo = false;
    } catch (error) {
        console.warn("Servidor Spring Boot offline o iniciando, cargando planes demo:", error);
        estado.planes = planesFigmaDemo;
        estado.modoDemo = true;
    }
    return estado.planes;
}

// GET /api/favoritos/usuario/{usuarioId}
async function cargarFavoritos() {
    const sesion = usuarioLogueado();
    if (!sesion || estado.modoDemo) {
        estado.favoritos = [];
    } else {
        try {
            estado.favoritos = (await api.get(`${API_FAVORITOS}/usuario/${sesion.id}`)) || [];
        } catch (error) {
            console.error("Error al cargar favoritos:", error);
            estado.favoritos = [];
        }
    }
    actualizarContadoresNavbar();
    return estado.favoritos;
}

// GET /api/inscripciones/usuario/{usuarioId}
async function cargarInscripciones() {
    const sesion = usuarioLogueado();
    if (!sesion || estado.modoDemo) {
        estado.inscripciones = [];
        return estado.inscripciones;
    }
    try {
        estado.inscripciones = (await api.get(`${API_INSCRIPCIONES}/usuario/${sesion.id}`)) || [];
    } catch (error) {
        console.error("Error al cargar suscripciones:", error);
        estado.inscripciones = [];
    }
    return estado.inscripciones;
}

// GET /api/inscripciones (todas) -> para calcular cupos ocupados
async function cargarInscripcionesTodas() {
    if (estado.modoDemo) {
        estado.inscripcionesTodas = null;
        return null;
    }
    try {
        estado.inscripcionesTodas = (await api.get(API_INSCRIPCIONES)) || [];
    } catch (error) {
        console.warn("No se pudieron consultar todas las inscripciones (cupos):", error);
        estado.inscripcionesTodas = null;
    }
    return estado.inscripcionesTodas;
}

async function cargarTodo() {
    await cargarPlanes();
    await Promise.all([cargarCategorias(), cargarFavoritos(), cargarInscripciones(), cargarInscripcionesTodas()]);
}

// =========================================================
// HELPERS DE PLANES
// =========================================================
function nombreCategoria(plan) {
    if (plan?.categoria && typeof plan.categoria === "object") return plan.categoria.nombre || "General";
    return plan?.categoria || "General";
}

function idCategoria(plan) {
    if (plan?.categoria && typeof plan.categoria === "object") return plan.categoria.id;
    return plan?.categoria_id ?? null;
}

function iconoCategoria(cat) {
    const icono = cat?.icono || ICONOS_CATEGORIA[cat?.nombre] || "bi-tag";
    return icono.startsWith("bi-") ? `<i class="bi ${icono}"></i>` : `<span>${escaparHTML(icono)}</span>`;
}

function imagenCategoria(nombre, categoriaObj = null) {
    return categoriaObj?.imagenUrl || IMAGENES_CATEGORIA[nombre] || IMAGEN_GENERICA;
}

function imagenPlan(plan) {
    const catObj = (plan?.categoria && typeof plan.categoria === "object") ? plan.categoria : null;
    return imagenCategoria(nombreCategoria(plan), catObj);
}

function esGratis(plan) {
    return !plan.presupuesto || parseFloat(plan.presupuesto) === 0;
}

function precioTexto(plan) {
    return esGratis(plan) ? "Gratis" : `S/ ${parseFloat(plan.presupuesto).toFixed(2)}`;
}

function esPasado(plan) {
    return !!plan.fecha && plan.fecha < fechaLocalISO();
}

function buscarPlan(id) {
    return estado.planes.find(p => String(p.id) === String(id));
}

function esFavorito(planId) {
    return estado.favoritos.some(f => f.plan && String(f.plan.id) === String(planId));
}

function estaInscrito(planId) {
    return estado.inscripciones.some(i => i.plan && String(i.plan.id) === String(planId));
}

// Regla: se muestran los planes públicos y, si hay sesión, también los propios
function planesVisibles() {
    const sesion = usuarioLogueado();
    return estado.planes.filter(p => p.tipo === "publico" || esCreador(p, sesion));
}

function cuposInfo(plan) {
    const total = Number(plan.cupos) || 0;
    if (!estado.inscripcionesTodas) return { total, ocupados: null, disponibles: null };
    const ocupados = estado.inscripcionesTodas.filter(i =>
        i.plan && String(i.plan.id) === String(plan.id) && (i.estado || "CONFIRMADO") !== "CANCELADO"
    ).length;
    return { total, ocupados, disponibles: Math.max(0, total - ocupados) };
}

function ordenarPorFecha(planes) {
    return [...planes].sort((a, b) => `${a.fecha || "9999"}${a.hora || ""}`.localeCompare(`${b.fecha || "9999"}${b.hora || ""}`));
}

// =========================================================
// PLANTILLAS
// =========================================================
function plantillaCard(plan, opciones = {}) {
    const { modo = "normal", preview = false } = opciones;
    const sesion = usuarioLogueado();
    const creador = esCreador(plan, sesion);
    const fav = esFavorito(plan.id);
    const inscrito = estaInscrito(plan.id);
    const pasado = esPasado(plan);
    const cupos = cuposInfo(plan);
    const lleno = cupos.disponibles === 0;
    const categoria = nombreCategoria(plan);
    const id = Number(plan.id) || 0;
    const urlDetalle = preview ? "#" : `plan.html?id=${id}`;

    const textoCupos = cupos.disponibles === null
        ? `${escaparHTML(String(plan.cupos || 0))} cupos`
        : (lleno ? "Sin cupos" : `${cupos.disponibles} de ${cupos.total} libres`);

    let estadoBadge = "";
    if (pasado) estadoBadge = `<span class="badge rounded-pill text-bg-secondary plan-estado-badge"><i class="bi bi-clock-history me-1"></i>Finalizado</span>`;
    else if (creador && modo !== "creado") estadoBadge = `<span class="badge rounded-pill text-bg-light plan-estado-badge"><i class="bi bi-star-fill text-warning me-1"></i>Tu plan</span>`;
    else if (inscrito) estadoBadge = `<span class="badge rounded-pill text-bg-success plan-estado-badge"><i class="bi bi-check-circle-fill me-1"></i>Inscrito</span>`;
    else if (lleno) estadoBadge = `<span class="badge rounded-pill text-bg-danger plan-estado-badge">Completo</span>`;

    // Botón principal según contexto
    let accionPrincipal;
    if (preview) {
        accionPrincipal = `<button class="btn btn-primary rounded-pill flex-fill" type="button" disabled><i class="bi bi-person-plus me-1"></i>Unirme</button>`;
    } else if (creador) {
        accionPrincipal = `<a href="crear-plan.html?editar=${id}" class="btn btn-soft rounded-pill flex-fill"><i class="bi bi-pencil-square me-1"></i>Editar</a>`;
    } else if (inscrito) {
        accionPrincipal = `<button class="btn btn-outline-danger rounded-pill flex-fill" type="button" onclick="alternarInscripcion(${id})"><i class="bi bi-person-dash me-1"></i>Salir</button>`;
    } else if (pasado || lleno) {
        accionPrincipal = `<button class="btn btn-light rounded-pill flex-fill" type="button" disabled>${pasado ? "Finalizado" : "Completo"}</button>`;
    } else {
        accionPrincipal = `<button class="btn btn-primary rounded-pill flex-fill" type="button" onclick="alternarInscripcion(${id})"><i class="bi bi-person-plus me-1"></i>Unirme</button>`;
    }

    const accionesCreador = (modo === "creado" && creador) ? `
        <button type="button" class="btn btn-outline-danger rounded-pill btn-icon flex-shrink-0" onclick="eliminarPlan(${id})" title="Eliminar plan" aria-label="Eliminar plan">
            <i class="bi bi-trash3"></i>
        </button>` : "";

    return `
    <article class="plan-card h-100 d-flex flex-column">
        <div class="plan-image-container">
            <a href="${urlDetalle}" tabindex="-1"><img src="${imagenPlan(plan)}" class="plan-card-image" alt="${escaparHTML(categoria)}" loading="lazy"></a>
            <span class="badge rounded-pill plan-type-badge px-3 py-2">
                <i class="bi ${plan.tipo === "privado" ? "bi-lock-fill" : "bi-globe2 text-primary"} me-1"></i>${plan.tipo === "privado" ? "Privado" : "Público"}
            </span>
            ${preview ? "" : `
            <button type="button" class="favorite-btn ${fav ? "is-favorite" : ""}" data-fav-plan="${id}" onclick="alternarFavorito(${id})" aria-label="${fav ? "Quitar de favoritos" : "Agregar a favoritos"}">
                <i class="bi ${fav ? "bi-heart-fill" : "bi-heart"}"></i>
            </button>`}
            ${estadoBadge}
        </div>
        <div class="p-4 d-flex flex-column flex-grow-1">
            <div class="d-flex align-items-center gap-2 mb-2 flex-wrap">
                <span class="badge rounded-pill plan-category-badge px-3 py-2">${escaparHTML(categoria)}</span>
                <span class="badge rounded-pill ${esGratis(plan) ? "plan-free-badge" : "plan-price-badge"} px-3 py-2">${precioTexto(plan)}</span>
                ${plan.tipo === "privado" && plan.grupoPrivado ? `<span class="badge rounded-pill private-group-badge px-2 py-2"><i class="bi bi-people-fill me-1"></i>${escaparHTML(plan.grupoPrivado)}</span>` : ""}
            </div>
            <h3 class="plan-title-text mb-2"><a href="${urlDetalle}">${escaparHTML(plan.nombre || "Nombre del plan")}</a></h3>
            <p class="plan-desc-text text-secondary mb-3">${escaparHTML(plan.descripcion || "Describe tu plan para que otros se animen a unirse.")}</p>
            <div class="plan-meta d-grid gap-1 mb-4 mt-auto">
                <div class="d-flex align-items-center gap-2"><i class="bi bi-calendar-event"></i><span>${formatearFechaLarga(plan.fecha)} · ${formatearHora(plan.hora)}</span></div>
                <div class="d-flex align-items-center gap-2 text-truncate"><i class="bi bi-geo-alt"></i><span class="text-truncate">${escaparHTML(plan.lugar || "Por definir")}</span></div>
                <div class="d-flex align-items-center gap-2"><i class="bi bi-people"></i><span>${textoCupos}</span></div>
            </div>
            <div class="d-flex gap-2">
                <a href="${urlDetalle}" class="btn btn-outline-primary rounded-pill flex-fill">Ver detalles</a>
                ${accionPrincipal}
                ${accionesCreador}
            </div>
        </div>
    </article>`;
}

function plantillaVacio({ icono = "bi-calendar-x", titulo, texto, botonTexto, botonHref, botonIcono = "bi-compass" }) {
    return `
    <div class="col-12 col-vacio">
        <div class="empty-state text-center p-5">
            <span class="empty-icon mb-3"><i class="bi ${icono}"></i></span>
            <h3 class="h5 fw-bold">${titulo}</h3>
            <p class="text-secondary mx-auto mb-4" style="max-width:460px;">${texto}</p>
            ${botonTexto ? `<a href="${botonHref}" class="btn btn-primary rounded-pill px-4"><i class="bi ${botonIcono} me-1"></i>${botonTexto}</a>` : ""}
        </div>
    </div>`;
}

function plantillaSkeleton(n = 3) {
    return Array.from({ length: n }, () => `<div class="col"><div class="skeleton" style="height:430px;"></div></div>`).join("");
}

function avisoModoDemo() {
    return estado.modoDemo ? `
    <div class="alert alert-warning border-0 rounded-4 d-flex align-items-center gap-2 mb-4">
        <i class="bi bi-wifi-off fs-5"></i>
        <div><strong>Modo demostración:</strong> no se pudo conectar con Spring Boot (puerto 8080). Se muestran planes de ejemplo.</div>
    </div>` : "";
}

function renderGrid(contenedor, planes, opciones = {}, vacio = null) {
    if (!contenedor) return;
    if (!planes.length) {
        contenedor.innerHTML = vacio ? plantillaVacio(vacio) : "";
        return;
    }
    contenedor.innerHTML = planes.map(p => `<div class="col">${plantillaCard(p, opciones)}</div>`).join("");
}

// =========================================================
// ACCIONES: FAVORITOS (POST / DELETE /api/favoritos)
// =========================================================
async function alternarFavorito(planId) {
    const sesion = usuarioLogueado();
    if (!sesion) return irALogin("Inicia sesión para guardar tus favoritos.");
    if (estado.modoDemo) return mostrarToast("El servidor no está disponible.", "warning");

    const plan = buscarPlan(planId);
    if (!plan) return mostrarToast("No se pudo identificar el plan en el servidor.", "danger");

    try {
        const existente = estado.favoritos.find(f => f.plan && String(f.plan.id) === String(planId));
        if (existente) {
            await api.del(`${API_FAVORITOS}/${existente.id}`);
            mostrarToast("Plan eliminado de favoritos.");
        } else {
            await api.post(API_FAVORITOS, {
                usuario: { id: Number(sesion.id) },
                plan: { id: Number(plan.id) }
            });
            mostrarToast("¡Plan guardado en tus favoritos!", "success");
        }
        await cargarFavoritos();
        sincronizarCorazones();
        refrescarVista();
    } catch (error) {
        console.error("Error al actualizar favoritos:", error);
        mostrarToast(mensajeError(error, "No se pudo actualizar el favorito en el servidor."), "danger");
        await cargarFavoritos();
        sincronizarCorazones();
    }
}

function sincronizarCorazones() {
    document.querySelectorAll("[data-fav-plan]").forEach(btn => {
        const fav = esFavorito(btn.dataset.favPlan);
        btn.classList.toggle("is-favorite", fav);
        const icono = btn.querySelector("i");
        if (icono) icono.className = `bi ${fav ? "bi-heart-fill" : "bi-heart"}${btn.dataset.favTexto !== undefined ? " me-1" : ""}`;
        if (btn.dataset.favTexto !== undefined) {
            const span = btn.querySelector("span");
            if (span) span.textContent = fav ? "Guardado" : "Guardar";
        }
    });
}

// =========================================================
// ACCIONES: INSCRIPCIONES (POST / DELETE /api/inscripciones)
// =========================================================
async function alternarInscripcion(planId) {
    if (estaInscrito(planId)) return desuscribirsePlan(planId);
    return suscribirsePlan(planId);
}

async function suscribirsePlan(planId) {
    const sesion = usuarioLogueado();
    if (!sesion) return irALogin("Debes iniciar sesión para unirte a un plan.");
    if (estado.modoDemo) return mostrarToast("El servidor no está disponible.", "warning");

    const plan = buscarPlan(planId);
    if (!plan || !plan.id) return mostrarToast("No se encontró el plan en la base de datos.", "danger");
    if (esCreador(plan, sesion)) return mostrarToast("Eres quien organiza este plan.");
    if (estaInscrito(plan.id)) return mostrarToast("Ya estás inscrito/a en este plan.");
    if (esPasado(plan)) return mostrarToast("Este plan ya finalizó.", "warning");
    if (cuposInfo(plan).disponibles === 0) return mostrarToast("Este plan ya no tiene cupos disponibles.", "warning");

    try {
        await api.post(API_INSCRIPCIONES, {
            usuario: { id: Number(sesion.id) },
            plan: { id: Number(plan.id) }
        });
        mostrarToast("¡Inscripción confirmada! Te esperamos.", "success");
        await Promise.all([cargarInscripciones(), cargarInscripcionesTodas()]);
        refrescarVista();
    } catch (error) {
        console.error("Error al guardar la inscripción:", error);
        // El backend explica el motivo: plan lleno, ya inscrito, plan finalizado...
        mostrarToast(mensajeError(error, "No se pudo completar la inscripción en el servidor."), "warning");
        await Promise.all([cargarInscripciones(), cargarInscripcionesTodas()]);
        refrescarVista();
    }
}

async function desuscribirsePlan(planId) {
    const sesion = usuarioLogueado();
    if (!sesion) return;

    let insc = estado.inscripciones.find(i => i.plan && String(i.plan.id) === String(planId));
    if (!insc) {
        await cargarInscripciones();
        insc = estado.inscripciones.find(i => i.plan && String(i.plan.id) === String(planId));
    }
    if (!insc || !insc.id) return mostrarToast("No se encontró la inscripción para este plan.", "danger");

    const ok = await confirmar({
        titulo: "¿Salir de este plan?",
        mensaje: `Liberarás tu cupo en "${insc.plan.nombre || "este plan"}".`,
        textoBoton: "Sí, salir",
        icono: "bi-person-dash"
    });
    if (!ok) return;

    try {
        await api.del(`${API_INSCRIPCIONES}/${insc.id}`);
        estado.inscripciones = estado.inscripciones.filter(i => i.id !== insc.id);
        mostrarToast("Te has desuscrito correctamente.");
        await cargarInscripcionesTodas();
        refrescarVista();
    } catch (error) {
        console.error("Error al desuscribirse:", error);
        mostrarToast(mensajeError(error, "Error al cancelar la inscripción en el servidor."), "danger");
    }
}

// =========================================================
// ACCIONES: ELIMINAR PLAN (DELETE /api/planes/{id})
// El backend borra también sus inscripciones y favoritos.
// =========================================================
async function eliminarPlanEnServidor(planId) {
    await api.del(`${API_PLANES}/${planId}`);
}

async function eliminarPlan(planId, { redirigir = false } = {}) {
    const sesion = usuarioLogueado();
    if (!sesion) return irALogin("Inicia sesión para eliminar un plan.");

    const plan = buscarPlan(planId);
    if (plan && !esCreador(plan, sesion) && !esAdmin(sesion)) {
        return mostrarToast("Solo quien creó el plan puede eliminarlo.", "warning");
    }
    const nombre = plan ? plan.nombre : "este plan";

    const ok = await confirmar({
        titulo: "¿Eliminar este plan?",
        mensaje: `Se eliminará permanentemente "${nombre}" junto con sus inscripciones. Esta acción no se puede deshacer.`,
        textoBoton: "Eliminar plan",
        icono: "bi-trash3"
    });
    if (!ok) return;

    try {
        await eliminarPlanEnServidor(planId);
        estado.planes = estado.planes.filter(p => String(p.id) !== String(planId));
        if (redirigir) {
            flash(`Plan "${nombre}" eliminado.`);
            window.location.href = "mis-planes.html";
            return;
        }
        mostrarToast(`Plan "${nombre}" eliminado de la base de datos.`);
        await Promise.all([cargarFavoritos(), cargarInscripciones(), cargarInscripcionesTodas()]);
        refrescarVista();
    } catch (error) {
        console.error("Error al eliminar plan:", error);
        mostrarToast(mensajeError(error, "No se pudo eliminar el plan en el servidor."), "danger");
    }
}

// =========================================================
// ACCIONES: COMPARTIR Y REPORTAR
// =========================================================
function compartirPlan(planId) {
    const plan = buscarPlan(planId);
    if (!plan) return;
    const tipo = plan.tipo === "privado" ? "Plan privado" : "Plan público";
    const grupo = plan.grupoPrivado ? ` para ${plan.grupoPrivado}` : "";
    const texto = `${tipo}${grupo} en PLANEA: ${plan.nombre}. ${plan.descripcion || ""}`.trim();
    const base = window.location.href.replace(/[^/]*$/, "");
    const url = `${base}plan.html?id=${plan.id}`;

    if (navigator.share) {
        navigator.share({ title: `PLANEA - ${plan.nombre}`, text: texto, url }).catch(() => {});
    } else if (navigator.clipboard) {
        navigator.clipboard.writeText(`${texto} ${url}`)
            .then(() => mostrarToast("Enlace del plan copiado al portapapeles.", "success"))
            .catch(() => mostrarToast("No se pudo copiar el enlace.", "danger"));
    } else {
        mostrarToast("Tu navegador no soporta compartir automáticamente.");
    }
}

// Los reportes se guardan en localStorage (el backend aún no tiene endpoint de reportes)
function obtenerReportes() {
    try { return JSON.parse(localStorage.getItem("planeaReportes") || "[]"); } catch { return []; }
}

function guardarReportes(lista) {
    localStorage.setItem("planeaReportes", JSON.stringify(lista));
}

function abrirReporte(planId) {
    const sesion = usuarioLogueado();
    if (!sesion) return irALogin("Inicia sesión para reportar un plan.");
    const plan = buscarPlan(planId);
    if (!plan) return;

    let modalEl = document.getElementById("modalReporte");
    if (!modalEl) {
        const wrap = document.createElement("div");
        wrap.innerHTML = `
        <div class="modal fade" id="modalReporte" tabindex="-1" aria-hidden="true">
            <div class="modal-dialog modal-dialog-centered">
                <form class="modal-content needs-validation" id="formReporte" novalidate>
                    <div class="modal-header border-0 px-4 pt-4">
                        <div>
                            <span class="eyebrow">Moderación</span>
                            <h5 class="modal-title fw-bold">Reportar plan</h5>
                        </div>
                        <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Cerrar"></button>
                    </div>
                    <div class="modal-body px-4">
                        <p class="text-secondary small mb-3">Tu reporte será revisado por el equipo de administración de PLANEA.</p>
                        <input type="hidden" id="reportePlanId">
                        <label class="form-label" for="reporteMotivo">Motivo</label>
                        <select class="form-select mb-3" id="reporteMotivo" required>
                            <option value="">Selecciona un motivo</option>
                            <option>Contenido inapropiado</option>
                            <option>Información falsa o engañosa</option>
                            <option>Spam o publicidad</option>
                            <option>Lugar o actividad peligrosa</option>
                            <option>Otro</option>
                        </select>
                        <div class="invalid-feedback mb-2">Selecciona un motivo.</div>
                        <label class="form-label" for="reporteDetalle">Detalle <span class="text-secondary fw-normal">(opcional)</span></label>
                        <textarea class="form-control" id="reporteDetalle" rows="3" maxlength="300" placeholder="Cuéntanos qué ocurre..."></textarea>
                    </div>
                    <div class="modal-footer border-0 px-4 pb-4">
                        <button type="button" class="btn btn-light rounded-pill px-4" data-bs-dismiss="modal">Cancelar</button>
                        <button type="submit" class="btn btn-danger rounded-pill px-4"><i class="bi bi-flag me-1"></i>Enviar reporte</button>
                    </div>
                </form>
            </div>
        </div>`;
        document.body.appendChild(wrap.firstElementChild);
        modalEl = document.getElementById("modalReporte");

        document.getElementById("formReporte").addEventListener("submit", e => {
            e.preventDefault();
            const form = e.currentTarget;
            if (!form.checkValidity()) { form.classList.add("was-validated"); return; }
            const s = usuarioLogueado();
            const p = buscarPlan(document.getElementById("reportePlanId").value);
            const reportes = obtenerReportes();
            reportes.unshift({
                id: Date.now(),
                planId: p?.id,
                planNombre: p?.nombre,
                motivo: document.getElementById("reporteMotivo").value,
                detalle: document.getElementById("reporteDetalle").value.trim(),
                reportadoPor: { id: s.id, nombre: `${s.nombre} ${s.apellido || ""}`.trim(), correo: s.correo },
                fecha: new Date().toISOString(),
                estado: "PENDIENTE"
            });
            guardarReportes(reportes);
            bootstrap.Modal.getInstance(modalEl)?.hide();
            mostrarToast("Gracias. Tu reporte fue enviado a moderación.", "success");
        });
    }

    const form = document.getElementById("formReporte");
    form.reset();
    form.classList.remove("was-validated");
    document.getElementById("reportePlanId").value = plan.id;
    bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

// =========================================================
// PÁGINA: INICIO CON SESIÓN (panel personal en Index.html)
// =========================================================
async function initPanelUsuario(sesion) {
    const admin = esAdmin(sesion);
    document.getElementById("vistaInvitado")?.classList.add("d-none");
    document.getElementById("vistaUsuario")?.classList.remove("d-none");
    document.title = "Mi inicio | PLANEA";

    document.getElementById("panelNombre").textContent = sesion.nombre;
    const hoy = new Date().toLocaleDateString("es-PE", { weekday: "long", day: "numeric", month: "long" });
    document.getElementById("panelFecha").textContent = hoy.charAt(0).toUpperCase() + hoy.slice(1);

    const agenda = document.getElementById("agendaUsuario");
    const recomendados = document.getElementById("recomendadosUsuario");
    agenda.innerHTML = plantillaSkeleton(3);
    recomendados.innerHTML = plantillaSkeleton(3);

    await cargarTodo();

    refrescarVista = () => {
        const creados = estado.planes.filter(p => esCreador(p, sesion));
        const inscritos = estado.inscripciones.filter(i => i.plan).map(i => buscarPlan(i.plan.id) || i.plan);
        const numFav = estado.favoritos.filter(f => f.plan).length;

        // Accesos directos a lo que el usuario puede hacer
        const accion = (href, icono, titulo, texto, estilo = "", destacado = false) => `
            <div class="col-6 col-lg">
                <a href="${href}" class="accion-rapida ${destacado ? "destacada" : ""}">
                    <span class="stat-icon mb-3" style="${estilo}"><i class="bi ${icono}"></i></span>
                    <div class="fw-bold text-dark-purple">${titulo}</div>
                    <div class="small">${texto}</div>
                </a>
            </div>`;
        document.getElementById("accionesRapidas").innerHTML =
            (admin ? accion("admin.html", "bi-shield-lock", "Panel admin", "Modera planes, usuarios y reportes", "background:#E9E2FB;color:#5B3FB3;", true) : "") +
            accion("crear-plan.html", "bi-plus-circle", "Crear plan", "Público o privado", "", !admin) +
            accion("explorar.html", "bi-compass", "Explorar", `${planesVisibles().filter(p => p.tipo === "publico" && !esPasado(p)).length} planes disponibles`) +
            accion("mis-planes.html", "bi-calendar-check", "Mis planes", `${creados.length} organizo · ${inscritos.length} me uní`, "background:#ECE6F8;color:#5B3FB3;") +
            accion("favoritos.html", "bi-heart", "Favoritos", `${numFav} guardados`, "background:#EFE8FD;color:#8B6FD4;") +
            accion("perfil.html", "bi-person", "Mi perfil", "Tus datos y descripción", "background:#F1ECFD;color:#8B6FD4;");

        // Agenda: planes propios e inscritos que aún no pasan
        const vistos = new Set();
        const proximos = ordenarPorFecha([...creados, ...inscritos].filter(p => {
            if (vistos.has(String(p.id)) || esPasado(p)) return false;
            vistos.add(String(p.id));
            return true;
        })).slice(0, 3);
        renderGrid(agenda, proximos, {}, {
            icono: "bi-calendar-heart",
            titulo: "No tienes planes próximos",
            texto: "Únete a una actividad de la comunidad o crea la tuya para empezar a llenar tu agenda.",
            botonTexto: "Crear un plan",
            botonHref: "crear-plan.html",
            botonIcono: "bi-plus-circle"
        });

        // Recomendados: públicos, próximos, con cupo, que no organizo ni a los que ya me uní
        const sugeridos = ordenarPorFecha(planesVisibles().filter(p =>
            p.tipo === "publico" && !esPasado(p) && !esCreador(p, sesion) && !estaInscrito(p.id) && cuposInfo(p).disponibles !== 0
        )).slice(0, 3);
        renderGrid(recomendados, sugeridos, {}, {
            icono: "bi-stars",
            titulo: "Por ahora no hay planes nuevos para ti",
            texto: "Vuelve pronto o anímate a organizar algo tú.",
            botonTexto: "Explorar planes",
            botonHref: "explorar.html"
        });
        document.getElementById("avisoDemoUsuario").innerHTML = avisoModoDemo();
    };
    refrescarVista();
}

// =========================================================
// PÁGINA: INICIO SIN SESIÓN (Index.html)
// =========================================================
async function initInicio() {
    const sesion = usuarioLogueado();

    // Con sesión iniciada: en lugar de la bienvenida, se muestra el panel personal
    if (sesion) return initPanelUsuario(sesion);

    const acciones = document.getElementById("heroAcciones");
    if (acciones) {
        acciones.innerHTML = sesion ? `
            <a href="crear-plan.html" class="btn btn-primary btn-lg rounded-pill px-4"><i class="bi bi-plus-circle me-2"></i>Crear un plan</a>
            <a href="explorar.html" class="btn btn-white btn-lg rounded-pill px-4"><i class="bi bi-compass me-2"></i>Explorar planes</a>` : `
            <a href="registro.html" class="btn btn-primary btn-lg rounded-pill px-4"><i class="bi bi-person-plus me-2"></i>Únete gratis</a>
            <a href="explorar.html" class="btn btn-white btn-lg rounded-pill px-4"><i class="bi bi-compass me-2"></i>Explorar planes</a>`;
    }
    const saludo = document.getElementById("heroSaludo");
    if (saludo && sesion) saludo.innerHTML = `<i class="bi bi-hand-thumbs-up me-1"></i>Hola de nuevo, ${escaparHTML(sesion.nombre)}`;

    const cont = document.getElementById("planesDestacados");
    if (cont) cont.innerHTML = plantillaSkeleton(3);

    await cargarTodo();

    // Categorías
    const contCat = document.getElementById("categoriasInicio");
    if (contCat) {
        contCat.innerHTML = estado.categorias.slice(0, 6).map(cat => {
            const total = estado.planes.filter(p => p.tipo === "publico" && String(idCategoria(p)) === String(cat.id)).length;
            return `
            <div class="col-6 col-md-4 col-lg-2">
                <a href="explorar.html?cat=${encodeURIComponent(cat.id)}" class="categoria-tile">
                    <img src="${imagenCategoria(cat.nombre, cat)}" alt="${escaparHTML(cat.nombre)}" loading="lazy">
                    <div class="categoria-info">
                        ${iconoCategoria(cat)}
                        <div class="fw-bold">${escaparHTML(cat.nombre)}</div>
                        <div class="small opacity-75">${total} ${total === 1 ? "plan" : "planes"}</div>
                    </div>
                </a>
            </div>`;
        }).join("");
    }

    // Métrica rápida del hero
    const totalPublicos = estado.planes.filter(p => p.tipo === "publico" && !esPasado(p)).length;
    const metrica = document.getElementById("heroMetrica");
    if (metrica) metrica.textContent = totalPublicos;

    refrescarVista = () => {
        const publicos = planesVisibles().filter(p => p.tipo === "publico");
        const proximos = ordenarPorFecha(publicos.filter(p => !esPasado(p)));
        const lista = (proximos.length ? proximos : publicos).slice(0, 3);
        if (cont) {
            cont.innerHTML = "";
            renderGrid(cont, lista, {}, {
                icono: "bi-calendar-plus",
                titulo: "Aún no hay planes publicados",
                texto: "Sé la primera persona en compartir una experiencia con la comunidad.",
                botonTexto: "Crear un plan",
                botonHref: "crear-plan.html",
                botonIcono: "bi-plus-circle"
            });
        }
        const aviso = document.getElementById("avisoDemo");
        if (aviso) aviso.innerHTML = avisoModoDemo();
    };
    refrescarVista();
}

// =========================================================
// PÁGINA: EXPLORAR (explorar.html)
// =========================================================
async function initExplorar() {
    const cont = document.getElementById("listaPlanes");
    const busqueda = document.getElementById("busqueda");
    const filtroPrecio = document.getElementById("filtroPrecio");
    const orden = document.getElementById("ordenPlanes");
    const soloProximos = document.getElementById("soloProximos");
    const contCat = document.getElementById("filtrosCategoria");
    const contador = document.getElementById("contadorResultados");

    const params = new URLSearchParams(window.location.search);
    let categoriaActiva = params.get("cat") || "";
    if (busqueda) busqueda.value = params.get("q") || "";

    if (cont) cont.innerHTML = plantillaSkeleton(6);
    await cargarTodo();

    const pintarChips = () => {
        if (!contCat) return;
        const chip = (id, contenido) => `
            <button type="button" class="chip-filtro ${String(categoriaActiva) === String(id) ? "active" : ""}" data-cat="${escaparHTML(String(id))}">${contenido}</button>`;
        contCat.innerHTML = chip("", `<i class="bi bi-grid me-1"></i>Todas`) +
            estado.categorias.map(c => chip(c.id, `${iconoCategoria(c)} <span class="ms-1">${escaparHTML(c.nombre)}</span>`)).join("");
        contCat.querySelectorAll("[data-cat]").forEach(btn => btn.addEventListener("click", () => {
            categoriaActiva = btn.dataset.cat;
            actualizarURL();
            pintarChips();
            refrescarVista();
        }));
    };

    const actualizarURL = () => {
        const p = new URLSearchParams();
        if (categoriaActiva) p.set("cat", categoriaActiva);
        if (busqueda?.value.trim()) p.set("q", busqueda.value.trim());
        history.replaceState(null, "", `${window.location.pathname}${p.toString() ? "?" + p : ""}`);
    };

    refrescarVista = () => {
        const texto = (busqueda?.value || "").trim().toLowerCase();
        let lista = planesVisibles().filter(plan => {
            if (categoriaActiva && String(idCategoria(plan)) !== String(categoriaActiva)) return false;
            if (filtroPrecio?.value === "gratis" && !esGratis(plan)) return false;
            if (filtroPrecio?.value === "pago" && esGratis(plan)) return false;
            if (soloProximos?.checked && esPasado(plan)) return false;
            if (texto) {
                const campos = `${plan.nombre} ${plan.descripcion} ${plan.lugar} ${nombreCategoria(plan)}`.toLowerCase();
                if (!campos.includes(texto)) return false;
            }
            return true;
        });

        switch (orden?.value) {
            case "precioAsc": lista.sort((a, b) => (a.presupuesto || 0) - (b.presupuesto || 0)); break;
            case "precioDesc": lista.sort((a, b) => (b.presupuesto || 0) - (a.presupuesto || 0)); break;
            case "recientes": lista.sort((a, b) => (b.id || 0) - (a.id || 0)); break;
            default: lista = ordenarPorFecha(lista);
        }

        if (contador) contador.textContent = `${lista.length} ${lista.length === 1 ? "plan encontrado" : "planes encontrados"}`;
        const aviso = document.getElementById("avisoDemo");
        if (aviso) aviso.innerHTML = avisoModoDemo();

        const cat = estado.categorias.find(c => String(c.id) === String(categoriaActiva));
        renderGrid(cont, lista, {}, {
            icono: "bi-search",
            titulo: cat ? `No hay planes en "${escaparHTML(cat.nombre)}"` : "No encontramos planes",
            texto: "Prueba con otros filtros o sé la primera persona en publicar un plan aquí.",
            botonTexto: "Crear un plan",
            botonHref: "crear-plan.html",
            botonIcono: "bi-plus-circle"
        });
    };

    let temporizador;
    busqueda?.addEventListener("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(() => { actualizarURL(); refrescarVista(); }, 200);
    });
    [filtroPrecio, orden, soloProximos].forEach(el => el?.addEventListener("change", refrescarVista));
    document.getElementById("limpiarFiltros")?.addEventListener("click", () => {
        categoriaActiva = "";
        if (busqueda) busqueda.value = "";
        if (filtroPrecio) filtroPrecio.value = "todos";
        if (orden) orden.value = "proximos";
        if (soloProximos) soloProximos.checked = true;
        actualizarURL();
        pintarChips();
        refrescarVista();
    });

    pintarChips();
    refrescarVista();
}

// =========================================================
// PÁGINA: DETALLE DE PLAN (plan.html?id=)
// =========================================================
async function initPlanDetalle() {
    const cont = document.getElementById("detallePlan");
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) { window.location.href = "explorar.html"; return; }

    await cargarTodo();
    let plan = buscarPlan(id);
    if (!plan && !estado.modoDemo) {
        try { plan = await api.get(`${API_PLANES}/${id}`); if (plan) estado.planes.push(plan); } catch { plan = null; }
    }

    if (!plan) {
        cont.innerHTML = `<div class="container py-5"><div class="row">${plantillaVacio({
            icono: "bi-question-circle",
            titulo: "No encontramos este plan",
            texto: "Puede que haya sido eliminado o que el enlace no sea correcto.",
            botonTexto: "Explorar planes",
            botonHref: "explorar.html"
        })}</div></div>`;
        return;
    }

    document.title = `${plan.nombre} | PLANEA`;

    refrescarVista = () => {
        plan = buscarPlan(id) || plan;
        const sesion = usuarioLogueado();
        const creador = esCreador(plan, sesion);
        const admin = esAdmin(sesion);
        const inscrito = estaInscrito(plan.id);
        const fav = esFavorito(plan.id);
        const pasado = esPasado(plan);
        const cupos = cuposInfo(plan);
        const lleno = cupos.disponibles === 0;
        const categoria = nombreCategoria(plan);
        const organizador = plan.creador
            ? `${plan.creador.nombre || ""} ${plan.creador.apellido || ""}`.trim() || "Miembro de PLANEA"
            : "Comunidad PLANEA";
        const porcentaje = cupos.ocupados !== null && cupos.total ? Math.min(100, Math.round(cupos.ocupados / cupos.total * 100)) : 0;

        let botonPrincipal;
        if (creador) {
            botonPrincipal = `<a href="crear-plan.html?editar=${plan.id}" class="btn btn-primary btn-lg rounded-pill w-100"><i class="bi bi-pencil-square me-2"></i>Editar mi plan</a>`;
        } else if (inscrito) {
            botonPrincipal = `<button type="button" class="btn btn-outline-danger btn-lg rounded-pill w-100" onclick="alternarInscripcion(${plan.id})"><i class="bi bi-person-dash me-2"></i>Cancelar inscripción</button>`;
        } else if (pasado) {
            botonPrincipal = `<button type="button" class="btn btn-light btn-lg rounded-pill w-100" disabled><i class="bi bi-clock-history me-2"></i>Plan finalizado</button>`;
        } else if (lleno) {
            botonPrincipal = `<button type="button" class="btn btn-light btn-lg rounded-pill w-100" disabled><i class="bi bi-people me-2"></i>Sin cupos disponibles</button>`;
        } else {
            botonPrincipal = `<button type="button" class="btn btn-primary btn-lg rounded-pill w-100" onclick="alternarInscripcion(${plan.id})"><i class="bi bi-person-plus me-2"></i>Unirme al plan</button>`;
        }

        const similares = ordenarPorFecha(planesVisibles().filter(p =>
            p.tipo === "publico" && String(p.id) !== String(plan.id) && String(idCategoria(p)) === String(idCategoria(plan)) && !esPasado(p)
        )).slice(0, 3);

        cont.innerHTML = `
        <section class="plan-hero">
            <img src="${imagenPlan(plan)}" alt="${escaparHTML(categoria)}">
            <div class="plan-hero-contenido">
                <div class="container">
                    <nav aria-label="breadcrumb" class="mb-3">
                        <ol class="breadcrumb breadcrumb-claro mb-0 small">
                            <li class="breadcrumb-item"><a class="link-light text-decoration-none" href="Index.html">Inicio</a></li>
                            <li class="breadcrumb-item"><a class="link-light text-decoration-none" href="explorar.html">Explorar</a></li>
                            <li class="breadcrumb-item"><a class="link-light text-decoration-none" href="explorar.html?cat=${encodeURIComponent(idCategoria(plan) ?? "")}">${escaparHTML(categoria)}</a></li>
                        </ol>
                    </nav>
                    <div class="d-flex flex-wrap gap-2 mb-3">
                        <span class="badge rounded-pill text-bg-light px-3 py-2"><i class="bi ${plan.tipo === "privado" ? "bi-lock-fill" : "bi-globe2 text-primary"} me-1"></i>${plan.tipo === "privado" ? "Privado" : "Público"}</span>
                        ${plan.grupoPrivado ? `<span class="badge rounded-pill private-group-badge px-3 py-2"><i class="bi bi-people-fill me-1"></i>${escaparHTML(plan.grupoPrivado)}</span>` : ""}
                        ${pasado ? `<span class="badge rounded-pill text-bg-secondary px-3 py-2">Finalizado</span>` : ""}
                        ${inscrito ? `<span class="badge rounded-pill text-bg-success px-3 py-2"><i class="bi bi-check-circle-fill me-1"></i>Estás inscrito/a</span>` : ""}
                    </div>
                    <h1 class="display-6 fw-bold mb-0">${escaparHTML(plan.nombre)}</h1>
                </div>
            </div>
        </section>

        <section class="container py-5">
            ${avisoModoDemo()}
            <div class="row g-4">
                <div class="col-lg-8">
                    <div class="card-planea p-4 p-md-5 mb-4">
                        <span class="eyebrow">Sobre el plan</span>
                        <p class="fs-5 mt-2 mb-4" style="white-space:pre-line;">${escaparHTML(plan.descripcion || "Sin descripción.")}</p>
                        <div class="row g-3">
                            ${datoDetalle("bi-calendar-event", "Fecha", formatearFechaLarga(plan.fecha, true))}
                            ${datoDetalle("bi-clock", "Hora", formatearHora(plan.hora))}
                            ${datoDetalle("bi-geo-alt", "Lugar", escaparHTML(plan.lugar || "Por confirmar"))}
                            ${datoDetalle("bi-tag", "Categoría", escaparHTML(categoria))}
                        </div>
                    </div>

                    <div class="card-planea p-4 d-flex align-items-center gap-3">
                        <span class="avatar" style="width:52px;height:52px;font-size:1.1rem;">${escaparHTML(iniciales(plan.creador?.nombre || "P", plan.creador?.apellido || ""))}</span>
                        <div class="flex-grow-1">
                            <div class="small text-secondary">Organiza</div>
                            <div class="fw-bold text-dark-purple">${escaparHTML(organizador)} ${creador ? '<span class="badge rounded-pill text-bg-light border text-primary ms-1">Tú</span>' : ""}</div>
                        </div>
                        ${plan.tipo === "privado" ? `<div class="small text-secondary text-end d-none d-sm-block"><i class="bi bi-link-45deg me-1"></i>Plan privado:<br>solo accesible por enlace</div>` : ""}
                    </div>
                </div>

                <div class="col-lg-4">
                    <div class="card-planea p-4 panel-sticky">
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <span class="text-secondary">Presupuesto</span>
                            <span class="fs-4 fw-bold ${esGratis(plan) ? "text-success" : "text-primary"}">${precioTexto(plan)}</span>
                        </div>
                        <div class="mb-4">
                            <div class="d-flex justify-content-between small mb-2">
                                <span class="text-secondary"><i class="bi bi-people me-1"></i>Cupos</span>
                                <span class="fw-semibold text-dark-purple">${cupos.ocupados !== null ? `${cupos.ocupados} / ${cupos.total} ocupados` : `${cupos.total} en total`}</span>
                            </div>
                            ${cupos.ocupados !== null ? `
                            <div class="progress" style="height:8px;" role="progressbar" aria-valuenow="${porcentaje}" aria-valuemin="0" aria-valuemax="100">
                                <div class="progress-bar" style="width:${porcentaje}%"></div>
                            </div>
                            ${pasado ? "" : `<div class="small mt-2 ${lleno ? "text-danger" : "text-success"}">${lleno ? "Plan completo" : `Quedan ${cupos.disponibles} ${cupos.disponibles === 1 ? "cupo" : "cupos"}`}</div>`}` : ""}
                        </div>
                        <div class="d-grid gap-2">
                            ${botonPrincipal}
                            <div class="d-flex gap-2">
                                <button type="button" class="btn btn-white rounded-pill flex-fill ${fav ? "is-favorite" : ""}" data-fav-plan="${plan.id}" data-fav-texto onclick="alternarFavorito(${plan.id})">
                                    <i class="bi ${fav ? "bi-heart-fill" : "bi-heart"} me-1"></i><span>${fav ? "Guardado" : "Guardar"}</span>
                                </button>
                                <button type="button" class="btn btn-white rounded-pill flex-fill" onclick="compartirPlan(${plan.id})"><i class="bi bi-share me-1"></i>Compartir</button>
                            </div>
                        </div>
                        ${(creador || admin) ? `
                        <hr class="my-4">
                        <button type="button" class="btn btn-outline-danger rounded-pill w-100" onclick="eliminarPlan(${plan.id}, { redirigir: true })">
                            <i class="bi bi-trash3 me-1"></i>${creador ? "Eliminar plan" : "Eliminar (moderación)"}
                        </button>` : (sesion ? `
                        <div class="text-center mt-3">
                            <button type="button" class="btn btn-link btn-sm text-secondary text-decoration-none" onclick="abrirReporte(${plan.id})"><i class="bi bi-flag me-1"></i>Reportar este plan</button>
                        </div>` : "")}
                    </div>
                </div>
            </div>

            ${similares.length ? `
            <div class="mt-5">
                <div class="d-flex justify-content-between align-items-end mb-4">
                    <div><span class="eyebrow">Te puede interesar</span><h2 class="h3 fw-bold mt-1 mb-0">Más planes de ${escaparHTML(categoria)}</h2></div>
                    <a href="explorar.html?cat=${encodeURIComponent(idCategoria(plan) ?? "")}" class="fw-semibold text-decoration-none d-none d-md-inline">Ver todos <i class="bi bi-arrow-right"></i></a>
                </div>
                <div class="row row-cols-1 row-cols-md-2 row-cols-lg-3 g-4">
                    ${similares.map(p => `<div class="col">${plantillaCard(p)}</div>`).join("")}
                </div>
            </div>` : ""}
        </section>`;
        sincronizarCorazones();
    };
    refrescarVista();
}

function datoDetalle(icono, etiqueta, valor) {
    return `
    <div class="col-sm-6">
        <div class="detalle-item">
            <span class="icono"><i class="bi ${icono}"></i></span>
            <div><div class="small text-secondary">${etiqueta}</div><div class="fw-semibold text-dark-purple">${valor}</div></div>
        </div>
    </div>`;
}

// =========================================================
// PÁGINA: CREAR / EDITAR PLAN (crear-plan.html[?editar=id])
// POST /api/planes  |  PUT /api/planes/{id}
// =========================================================
async function initCrearPlan() {
    const sesion = requerirSesion();
    if (!sesion) return;

    const form = document.getElementById("formPlan");
    const idEditar = new URLSearchParams(window.location.search).get("editar");
    const $ = id => document.getElementById(id);

    const fecha = $("fechaPlan");
    const hoy = fechaLocalISO();
    if (fecha) fecha.min = hoy;

    // Categorías en el select
    await cargarCategorias();
    $("categoriaPlan").innerHTML = `<option value="">Selecciona una categoría</option>` +
        estado.categorias.map(c => `<option value="${escaparHTML(String(c.id))}">${escaparHTML(c.nombre)}</option>`).join("");

    // Modo edición: solo quien creó el plan puede editarlo
    let planOriginal = null;
    if (idEditar) {
        try {
            planOriginal = await api.get(`${API_PLANES}/${idEditar}`);
        } catch {
            planOriginal = null;
        }
        if (!planOriginal) {
            flash("No se encontró el plan a editar.");
            window.location.href = "mis-planes.html";
            return;
        }
        if (!esCreador(planOriginal, sesion)) {
            flash("Solo quien creó el plan puede editarlo.");
            window.location.href = `plan.html?id=${idEditar}`;
            return;
        }
        $("tituloFormulario").textContent = "Editar plan";
        $("eyebrowFormulario").textContent = "Actualiza tu experiencia";
        $("subtituloFormulario").textContent = "Haz los cambios que necesites. Quienes ya se inscribieron verán la información actualizada.";
        $("textoBotonGuardar").textContent = "Guardar cambios";
        $("btnCancelar").href = `plan.html?id=${idEditar}`;

        $("nombrePlan").value = planOriginal.nombre || "";
        $("lugarPlan").value = planOriginal.lugar || "";
        $("descripcionPlan").value = planOriginal.descripcion || "";
        $("cuposPlan").value = planOriginal.cupos || 10;
        $("presupuestoPlan").value = planOriginal.presupuesto ?? 0;
        $("fechaPlan").value = planOriginal.fecha || "";
        $("horaPlan").value = planOriginal.hora || "";
        const catId = idCategoria(planOriginal);
        if (catId) $("categoriaPlan").value = String(catId);
        if (planOriginal.tipo === "privado") {
            $("planPrivado").checked = true;
            const radio = document.querySelector(`input[name="grupoPrivado"][value="${CSS.escape(planOriginal.grupoPrivado || "")}"]`);
            if (radio) radio.checked = true;
        }
        // Un plan existente puede conservar su fecha aunque ya haya pasado
        if (planOriginal.fecha && planOriginal.fecha < hoy) fecha.min = planOriginal.fecha;
    }

    const personas = $("personasPrivado");
    const grupoFeedback = $("grupoPrivadoFeedback");
    const sincronizarTipo = () => {
        const privado = $("planPrivado").checked;
        personas.classList.toggle("d-none", !privado);
        if (!privado) grupoFeedback.classList.add("d-none");
    };
    document.querySelectorAll('input[name="tipoPlan"]').forEach(r => r.addEventListener("change", () => { sincronizarTipo(); actualizarPreview(); }));
    document.querySelectorAll('input[name="grupoPrivado"]').forEach(r => r.addEventListener("change", () => { grupoFeedback.classList.add("d-none"); actualizarPreview(); }));
    sincronizarTipo();

    fecha.addEventListener("change", () => {
        fecha.setCustomValidity(fecha.value && fecha.value < fecha.min ? "No se permiten fechas anteriores a hoy." : "");
    });

    // Contador de caracteres de la descripción
    const desc = $("descripcionPlan");
    const contadorDesc = $("contadorDescripcion");
    const actualizarContador = () => { if (contadorDesc) contadorDesc.textContent = `${desc.value.length}/300`; };
    desc.addEventListener("input", actualizarContador);
    actualizarContador();

    // Vista previa en vivo
    const leerFormulario = () => {
        const tipo = document.querySelector('input[name="tipoPlan"]:checked')?.value || "publico";
        const grupoPrivado = document.querySelector('input[name="grupoPrivado"]:checked')?.value || "";
        const catId = $("categoriaPlan").value;
        const cat = estado.categorias.find(c => String(c.id) === String(catId));
        return {
            nombre: $("nombrePlan").value.trim(),
            descripcion: desc.value.trim(),
            categoria: catId ? { id: Number(catId), nombre: cat?.nombre } : null,
            lugar: $("lugarPlan").value.trim(),
            presupuesto: parseFloat($("presupuestoPlan").value) || 0.0,
            fecha: fecha.value,
            hora: $("horaPlan").value,
            cupos: Number($("cuposPlan").value),
            tipo,
            grupoPrivado: tipo === "privado" ? grupoPrivado : ""
        };
    };
    const actualizarPreview = () => {
        const prev = $("vistaPrevia");
        if (prev) prev.innerHTML = plantillaCard({ id: 0, ...leerFormulario() }, { preview: true });
    };
    form.addEventListener("input", actualizarPreview);
    actualizarPreview();

    form.addEventListener("submit", async e => {
        e.preventDefault();
        e.stopPropagation();

        if (fecha.value && fecha.value < fecha.min) fecha.setCustomValidity("No se permiten fechas anteriores.");
        else fecha.setCustomValidity("");

        if (!form.checkValidity()) {
            form.classList.add("was-validated");
            form.querySelector(":invalid")?.focus();
            return;
        }

        const datos = leerFormulario();
        if (datos.tipo === "privado" && !datos.grupoPrivado) {
            grupoFeedback.classList.remove("d-none");
            mostrarToast("Escoge si tu plan privado es para pareja, familia o amigos.", "warning");
            return;
        }
        grupoFeedback.classList.add("d-none");

        const cuerpo = {
            ...datos,
            categoria: datos.categoria ? { id: datos.categoria.id } : null,
            creador: { id: Number(sesion.id) }
        };

        const boton = $("btnGuardar");
        boton.disabled = true;
        try {
            let guardado;
            if (planOriginal) {
                guardado = await api.put(`${API_PLANES}/${planOriginal.id}`, { id: Number(planOriginal.id), ...cuerpo });
                flash(`¡Plan "${guardado.nombre}" actualizado correctamente!`, "success");
            } else {
                guardado = await api.post(API_PLANES, cuerpo);
                flash(cuerpo.tipo === "publico"
                    ? "¡Tu plan público fue creado y guardado!"
                    : "¡Tu plan privado fue creado! Comparte el enlace con tu grupo.", "success");
            }
            window.location.href = `plan.html?id=${guardado.id}`;
        } catch (error) {
            console.error("Error al guardar plan:", error);
            // El backend también valida las reglas y explica qué falló
            mostrarToast(mensajeError(error, "Error al guardar el plan en el servidor."), "danger");
            boton.disabled = false;
        }
    });
}

// =========================================================
// PÁGINA: FAVORITOS (favoritos.html)
// =========================================================
async function initFavoritos() {
    if (!requerirSesion()) return;
    const cont = document.getElementById("planesFavoritos");
    cont.innerHTML = plantillaSkeleton(3);
    await cargarTodo();

    refrescarVista = () => {
        // Se usa la versión del plan en memoria (más reciente) si existe
        const lista = estado.favoritos.filter(f => f.plan).map(f => buscarPlan(f.plan.id) || f.plan);
        const contador = document.getElementById("numFavoritos");
        if (contador) contador.textContent = lista.length;
        renderGrid(cont, lista, {}, {
            icono: "bi-heart",
            titulo: "Aún no tienes favoritos guardados",
            texto: "Guarda aquí las experiencias que más te gusten haciendo clic en el corazón de cualquier plan.",
            botonTexto: "Explorar planes",
            botonHref: "explorar.html"
        });
    };
    refrescarVista();
}

// =========================================================
// PÁGINA: MIS PLANES (mis-planes.html) — creados e inscritos
// =========================================================
async function initMisPlanes() {
    const sesion = requerirSesion();
    if (!sesion) return;

    const contCreados = document.getElementById("planesCreados");
    const contInscritos = document.getElementById("planesSuscritos");
    contCreados.innerHTML = plantillaSkeleton(3);
    await cargarTodo();

    if (window.location.hash === "#inscritos") {
        const tab = document.getElementById("tab-inscritos");
        if (tab) bootstrap.Tab.getOrCreateInstance(tab).show();
    }

    let filtroCreados = "todos";
    document.querySelectorAll("[data-filtro-creados]").forEach(btn => btn.addEventListener("click", () => {
        filtroCreados = btn.dataset.filtroCreados;
        document.querySelectorAll("[data-filtro-creados]").forEach(b => b.classList.toggle("active", b === btn));
        refrescarVista();
    }));

    refrescarVista = () => {
        const creados = ordenarPorFecha(estado.planes.filter(p => esCreador(p, sesion)));
        const inscritos = ordenarPorFecha(estado.inscripciones.filter(i => i.plan).map(i => buscarPlan(i.plan.id) || i.plan));
        const filtrados = creados.filter(p => filtroCreados === "todos" || p.tipo === filtroCreados);

        document.getElementById("numCreados").textContent = creados.length;
        document.getElementById("numSuscripciones").textContent = inscritos.length;

        renderGrid(contCreados, filtrados, { modo: "creado" }, {
            icono: "bi-calendar-plus",
            titulo: filtroCreados === "privado" ? "No tienes planes privados" : filtroCreados === "publico" ? "No tienes planes públicos" : "Aún no has creado planes",
            texto: "Organiza una salida con tus amigos, tu familia o con toda la comunidad.",
            botonTexto: "Crear un plan",
            botonHref: "crear-plan.html",
            botonIcono: "bi-plus-circle"
        });
        renderGrid(contInscritos, inscritos, {}, {
            icono: "bi-calendar-check",
            titulo: "Aún no te has unido a ningún plan",
            texto: "Encuentra una experiencia que te guste y dale a “Unirme” para confirmar tu asistencia.",
            botonTexto: "Explorar planes",
            botonHref: "explorar.html"
        });
    };
    refrescarVista();
}

// =========================================================
// PÁGINA: PERFIL (perfil.html) — GET / PUT /api/usuarios/{id}
// =========================================================
async function initPerfil() {
    const sesion = requerirSesion();
    if (!sesion) return;
    const $ = id => document.getElementById(id);

    $("perfilAvatar").textContent = iniciales(sesion.nombre, sesion.apellido);
    $("perfilNombre").textContent = `${sesion.nombre} ${sesion.apellido || ""}`.trim();
    $("perfilCorreo").textContent = sesion.correo;
    $("perfilRol").innerHTML = esAdmin(sesion)
        ? `<span class="badge rounded-pill admin-badge px-3 py-2"><i class="bi bi-shield-check me-1"></i>Administrador</span>`
        : `<span class="badge rounded-pill text-bg-light border text-primary px-3 py-2"><i class="bi bi-person me-1"></i>Participante / Creador</span>`;
    if (esAdmin(sesion)) $("accesoAdmin")?.classList.remove("d-none");

    const pintarDescripcion = texto => {
        $("perfilDescripcion").innerHTML = texto
            ? `<p class="mb-0" style="white-space:pre-line;">${escaparHTML(texto)}</p>`
            : `<p class="text-secondary fst-italic mb-0"><i class="bi bi-info-circle me-1 text-primary"></i>Aún no has agregado una descripción. Cuéntale a la comunidad qué planes te gustan.</p>`;
    };

    // 1. Cargar datos del usuario desde la base de datos
    try {
        const usuario = await api.get(`${API_USUARIOS}/${sesion.id}`);
        const desc = usuario.descripcion?.trim() || "";
        pintarDescripcion(desc);
        $("nuevaDescripcion").value = desc;
        $("perfilNacimiento").textContent = usuario.fechaNacimiento ? formatearFechaLarga(usuario.fechaNacimiento, true) : "—";
        $("perfilNombre").textContent = `${usuario.nombre} ${usuario.apellido || ""}`.trim();
    } catch (e) {
        console.error("Error al cargar datos del usuario:", e);
        pintarDescripcion("");
        $("perfilNacimiento").textContent = "—";
    }

    // 2. Estadísticas
    await cargarTodo();
    $("statCreados").textContent = estado.planes.filter(p => esCreador(p, sesion)).length;
    $("statInscritos").textContent = estado.inscripciones.filter(i => i.plan).length;
    $("statFavoritos").textContent = estado.favoritos.filter(f => f.plan).length;

    // 3. Guardar descripción (GET usuario -> PUT usuario; sin "password" el backend conserva la actual)
    const textarea = $("nuevaDescripcion");
    const contador = $("contadorPerfil");
    const actualizar = () => { contador.textContent = `${textarea.value.length}/250`; };
    textarea.addEventListener("input", actualizar);
    actualizar();

    $("guardarDescripcion").addEventListener("click", async () => {
        const texto = textarea.value.trim();
        try {
            const usuario = await api.get(`${API_USUARIOS}/${sesion.id}`);
            usuario.descripcion = texto;
            await api.put(`${API_USUARIOS}/${sesion.id}`, usuario);
            pintarDescripcion(texto);
            bootstrap.Modal.getInstance($("modalEditarDescripcion"))?.hide();
            mostrarToast("Descripción actualizada correctamente.", "success");
        } catch (e) {
            console.error("Error al actualizar descripción:", e);
            mostrarToast(mensajeError(e, "Error al guardar la descripción en el servidor."), "danger");
        }
    });
}

// =========================================================
// PÁGINA: LOGIN (POST /api/auth/login -> JWT)
// =========================================================
function initLogin() {
    if (usuarioLogueado()) { window.location.href = "Index.html"; return; }
    inicializarTogglePassword();

    const form = document.getElementById("loginForm");
    form.addEventListener("submit", async e => {
        e.preventDefault();
        e.stopPropagation();

        if (!form.checkValidity()) {
            form.classList.add("was-validated");
            return;
        }

        const correo = document.getElementById("correo").value.trim().toLowerCase();
        const password = document.getElementById("contrasena").value;
        const boton = form.querySelector('button[type="submit"]');
        boton.disabled = true;

        try {
            // Spring Security valida la contraseña y devuelve { token, tipo, roles, usuario }
            const respuesta = await api.post(`${API_BASE}/auth/login`, { correo, password });
            const usuario = respuesta.usuario;

            guardarSesion(usuario, respuesta.token);
            const admin = esAdmin(usuarioLogueado());
            mostrarAlerta("loginAlert", `¡Bienvenido/a ${usuario.nombre}!`, "success");

            const volverA = sessionStorage.getItem("planeaVolverA");
            sessionStorage.removeItem("planeaVolverA");
            setTimeout(() => window.location.href = volverA || (admin ? "admin.html" : "Index.html"), 600);
        } catch (error) {
            console.error("Error al iniciar sesión:", error);
            const msg = error.status === 401 ? "Correo o contraseña incorrectos." : mensajeError(error, "No se pudo iniciar sesión.");
            mostrarAlerta("loginAlert", msg, "danger");
            boton.disabled = false;
        }
    });
}

// =========================================================
// PÁGINA: REGISTRO (POST /api/usuarios)
// =========================================================
function initRegistro() {
    if (usuarioLogueado()) { window.location.href = "Index.html"; return; }
    inicializarTogglePassword();

    const form = document.getElementById("registroForm");
    const fechaNacimiento = document.getElementById("fechaNacimiento");
    fechaNacimiento.max = fechaLocalISO();

    const descripcion = document.getElementById("descripcionRegistro");
    const contador = document.getElementById("contadorRegistro");
    descripcion?.addEventListener("input", () => { if (contador) contador.textContent = `${descripcion.value.length}/250`; });

    form.addEventListener("submit", async e => {
        e.preventDefault();
        e.stopPropagation();

        const nombre = document.getElementById("nombre");
        const apellido = document.getElementById("apellido");
        const correo = document.getElementById("correoRegistro");
        const password = document.getElementById("contrasenaRegistro");
        const confirmarPass = document.getElementById("confirmarContrasena");

        const soloLetras = /^[A-Za-zÁÉÍÓÚáéíóúÑñÜü]+(?:[ '-][A-Za-zÁÉÍÓÚáéíóúÑñÜü]+)*$/;
        const hoy = fechaLocalISO();

        nombre.setCustomValidity(soloLetras.test(nombre.value.trim()) ? "" : "El nombre solo puede contener letras.");
        apellido.setCustomValidity(soloLetras.test(apellido.value.trim()) ? "" : "Los apellidos solo pueden contener letras y espacios.");
        fechaNacimiento.setCustomValidity(fechaNacimiento.value && fechaNacimiento.value <= hoy ? "" : "La fecha de nacimiento no puede ser futura.");
        confirmarPass.setCustomValidity(password.value === confirmarPass.value ? "" : "Las contraseñas no coinciden");

        if (!form.checkValidity()) {
            form.classList.add("was-validated");
            return;
        }

        const nuevoUsuario = {
            nombre: nombre.value.trim(),
            apellido: apellido.value.trim(),
            correo: correo.value.trim().toLowerCase(),
            password: password.value,
            fechaNacimiento: fechaNacimiento.value,
            descripcion: descripcion?.value.trim() || ""
        };

        const boton = form.querySelector('button[type="submit"]');
        boton.disabled = true;
        try {
            await api.post(API_USUARIOS, nuevoUsuario);
            mostrarAlerta("registroAlert", "¡Cuenta creada exitosamente! Redirigiendo al inicio de sesión...", "success");
            form.reset();
            form.classList.remove("was-validated");
            flash("Cuenta creada. Ya puedes iniciar sesión.", "success");
            setTimeout(() => window.location.href = "login.html", 1000);
        } catch (error) {
            console.error("Error al registrar:", error);
            const msg = mensajeError(error, "Error al registrar la cuenta.");
            mostrarAlerta("registroAlert", msg, "danger");
            boton.disabled = false;
        }
    });
}

function inicializarTogglePassword() {
    document.querySelectorAll("[data-toggle-pass]").forEach(btn => {
        btn.addEventListener("click", () => {
            const input = document.getElementById(btn.dataset.togglePass);
            const visible = input.type === "text";
            input.type = visible ? "password" : "text";
            btn.innerHTML = `<i class="bi ${visible ? "bi-eye" : "bi-eye-slash"}"></i>`;
        });
    });
}

// =========================================================
// UTILIDADES
// =========================================================
function fechaLocalISO() {
    const ahora = new Date();
    const local = new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000);
    return local.toISOString().split("T")[0];
}

function formatearFecha(fecha) {
    if (!fecha) return "Por confirmar";
    const [y, m, d] = fecha.split("-");
    if (!y || !m || !d) return fecha;
    return new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
}

function formatearFechaLarga(fecha, conAnio = false) {
    if (!fecha) return "Por confirmar";
    const [y, m, d] = fecha.split("-");
    if (!y || !m || !d) return fecha;
    const opciones = conAnio
        ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
        : { weekday: "short", day: "numeric", month: "short" };
    const texto = new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString("es-PE", opciones);
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function formatearHora(hora) {
    if (!hora) return "Por confirmar";
    const [h, m] = hora.split(":");
    if (!h || !m) return hora;
    const d = new Date();
    d.setHours(Number(h), Number(m));
    return d.toLocaleTimeString("es-PE", { hour: "numeric", minute: "2-digit" });
}

function mostrarAlerta(id, mensaje, tipo) {
    const contenedor = document.getElementById(id);
    if (!contenedor) return;
    const iconos = { success: "bi-check-circle-fill", danger: "bi-exclamation-triangle-fill", warning: "bi-exclamation-circle-fill", info: "bi-info-circle-fill" };
    contenedor.innerHTML = `<div class="alert alert-${tipo} alert-dismissible fade show rounded-4 border-0 d-flex align-items-center gap-2" role="alert">
        <i class="bi ${iconos[tipo] || iconos.info}"></i><div>${escaparHTML(mensaje)}</div>
        <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Cerrar"></button>
    </div>`;
}

function mostrarAviso(mensaje) {
    mostrarToast(mensaje);
}

function mostrarToast(mensaje, tipo = "dark") {
    let toast = document.getElementById("planeaToast");
    if (!toast) {
        const container = document.createElement("div");
        container.className = "toast-container position-fixed bottom-0 end-0 p-3";
        container.style.zIndex = 1090;
        container.innerHTML = `
            <div id="planeaToast" class="toast align-items-center border-0 shadow" role="status" aria-live="polite" aria-atomic="true">
                <div class="d-flex"><div class="toast-body d-flex align-items-center gap-2"><i class="bi"></i><span></span></div>
                <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Cerrar"></button></div>
            </div>`;
        document.body.appendChild(container);
        toast = document.getElementById("planeaToast");
    }
    const estilos = {
        success: ["text-bg-success", "bi-check-circle-fill"],
        danger: ["text-bg-danger", "bi-exclamation-triangle-fill"],
        warning: ["text-bg-warning", "bi-exclamation-circle-fill"],
        dark: ["text-bg-dark", "bi-info-circle-fill"]
    };
    const [clase, icono] = estilos[tipo] || estilos.dark;
    toast.className = `toast align-items-center border-0 shadow ${clase}`;
    toast.querySelector(".toast-body i").className = `bi ${icono}`;
    toast.querySelector(".toast-body span").textContent = mensaje;
    const cerrar = toast.querySelector(".btn-close");
    cerrar.classList.toggle("btn-close-white", tipo !== "warning");
    bootstrap.Toast.getOrCreateInstance(toast, { delay: 3200 }).show();
}

// Mensaje que sobrevive a una redirección (se muestra en la siguiente página)
function flash(mensaje, tipo = "dark") {
    sessionStorage.setItem("planeaFlash", JSON.stringify({ mensaje, tipo }));
}

function mostrarFlash() {
    const dato = sessionStorage.getItem("planeaFlash");
    if (!dato) return;
    sessionStorage.removeItem("planeaFlash");
    try {
        const { mensaje, tipo } = JSON.parse(dato);
        setTimeout(() => mostrarToast(mensaje, tipo), 150);
    } catch { /* ignorar */ }
}

// Modal de confirmación reutilizable (reemplaza a confirm())
function confirmar({ titulo, mensaje, textoBoton = "Confirmar", tipo = "danger", icono = "bi-exclamation-triangle" }) {
    return new Promise(resolve => {
        let modalEl = document.getElementById("modalConfirmar");
        if (!modalEl) {
            const wrap = document.createElement("div");
            wrap.innerHTML = `
            <div class="modal fade" id="modalConfirmar" tabindex="-1" aria-hidden="true">
                <div class="modal-dialog modal-dialog-centered modal-sm">
                    <div class="modal-content text-center p-2">
                        <div class="modal-body p-4">
                            <span class="empty-icon mb-3" id="confirmarIcono"><i class="bi"></i></span>
                            <h5 class="fw-bold mb-2" id="confirmarTitulo"></h5>
                            <p class="text-secondary small mb-4" id="confirmarMensaje"></p>
                            <div class="d-grid gap-2">
                                <button type="button" class="btn rounded-pill" id="confirmarAceptar"></button>
                                <button type="button" class="btn btn-light rounded-pill" data-bs-dismiss="modal">Cancelar</button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>`;
            document.body.appendChild(wrap.firstElementChild);
            modalEl = document.getElementById("modalConfirmar");
        }
        modalEl.querySelector("#confirmarIcono i").className = `bi ${icono}`;
        modalEl.querySelector("#confirmarIcono").style.cssText = tipo === "danger" ? "background:#EFE8FD;color:#8B6FD4;" : "";
        modalEl.querySelector("#confirmarTitulo").textContent = titulo;
        modalEl.querySelector("#confirmarMensaje").textContent = mensaje;
        const aceptar = modalEl.querySelector("#confirmarAceptar");
        aceptar.className = `btn btn-${tipo} rounded-pill`;
        aceptar.textContent = textoBoton;

        const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
        let resultado = false;
        aceptar.onclick = () => { resultado = true; modal.hide(); };
        modalEl.addEventListener("hidden.bs.modal", () => resolve(resultado), { once: true });
        modal.show();
    });
}

function escaparHTML(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, c => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    }[c]));
}

function escaparJS(texto) {
    return String(texto ?? "").replace(/\\/g, "\\\\").replace(/'/g, "\\'").replace(/"/g, '\\"');
}
