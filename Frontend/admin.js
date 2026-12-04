// =========================================================
// PLANEA — Panel de Administración (rol ADMIN)
// Usa los mismos endpoints REST de Spring Boot:
//   GET/DELETE /api/usuarios, GET/DELETE /api/planes,
//   GET /api/inscripciones, GET /api/favoritos,
//   GET/POST/PUT/DELETE /api/categorias
// Requiere script.js cargado antes.
// =========================================================

const datosAdmin = {
    usuarios: [],
    planes: [],
    inscripciones: [],
    favoritos: [],
    categorias: [],
    errores: []
};

const filtrosAdmin = {
    usuario: "",
    plan: "",
    tipo: "todos",
    creadorId: null,
    reporte: "PENDIENTE"
};

async function initAdmin() {
    const sesion = usuarioLogueado();
    if (!sesion) { requerirSesion(); return; }
    if (!esAdmin(sesion)) {
        flash("No tienes permisos para acceder al panel de administración.", "warning");
        window.location.href = "Index.html";
        return;
    }

    // Al eliminar un plan desde script.js se recarga el panel completo
    refrescarVista = async () => { await cargarDatosAdmin(); renderAdmin(); };

    document.getElementById("btnRecargarAdmin").addEventListener("click", async () => {
        await cargarDatosAdmin();
        renderAdmin();
        mostrarToast("Datos actualizados.", "success");
    });

    document.getElementById("buscarUsuario").addEventListener("input", e => { filtrosAdmin.usuario = e.target.value.trim().toLowerCase(); renderUsuariosAdmin(); });
    document.getElementById("buscarPlanAdmin").addEventListener("input", e => { filtrosAdmin.plan = e.target.value.trim().toLowerCase(); renderPlanesAdmin(); });
    document.getElementById("filtroTipoAdmin").addEventListener("change", e => { filtrosAdmin.tipo = e.target.value; renderPlanesAdmin(); });
    document.querySelectorAll("[data-filtro-reporte]").forEach(btn => btn.addEventListener("click", () => {
        filtrosAdmin.reporte = btn.dataset.filtroReporte;
        document.querySelectorAll("[data-filtro-reporte]").forEach(b => b.classList.toggle("active", b === btn));
        renderReportesAdmin();
    }));

    inicializarFormCategoria();

    await cargarDatosAdmin();
    renderAdmin();
}

async function cargarDatosAdmin() {
    datosAdmin.errores = [];
    const pedir = async (url, nombre) => {
        try { return (await api.get(url)) || []; }
        catch (e) { console.error(`Error al cargar ${nombre}:`, e); datosAdmin.errores.push(nombre); return []; }
    };
    const [usuarios, planes, inscripciones, favoritos, categorias] = await Promise.all([
        pedir(API_USUARIOS, "usuarios"),
        pedir(API_PLANES, "planes"),
        pedir(API_INSCRIPCIONES, "inscripciones"),
        pedir(API_FAVORITOS, "favoritos"),
        pedir(API_CATEGORIAS, "categorías")
    ]);
    Object.assign(datosAdmin, { usuarios, planes, inscripciones, favoritos, categorias });

    // Compartir con script.js (para eliminarPlan, buscarPlan, cuposInfo...)
    estado.planes = planes;
    estado.inscripcionesTodas = inscripciones;
    estado.categorias = categorias.length ? categorias : CATEGORIAS_BASE;
}

function renderAdmin() {
    const alerta = document.getElementById("adminAlerta");
    alerta.innerHTML = datosAdmin.errores.length ? `
        <div class="alert alert-warning border-0 rounded-4 d-flex align-items-center gap-2">
            <i class="bi bi-exclamation-triangle fs-5"></i>
            <div>No se pudieron cargar: <strong>${datosAdmin.errores.join(", ")}</strong>. Verifica que Spring Boot esté corriendo en el puerto 8080.</div>
        </div>` : "";

    document.getElementById("badgeUsuarios").textContent = datosAdmin.usuarios.length;
    document.getElementById("badgePlanes").textContent = datosAdmin.planes.length;
    document.getElementById("badgeReportes").textContent = obtenerReportes().filter(r => r.estado === "PENDIENTE").length;

    renderResumenAdmin();
    renderUsuariosAdmin();
    renderPlanesAdmin();
    renderCategoriasAdmin();
    renderReportesAdmin();
}

// Rol que envía el backend (campo "rol"); si no viene, se usa la lista de correos
function rolUsuario(u) {
    return u.rol || rolDeCorreo(u.correo);
}

function irATabAdmin(idTab) {
    const tab = document.getElementById(idTab);
    if (tab) bootstrap.Tab.getOrCreateInstance(tab).show();
    window.scrollTo({ top: 0, behavior: "smooth" });
}

// ---------------------------------------------------------
// RESUMEN
// ---------------------------------------------------------
function renderResumenAdmin() {
    const { usuarios, planes, inscripciones } = datosAdmin;
    const publicos = planes.filter(p => p.tipo === "publico").length;
    const privados = planes.length - publicos;
    const proximos = planes.filter(p => !esPasado(p)).length;
    const pendientes = obtenerReportes().filter(r => r.estado === "PENDIENTE").length;

    const stat = (icono, valor, etiqueta, detalle, color = "") => `
        <div class="col-6 col-xl-3">
            <div class="stat-card">
                <div class="d-flex justify-content-between align-items-start mb-2">
                    <span class="stat-icon" style="${color}"><i class="bi ${icono}"></i></span>
                </div>
                <div class="stat-valor">${valor}</div>
                <div class="small fw-semibold text-dark-purple">${etiqueta}</div>
                <div class="small">${detalle}</div>
            </div>
        </div>`;

    document.getElementById("adminStats").innerHTML =
        stat("bi-people", usuarios.length, "Usuarios", `${usuarios.filter(u => rolUsuario(u) === ROL_ADMIN).length} administradores`) +
        stat("bi-calendar-event", planes.length, "Planes", `${publicos} públicos · ${privados} privados`) +
        stat("bi-person-check", inscripciones.length, "Inscripciones", `${proximos} planes próximos`, "background:#ECE6F8;color:#5B3FB3;") +
        stat("bi-flag", pendientes, "Reportes", "pendientes de revisión", "background:#EFE8FD;color:#8B6FD4;");

    // Planes por categoría
    const conteo = {};
    planes.forEach(p => { const n = nombreCategoria(p); conteo[n] = (conteo[n] || 0) + 1; });
    const max = Math.max(1, ...Object.values(conteo));
    const filas = Object.entries(conteo).sort((a, b) => b[1] - a[1]);
    document.getElementById("adminPorCategoria").innerHTML = filas.length ? filas.map(([nombre, n]) => `
        <div class="mb-3">
            <div class="d-flex justify-content-between small mb-1"><span class="fw-semibold text-dark-purple">${escaparHTML(nombre)}</span><span>${n}</span></div>
            <div class="progress" style="height:8px;"><div class="progress-bar" style="width:${Math.round(n / max * 100)}%"></div></div>
        </div>`).join("") : `<p class="text-secondary small mb-0">Aún no hay planes.</p>`;

    // Reportes pendientes (máx. 3)
    const reportes = obtenerReportes().filter(r => r.estado === "PENDIENTE").slice(0, 3);
    document.getElementById("adminReportesResumen").innerHTML = reportes.length ? reportes.map(r => `
        <div class="d-flex gap-3 align-items-start py-2 border-bottom border-soft">
            <span class="stat-icon flex-shrink-0" style="width:36px;height:36px;font-size:1rem;background:#EFE8FD;color:#8B6FD4;"><i class="bi bi-flag"></i></span>
            <div class="small">
                <div class="fw-semibold text-dark-purple">${escaparHTML(r.planNombre || "Plan")}</div>
                <div>${escaparHTML(r.motivo)} · ${tiempoRelativo(r.fecha)}</div>
            </div>
        </div>`).join("") : `
        <div class="text-center py-3">
            <i class="bi bi-check2-circle fs-2 text-success"></i>
            <p class="small text-secondary mb-0 mt-1">Todo en orden. No hay reportes pendientes.</p>
        </div>`;

    // Últimos planes
    const ultimos = [...planes].sort((a, b) => (b.id || 0) - (a.id || 0)).slice(0, 5);
    document.getElementById("adminUltimosPlanes").innerHTML = ultimos.length ? ultimos.map(p => `
        <tr>
            <td><a href="plan.html?id=${p.id}" class="fw-semibold text-decoration-none">${escaparHTML(p.nombre)}</a><div class="small">${escaparHTML(nombreCategoria(p))}</div></td>
            <td class="small">${escaparHTML(nombreCreador(p))}</td>
            <td>${badgeTipo(p)}</td>
            <td class="small text-nowrap">${formatearFecha(p.fecha)}</td>
        </tr>`).join("") : `<tr><td colspan="4" class="text-center text-secondary py-4">Sin planes registrados.</td></tr>`;
}

// ---------------------------------------------------------
// USUARIOS
// ---------------------------------------------------------
function renderUsuariosAdmin() {
    const sesion = usuarioLogueado();
    const lista = datosAdmin.usuarios.filter(u => {
        if (!filtrosAdmin.usuario) return true;
        return `${u.nombre} ${u.apellido} ${u.correo}`.toLowerCase().includes(filtrosAdmin.usuario);
    });

    document.getElementById("tablaUsuarios").innerHTML = lista.length ? lista.map(u => {
        const admin = rolUsuario(u) === ROL_ADMIN;
        const yo = String(u.id) === String(sesion.id);
        const planes = datosAdmin.planes.filter(p => p.creador && String(p.creador.id) === String(u.id)).length;
        const inscr = datosAdmin.inscripciones.filter(i => i.usuario && String(i.usuario.id) === String(u.id)).length;
        return `
        <tr>
            <td>
                <div class="d-flex align-items-center gap-3">
                    <span class="avatar">${escaparHTML(iniciales(u.nombre, u.apellido))}</span>
                    <div class="min-w-0">
                        <div class="fw-semibold text-dark-purple">${escaparHTML(`${u.nombre} ${u.apellido || ""}`)} ${yo ? '<span class="badge rounded-pill text-bg-light border ms-1">Tú</span>' : ""}</div>
                        <div class="small text-truncate">${escaparHTML(u.correo)}</div>
                    </div>
                </div>
            </td>
            <td>${admin
                ? '<span class="badge rounded-pill admin-badge"><i class="bi bi-shield-check me-1"></i>Admin</span>'
                : '<span class="badge rounded-pill text-bg-light border text-primary">Usuario</span>'}</td>
            <td class="text-center fw-semibold">${planes}</td>
            <td class="text-center fw-semibold">${inscr}</td>
            <td class="text-end text-nowrap">
                <button type="button" class="btn btn-sm btn-white rounded-pill" onclick="verPlanesDeUsuario(${Number(u.id)})" ${planes ? "" : "disabled"}>
                    <i class="bi bi-calendar-event me-1"></i>Planes
                </button>
                <button type="button" class="btn btn-sm btn-outline-danger rounded-pill" onclick="eliminarUsuarioAdmin(${Number(u.id)})" ${admin || yo ? 'disabled title="No se puede eliminar una cuenta de administrador"' : ""}>
                    <i class="bi bi-person-x"></i>
                </button>
            </td>
        </tr>`;
    }).join("") : `<tr><td colspan="5" class="text-center text-secondary py-4">No se encontraron usuarios.</td></tr>`;
}

function verPlanesDeUsuario(usuarioId) {
    filtrosAdmin.creadorId = usuarioId;
    renderPlanesAdmin();
    irATabAdmin("tabPlanes");
}

async function eliminarUsuarioAdmin(usuarioId) {
    const u = datosAdmin.usuarios.find(x => String(x.id) === String(usuarioId));
    if (!u) return;
    if (rolUsuario(u) === ROL_ADMIN) return mostrarToast("No se puede eliminar una cuenta de administrador.", "warning");

    const planesUsuario = datosAdmin.planes.filter(p => p.creador && String(p.creador.id) === String(usuarioId));
    const ok = await confirmar({
        titulo: "¿Eliminar esta cuenta?",
        mensaje: `Se eliminará a ${u.nombre} ${u.apellido || ""} junto con sus ${planesUsuario.length} plan(es), inscripciones y favoritos. Esta acción no se puede deshacer.`,
        textoBoton: "Eliminar cuenta",
        icono: "bi-person-x"
    });
    if (!ok) return;

    try {
        // El backend borra la cuenta junto con sus planes, inscripciones y favoritos
        await api.del(`${API_USUARIOS}/${usuarioId}`);
        mostrarToast("Cuenta eliminada correctamente.", "success");
    } catch (e) {
        console.error("Error al eliminar usuario:", e);
        mostrarToast(mensajeError(e, "No se pudo eliminar la cuenta en el servidor."), "danger");
    }
    await cargarDatosAdmin();
    renderAdmin();
}

// ---------------------------------------------------------
// PLANES
// ---------------------------------------------------------
function nombreCreador(plan) {
    if (!plan.creador) return "—";
    const u = datosAdmin.usuarios.find(x => String(x.id) === String(plan.creador.id)) || plan.creador;
    return `${u.nombre || ""} ${u.apellido || ""}`.trim() || `Usuario #${plan.creador.id}`;
}

function badgeTipo(plan) {
    return plan.tipo === "privado"
        ? `<span class="badge rounded-pill private-group-badge"><i class="bi bi-lock-fill me-1"></i>Privado${plan.grupoPrivado ? " · " + escaparHTML(plan.grupoPrivado) : ""}</span>`
        : `<span class="badge rounded-pill plan-price-badge"><i class="bi bi-globe2 me-1"></i>Público</span>`;
}

function renderPlanesAdmin() {
    const cont = document.getElementById("filtroCreadorAdmin");
    if (filtrosAdmin.creadorId) {
        const u = datosAdmin.usuarios.find(x => String(x.id) === String(filtrosAdmin.creadorId));
        cont.innerHTML = `
            <div class="px-4 pb-3">
                <span class="badge rounded-pill text-bg-light border px-3 py-2">
                    Organiza: ${escaparHTML(u ? `${u.nombre} ${u.apellido || ""}` : "Usuario")}
                    <button type="button" class="btn-close ms-2" style="font-size:.6rem;" aria-label="Quitar filtro" onclick="filtrosAdmin.creadorId = null; renderPlanesAdmin();"></button>
                </span>
            </div>`;
    } else {
        cont.innerHTML = "";
    }

    const lista = [...datosAdmin.planes].sort((a, b) => (b.id || 0) - (a.id || 0)).filter(p => {
        if (filtrosAdmin.tipo !== "todos" && p.tipo !== filtrosAdmin.tipo) return false;
        if (filtrosAdmin.creadorId && !(p.creador && String(p.creador.id) === String(filtrosAdmin.creadorId))) return false;
        if (filtrosAdmin.plan && !`${p.nombre} ${p.lugar} ${nombreCategoria(p)} ${nombreCreador(p)}`.toLowerCase().includes(filtrosAdmin.plan)) return false;
        return true;
    });

    const reportados = new Set(obtenerReportes().filter(r => r.estado === "PENDIENTE").map(r => String(r.planId)));

    document.getElementById("tablaPlanes").innerHTML = lista.length ? lista.map(p => {
        const c = cuposInfo(p);
        return `
        <tr>
            <td>
                <a href="plan.html?id=${p.id}" class="fw-semibold text-decoration-none">${escaparHTML(p.nombre)}</a>
                ${reportados.has(String(p.id)) ? '<span class="badge rounded-pill text-bg-danger ms-1"><i class="bi bi-flag-fill"></i></span>' : ""}
                <div class="small">${escaparHTML(nombreCategoria(p))} · ${escaparHTML(p.lugar || "")}</div>
            </td>
            <td class="small">${escaparHTML(nombreCreador(p))}</td>
            <td>${badgeTipo(p)}</td>
            <td class="small text-nowrap">${formatearFecha(p.fecha)}${esPasado(p) ? '<div class="text-secondary">Finalizado</div>' : ""}</td>
            <td class="text-center small fw-semibold">${c.ocupados ?? "?"}/${c.total}</td>
            <td class="text-end text-nowrap">
                <a href="plan.html?id=${p.id}" class="btn btn-sm btn-white rounded-pill" title="Ver plan"><i class="bi bi-eye"></i></a>
                <button type="button" class="btn btn-sm btn-outline-danger rounded-pill" onclick="eliminarPlan(${Number(p.id)})" title="Eliminar plan"><i class="bi bi-trash3"></i></button>
            </td>
        </tr>`;
    }).join("") : `<tr><td colspan="6" class="text-center text-secondary py-4">No se encontraron planes.</td></tr>`;
}

// ---------------------------------------------------------
// CATEGORÍAS (CRUD /api/categorias)
// ---------------------------------------------------------
function renderCategoriasAdmin() {
    const cont = document.getElementById("listaCategoriasAdmin");
    const lista = datosAdmin.categorias;
    if (!lista.length) {
        cont.innerHTML = `<p class="text-secondary small mb-0">No hay categorías registradas en la base de datos. El sitio está usando el catálogo base (${CATEGORIAS_BASE.map(c => c.nombre).join(", ")}).</p>`;
        return;
    }
    cont.innerHTML = lista.map(c => {
        const usados = datosAdmin.planes.filter(p => String(idCategoria(p)) === String(c.id)).length;
        return `
        <div class="d-flex align-items-center gap-3 p-2 rounded-4 border border-soft">
            <img src="${imagenCategoria(c.nombre, c)}" alt="" class="rounded-3 flex-shrink-0" style="width:56px;height:56px;object-fit:cover;">
            <div class="flex-grow-1 min-w-0">
                <div class="fw-semibold text-dark-purple">${iconoCategoria(c)} ${escaparHTML(c.nombre)}</div>
                <div class="small">${usados} ${usados === 1 ? "plan" : "planes"} · ID ${c.id}</div>
            </div>
            <button type="button" class="btn btn-sm btn-white rounded-pill" onclick="editarCategoriaAdmin(${Number(c.id)})" title="Editar"><i class="bi bi-pencil"></i></button>
            <button type="button" class="btn btn-sm btn-outline-danger rounded-pill" onclick="eliminarCategoriaAdmin(${Number(c.id)})" title="Eliminar" ${usados ? "disabled" : ""}><i class="bi bi-trash3"></i></button>
        </div>`;
    }).join("");
}

function inicializarFormCategoria() {
    const form = document.getElementById("formCategoria");
    const limpiar = () => {
        form.reset();
        form.classList.remove("was-validated");
        document.getElementById("categoriaId").value = "";
        document.getElementById("tituloFormCategoria").textContent = "Nueva categoría";
    };
    document.getElementById("cancelarCategoria").addEventListener("click", limpiar);

    form.addEventListener("submit", async e => {
        e.preventDefault();
        if (!form.checkValidity()) { form.classList.add("was-validated"); return; }
        const id = document.getElementById("categoriaId").value;
        const datos = {
            nombre: document.getElementById("categoriaNombre").value.trim(),
            icono: document.getElementById("categoriaIcono").value.trim(),
            imagenUrl: document.getElementById("categoriaImagen").value.trim()
        };
        try {
            if (id) await api.put(`${API_CATEGORIAS}/${id}`, datos);
            else await api.post(API_CATEGORIAS, datos);
            mostrarToast(id ? "Categoría actualizada." : "Categoría creada.", "success");
            limpiar();
            await cargarDatosAdmin();
            renderAdmin();
        } catch (err) {
            console.error("Error al guardar categoría:", err);
            mostrarToast(mensajeError(err, "No se pudo guardar la categoría."), "danger");
        }
    });
}

function editarCategoriaAdmin(id) {
    const c = datosAdmin.categorias.find(x => String(x.id) === String(id));
    if (!c) return;
    document.getElementById("categoriaId").value = c.id;
    document.getElementById("categoriaNombre").value = c.nombre || "";
    document.getElementById("categoriaIcono").value = c.icono || "";
    document.getElementById("categoriaImagen").value = c.imagenUrl || "";
    document.getElementById("tituloFormCategoria").textContent = "Editar categoría";
    document.getElementById("categoriaNombre").focus();
}

async function eliminarCategoriaAdmin(id) {
    const c = datosAdmin.categorias.find(x => String(x.id) === String(id));
    if (!c) return;
    const ok = await confirmar({ titulo: "¿Eliminar categoría?", mensaje: `Se eliminará "${c.nombre}".`, textoBoton: "Eliminar", icono: "bi-tags" });
    if (!ok) return;
    try {
        await api.del(`${API_CATEGORIAS}/${id}`);
        mostrarToast("Categoría eliminada.", "success");
        await cargarDatosAdmin();
        renderAdmin();
    } catch (e) {
        console.error(e);
        mostrarToast(mensajeError(e, "No se pudo eliminar la categoría."), "danger");
    }
}

// ---------------------------------------------------------
// REPORTES (localStorage)
// ---------------------------------------------------------
function renderReportesAdmin() {
    const cont = document.getElementById("listaReportes");
    const lista = obtenerReportes().filter(r => filtrosAdmin.reporte === "todos" || r.estado === filtrosAdmin.reporte);

    if (!lista.length) {
        cont.innerHTML = `
            <div class="empty-state text-center p-5">
                <span class="empty-icon mb-3" style="background:#ECE6F8;color:#5B3FB3;"><i class="bi bi-check2-circle"></i></span>
                <h3 class="h6 fw-bold">No hay reportes ${filtrosAdmin.reporte === "PENDIENTE" ? "pendientes" : ""}</h3>
                <p class="small text-secondary mb-0">Cuando un usuario reporte un plan, aparecerá aquí para su revisión.</p>
            </div>`;
        return;
    }

    const estilos = {
        PENDIENTE: '<span class="badge rounded-pill text-bg-warning">Pendiente</span>',
        RESUELTO: '<span class="badge rounded-pill text-bg-success">Plan eliminado</span>',
        DESCARTADO: '<span class="badge rounded-pill text-bg-secondary">Descartado</span>'
    };

    cont.innerHTML = lista.map(r => {
        const existe = datosAdmin.planes.some(p => String(p.id) === String(r.planId));
        return `
        <div class="p-3 rounded-4 border border-soft">
            <div class="d-flex flex-wrap justify-content-between gap-2 mb-2">
                <div>
                    <div class="fw-bold text-dark-purple">${escaparHTML(r.planNombre || "Plan")} ${existe ? "" : '<span class="badge rounded-pill text-bg-light border">ya no existe</span>'}</div>
                    <div class="small">Reportado por ${escaparHTML(r.reportadoPor?.nombre || "—")} · ${tiempoRelativo(r.fecha)}</div>
                </div>
                <div>${estilos[r.estado] || ""}</div>
            </div>
            <div class="small mb-3"><span class="badge rounded-pill text-bg-danger-subtle text-danger-emphasis me-1">${escaparHTML(r.motivo)}</span>${escaparHTML(r.detalle || "")}</div>
            ${r.estado === "PENDIENTE" ? `
            <div class="d-flex flex-wrap gap-2">
                ${existe ? `<a href="plan.html?id=${r.planId}" class="btn btn-sm btn-white rounded-pill"><i class="bi bi-eye me-1"></i>Revisar plan</a>
                <button type="button" class="btn btn-sm btn-danger rounded-pill" onclick="moderarReporte(${Number(r.id)})"><i class="bi bi-trash3 me-1"></i>Eliminar plan</button>` : ""}
                <button type="button" class="btn btn-sm btn-light rounded-pill" onclick="cambiarEstadoReporte(${Number(r.id)}, 'DESCARTADO')"><i class="bi bi-x-lg me-1"></i>Descartar</button>
            </div>` : ""}
        </div>`;
    }).join("");
}

function cambiarEstadoReporte(reporteId, nuevoEstado) {
    const reportes = obtenerReportes().map(r => String(r.id) === String(reporteId) ? { ...r, estado: nuevoEstado } : r);
    guardarReportes(reportes);
    renderAdmin();
    mostrarToast(nuevoEstado === "DESCARTADO" ? "Reporte descartado." : "Reporte actualizado.");
}

async function moderarReporte(reporteId) {
    const reporte = obtenerReportes().find(r => String(r.id) === String(reporteId));
    if (!reporte) return;
    const ok = await confirmar({
        titulo: "¿Eliminar el plan reportado?",
        mensaje: `Se eliminará "${reporte.planNombre}" y sus inscripciones. Esta acción no se puede deshacer.`,
        textoBoton: "Eliminar plan",
        icono: "bi-trash3"
    });
    if (!ok) return;
    try {
        await eliminarPlanEnServidor(reporte.planId);
        // Todos los reportes de ese plan quedan resueltos
        guardarReportes(obtenerReportes().map(r => String(r.planId) === String(reporte.planId) && r.estado === "PENDIENTE" ? { ...r, estado: "RESUELTO" } : r));
        mostrarToast("Plan eliminado y reporte resuelto.", "success");
    } catch (e) {
        console.error(e);
        mostrarToast(mensajeError(e, "No se pudo eliminar el plan en el servidor."), "danger");
    }
    await cargarDatosAdmin();
    renderAdmin();
}

function tiempoRelativo(iso) {
    if (!iso) return "";
    const seg = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
    if (seg < 60) return "hace un momento";
    if (seg < 3600) return `hace ${Math.round(seg / 60)} min`;
    if (seg < 86400) return `hace ${Math.round(seg / 3600)} h`;
    return new Date(iso).toLocaleDateString("es-PE", { day: "numeric", month: "short" });
}
