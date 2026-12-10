// ==================================================
// NEXORA ERP - MÓDULO DE PRODUCCIÓN
// ==================================================

const API_PRODUCCION = "http://127.0.0.1:5000/api/produccion";
const API_PRODUCTOS_BASE = "http://127.0.0.1:5000/api/movimientos/productos";

let ordenesLista = [];
let recetasLista = [];
let insumosDisponibles = [];

let paginaOrdenes = 1;
let paginaRecetas = 1;
const registrosPorPagina = 6;

// ==================================================
// INICIALIZAR MÓDULO
// ==================================================

document.addEventListener("DOMContentLoaded", async () => {
    const datosGuardados = sessionStorage.getItem("usuarioERP");
    if (!datosGuardados) return;

    const usuario = JSON.parse(datosGuardados);
    if (!validarAccesoModulo(usuario.rol)) return;

    configurarEventosOrdenes();
    configurarEventosRecetas();

    await Promise.all([
        cargarInsumosDisponibles(),
        cargarRecetas(),
        cargarOrdenes()
    ]);
});

// ==================================================
// CONSULTA GENÉRICA CON JWT
// ==================================================

async function consultarAPIProduccion(urlCompleta, metodo = "GET", datos = null) {
    const usuario = JSON.parse(sessionStorage.getItem("usuarioERP"));
    if (!usuario || !usuario.token) {
        throw new Error("Sesión no válida. Inicia sesión nuevamente.");
    }

    const opciones = {
        method: metodo,
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${usuario.token}`
        }
    };

    if (datos !== null) {
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch(urlCompleta, opciones);
    const resultado = await respuesta.json();

    if (!respuesta.ok || String(resultado.ban) !== "1") {
        throw new Error(resultado.msg || `Error HTTP ${respuesta.status}`);
    }

    return resultado;
}

// ==================================================
// CARGA DE DATOS INICIALES
// ==================================================

async function cargarInsumosDisponibles() {
    try {
        const res = await consultarAPIProduccion(API_PRODUCTOS_BASE);
        const todos = Array.isArray(res.datos) ? res.datos : [];
        insumosDisponibles = todos.filter(p => String(p.estado).toUpperCase() === "ACTIVO");
    } catch (error) {
        console.error("Error al cargar insumos:", error);
        insumosDisponibles = [];
    }
}

async function cargarOrdenes() {
    const q = document.getElementById("txtBuscarOrden").value.trim();
    const estado = document.getElementById("cmbFiltroEstadoOrden").value;
    const dias = document.getElementById("cmbFiltroDiasOrden").value;

    const params = new URLSearchParams({ q, estado, dias });
    const tbody = document.getElementById("tbodyOrdenes");
    tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-4">Cargando órdenes...</td></tr>`;

    try {
        const res = await consultarAPIProduccion(`${API_PRODUCCION}/ordenes/buscar?${params.toString()}`);
        ordenesLista = Array.isArray(res.datos) ? res.datos : [];
        ordenesLista.sort((a, b) => Number(b.idOrdenProduccion) - Number(a.idOrdenProduccion));

        actualizarIndicadores();
        paginaOrdenes = 1;
        renderizarTablaOrdenes();
    } catch (error) {
        ordenesLista = [];
        tbody.innerHTML = `<tr><td colspan="8" class="text-center text-danger py-4">${error.message}</td></tr>`;
        document.getElementById("lblInfoOrdenes").textContent = "Mostrando 0 registros";
    }
}

async function cargarRecetas() {
    const q = document.getElementById("txtBuscarReceta").value.trim();
    const estado = document.getElementById("cmbFiltroEstadoReceta").value;

    const params = new URLSearchParams({ q, estado });
    const tbody = document.getElementById("tbodyRecetas");
    tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-4">Cargando recetas...</td></tr>`;

    try {
        const res = await consultarAPIProduccion(`${API_PRODUCCION}/recetas/buscar?${params.toString()}`);
        recetasLista = Array.isArray(res.datos) ? res.datos : [];

        actualizarIndicadores();
        llenarComboRecetasActivas();
        paginaRecetas = 1;
        renderizarTablaRecetas();
    } catch (error) {
        recetasLista = [];
        tbody.innerHTML = `<tr><td colspan="4" class="text-center text-danger py-4">${error.message}</td></tr>`;
        document.getElementById("lblInfoRecetas").textContent = "Mostrando 0 registros";
    }
}

function actualizarIndicadores() {
    const totalOrdenes = ordenesLista.length;
    const enProceso = ordenesLista.filter(o => String(o.estado).toUpperCase() === "EN PROCESO").length;
    const terminadas = ordenesLista.filter(o => String(o.estado).toUpperCase() === "TERMINADO").length;
    const recetasActivas = recetasLista.filter(r => String(r.estado).toUpperCase() === "ACTIVO").length;

    document.getElementById("lblTotalOrdenes").textContent = totalOrdenes;
    document.getElementById("lblOrdenesProceso").textContent = enProceso;
    document.getElementById("lblOrdenesTerminadas").textContent = terminadas;
    document.getElementById("lblRecetasActivas").textContent = recetasActivas;
}

function llenarComboRecetasActivas() {
    const combo = document.getElementById("cmbRecetaOrden");
    combo.replaceChildren(new Option("Seleccionar receta activa...", ""));

    recetasLista
        .filter(r => String(r.estado).toUpperCase() === "ACTIVO")
        .forEach(r => {
            combo.add(new Option(r.nombreReceta, r.idRecetas));
        });
}

// ==================================================
// RENDERIZADO DE TABLAS Y PAGINACIÓN
// ==================================================

function renderizarTablaOrdenes() {
    const tbody = document.getElementById("tbodyOrdenes");
    const total = ordenesLista.length;

    if (total === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted py-4">No se encontraron órdenes de producción.</td></tr>`;
        document.getElementById("lblInfoOrdenes").textContent = "Mostrando 0 registros";
        document.getElementById("paginacionOrdenes").replaceChildren();
        return;
    }

    const totalPaginas = Math.ceil(total / registrosPorPagina);
    paginaOrdenes = Math.min(Math.max(paginaOrdenes, 1), totalPaginas);
    const inicio = (paginaOrdenes - 1) * registrosPorPagina;
    const fin = Math.min(inicio + registrosPorPagina, total);
    const slice = ordenesLista.slice(inicio, fin);

    tbody.replaceChildren();

    slice.forEach(orden => {
        const fila = document.createElement("tr");
        const estado = String(orden.estado || "").toUpperCase();
        const folio = `OP-${String(orden.idOrdenProduccion).padStart(3, "0")}`;
        const fecha = String(orden.fechaOrden || orden.fechaInicio || "—").substring(0, 16);
        const producida = orden.cantidadProducida != null ? Number(orden.cantidadProducida) : "—";

        let badgeClass = "badge text-bg-secondary";
        if (estado === "EN PROCESO") badgeClass = "badge bg-warning-subtle text-warning-emphasis";
        if (estado === "TERMINADO") badgeClass = "badge bg-success-subtle text-success";
        if (estado === "CANCELADO") badgeClass = "badge bg-danger-subtle text-danger";

        const ordenAbierta = estado === "PENDIENTE" || estado === "EN PROCESO";

        const btnAccion = ordenAbierta
            ? `<button type="button" class="btn btn-sm btn-outline-success btn-actualizar-orden" data-id="${orden.idOrdenProduccion}" title="Finalizar o cancelar orden">
                   <i class="bi bi-check2-square"></i> Gestionar
               </button>`
            : `<span class="text-muted small">Cerrada</span>`;

        fila.innerHTML = `
            <td class="fw-semibold text-nowrap">${folio}</td>
            <td class="text-nowrap">${fecha}</td>
            <td class="fw-semibold">${orden.nombreReceta || "—"}</td>
            <td>${Number(orden.cantidadPlaneada || 0)}</td>
            <td class="fw-semibold">${producida}</td>
            <td><span class="${badgeClass}">${estado}</span></td>
            <td>${orden.nombreEmpleado || orden.responsable || "—"}</td>
            <td class="text-center">${btnAccion}</td>
        `;

        tbody.appendChild(fila);
    });

    document.getElementById("lblInfoOrdenes").textContent = `Mostrando ${inicio + 1} a ${fin} de ${total} registros`;
    generarPaginacion("paginacionOrdenes", totalPaginas, paginaOrdenes, (nuevaPag) => {
        paginaOrdenes = nuevaPag;
        renderizarTablaOrdenes();
    });
}

function renderizarTablaRecetas() {
    const tbody = document.getElementById("tbodyRecetas");
    const total = recetasLista.length;

    if (total === 0) {
        tbody.innerHTML = `<tr><td colspan="4" class="text-center text-muted py-4">No se encontraron recetas registradas.</td></tr>`;
        document.getElementById("lblInfoRecetas").textContent = "Mostrando 0 registros";
        document.getElementById("paginacionRecetas").replaceChildren();
        return;
    }

    const totalPaginas = Math.ceil(total / registrosPorPagina);
    paginaRecetas = Math.min(Math.max(paginaRecetas, 1), totalPaginas);
    const inicio = (paginaRecetas - 1) * registrosPorPagina;
    const fin = Math.min(inicio + registrosPorPagina, total);
    const slice = recetasLista.slice(inicio, fin);

    tbody.replaceChildren();

    slice.forEach(receta => {
        const fila = document.createElement("tr");
        const estado = String(receta.estado || "ACTIVO").toUpperCase();
        const badgeClass = estado === "ACTIVO"
            ? "badge bg-success-subtle text-success"
            : "badge bg-secondary-subtle text-secondary";

        fila.innerHTML = `
            <td class="fw-semibold">R-${String(receta.idRecetas).padStart(3, "0")}</td>
            <td class="fw-semibold">${receta.nombreReceta}</td>
            <td><span class="${badgeClass}">${estado}</span></td>
            <td class="text-center text-nowrap">
                <button type="button" class="btn btn-sm btn-outline-primary me-1 btn-ver-receta" data-id="${receta.idRecetas}" data-nombre="${receta.nombreReceta}" title="Ver ingredientes">
                    <i class="bi bi-eye"></i>
                </button>
                <button type="button" class="btn btn-sm btn-outline-secondary btn-editar-receta" data-id="${receta.idRecetas}" title="Editar receta">
                    <i class="bi bi-pencil"></i>
                </button>
            </td>
        `;

        tbody.appendChild(fila);
    });

    document.getElementById("lblInfoRecetas").textContent = `Mostrando ${inicio + 1} a ${fin} de ${total} registros`;
    generarPaginacion("paginacionRecetas", totalPaginas, paginaRecetas, (nuevaPag) => {
        paginaRecetas = nuevaPag;
        renderizarTablaRecetas();
    });
}

function generarPaginacion(idContenedor, totalPaginas, paginaActual, alCambiar) {
    const ul = document.getElementById(idContenedor);
    ul.replaceChildren();
    if (totalPaginas <= 1) return;

    for (let i = 1; i <= totalPaginas; i++) {
        const li = document.createElement("li");
        li.className = `page-item ${i === paginaActual ? "active" : ""}`;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "page-link";
        btn.textContent = i;
        btn.addEventListener("click", () => alCambiar(i));
        li.appendChild(btn);
        ul.appendChild(li);
    }
}

// ==================================================
// EVENTOS DE ÓRDENES DE PRODUCCIÓN
// ==================================================

function configurarEventosOrdenes() {
    document.getElementById("formFiltrosOrdenes").addEventListener("submit", e => {
        e.preventDefault();
        cargarOrdenes();
    });

    document.getElementById("formFiltrosOrdenes").addEventListener("reset", () => {
        setTimeout(() => cargarOrdenes(), 0);
    });

    // Crear orden
    document.getElementById("formNuevaOrden").addEventListener("submit", async e => {
        e.preventDefault();
        const alerta = document.getElementById("alertaNuevaOrden");
        alerta.className = "alert d-none";

        const idRecetas = Number(document.getElementById("cmbRecetaOrden").value);
        const cantidadPlaneada = Number(document.getElementById("txtCantidadPlaneada").value);

        if (!idRecetas || cantidadPlaneada <= 0) {
            alerta.className = "alert alert-danger";
            alerta.textContent = "Selecciona una receta válida y una cantidad mayor a 0.";
            return;
        }

        const btn = document.getElementById("btnGuardarOrden");
        btn.disabled = true;

        try {
            const res = await consultarAPIProduccion(`${API_PRODUCCION}/ordenes/insertar`, "POST", {
                idRecetas,
                cantidadPlaneada
            });

            bootstrap.Modal.getOrCreateInstance(document.getElementById("modalNuevaOrden")).hide();
            document.getElementById("formNuevaOrden").reset();
            mostrarNotificacionProduccion(res.msg || "Orden de producción iniciada.", "exito");
            await cargarOrdenes();
        } catch (error) {
            alerta.className = "alert alert-danger";
            alerta.textContent = error.message;
        } finally {
            btn.disabled = false;
        }
    });

    // Abrir modal actualizar orden
    document.getElementById("tbodyOrdenes").addEventListener("click", e => {
        const btn = e.target.closest(".btn-actualizar-orden");
        if (!btn) return;

        const idOrden = Number(btn.dataset.id);
        const orden = ordenesLista.find(o => Number(o.idOrdenProduccion) === idOrden);
        if (!orden) return;

        document.getElementById("alertaActualizarOrden").className = "alert d-none";
        document.getElementById("hdnIdOrdenActualizar").value = orden.idOrdenProduccion;
        document.getElementById("lblInfoOrdenModal").textContent = `OP-${String(orden.idOrdenProduccion).padStart(3, "0")} — ${orden.nombreReceta}`;
        document.getElementById("lblPlaneadaModal").textContent = orden.cantidadPlaneada;
        document.getElementById("cmbEstadoOrdenModal").value = "TERMINADO";
        document.getElementById("txtCantidadProducida").value = orden.cantidadPlaneada;
        document.getElementById("campoCantidadProducida").classList.remove("d-none");

        bootstrap.Modal.getOrCreateInstance(document.getElementById("modalActualizarOrden")).show();
    });

    document.getElementById("cmbEstadoOrdenModal").addEventListener("change", e => {
        const esCancelado = e.target.value === "CANCELADO";
        document.getElementById("campoCantidadProducida").classList.toggle("d-none", esCancelado);
        document.getElementById("txtCantidadProducida").required = !esCancelado;
    });

    // Confirmar actualización de orden
    document.getElementById("formActualizarOrden").addEventListener("submit", async e => {
        e.preventDefault();
        const alerta = document.getElementById("alertaActualizarOrden");
        alerta.className = "alert d-none";

        const idOrdenProduccion = Number(document.getElementById("hdnIdOrdenActualizar").value);
        const estado = document.getElementById("cmbEstadoOrdenModal").value;
        const cantidadProducida = estado === "CANCELADO"
            ? 0
            : Number(document.getElementById("txtCantidadProducida").value);

        const btn = document.getElementById("btnConfirmarActualizarOrden");
        btn.disabled = true;

        try {
            const res = await consultarAPIProduccion(`${API_PRODUCCION}/ordenes/actualizar`, "PUT", {
                idOrdenProduccion,
                cantidadProducida,
                estado
            });

            bootstrap.Modal.getOrCreateInstance(document.getElementById("modalActualizarOrden")).hide();
            mostrarNotificacionProduccion(res.msg || "Orden actualizada correctamente.", "exito");
            await cargarOrdenes();
        } catch (error) {
            alerta.className = "alert alert-danger";
            alerta.textContent = error.message;
        } finally {
            btn.disabled = false;
        }
    });
}

// ==================================================
// EVENTOS DE RECETAS E INGREDIENTES
// ==================================================

function configurarEventosRecetas() {
    document.getElementById("formFiltrosRecetas").addEventListener("submit", e => {
        e.preventDefault();
        cargarRecetas();
    });

    document.getElementById("formFiltrosRecetas").addEventListener("reset", () => {
        setTimeout(() => cargarRecetas(), 0);
    });

    // Abrir modal nueva receta
    document.getElementById("btnAbrirNuevaReceta").addEventListener("click", () => {
        document.getElementById("alertaModalReceta").className = "alert d-none";
        document.getElementById("formReceta").reset();
        document.getElementById("hdnIdReceta").value = "";
        document.getElementById("tituloModalReceta").innerHTML = `<i class="bi bi-journal-plus me-2"></i> Registrar nueva receta`;
        document.getElementById("contenedorEstadoReceta").classList.add("d-none");

        const lista = document.getElementById("listaIngredientesReceta");
        lista.replaceChildren();
        agregarFilaIngrediente();

        bootstrap.Modal.getOrCreateInstance(document.getElementById("modalReceta")).show();
    });

    // Agregar fila ingrediente
    document.getElementById("btnAgregarIngrediente").addEventListener("click", () => {
        agregarFilaIngrediente();
    });

    // Guardar receta (insertar o actualizar)
    document.getElementById("formReceta").addEventListener("submit", async e => {
        e.preventDefault();
        const alerta = document.getElementById("alertaModalReceta");
        alerta.className = "alert d-none";

        const idRecetas = document.getElementById("hdnIdReceta").value;
        const nombreReceta = document.getElementById("txtNombreReceta").value.trim();
        const estado = document.getElementById("cmbEstadoRecetaModal").value;

        const filas = document.querySelectorAll(".fila-ingrediente");
        const ingredientes = [];

        filas.forEach(fila => {
            const idProducto = Number(fila.querySelector(".sel-insumo").value);
            const cantidadNecesaria = Number(fila.querySelector(".txt-cant-insumo").value);
            if (idProducto > 0 && cantidadNecesaria > 0) {
                ingredientes.push({ idProducto, cantidadNecesaria });
            }
        });

        if (!nombreReceta || ingredientes.length === 0) {
            alerta.className = "alert alert-danger";
            alerta.textContent = "Ingresa el nombre de la receta y al menos un ingrediente válido.";
            return;
        }

        const btn = document.getElementById("btnGuardarReceta");
        btn.disabled = true;

        try {
            const esEdicion = Boolean(idRecetas);
            const url = esEdicion ? `${API_PRODUCCION}/recetas/actualizar` : `${API_PRODUCCION}/recetas/insertar`;
            const metodo = esEdicion ? "PUT" : "POST";
            const payload = esEdicion
                ? { idRecetas: Number(idRecetas), nombreReceta, estado, ingredientes }
                : { nombreReceta, ingredientes };

            const res = await consultarAPIProduccion(url, metodo, payload);

            bootstrap.Modal.getOrCreateInstance(document.getElementById("modalReceta")).hide();
            mostrarNotificacionProduccion(res.msg || "Receta guardada correctamente.", "exito");
            await cargarRecetas();
        } catch (error) {
            alerta.className = "alert alert-danger";
            alerta.textContent = error.message;
        } finally {
            btn.disabled = false;
        }
    });

    // Acciones tabla recetas (Ver detalle / Editar)
    document.getElementById("tbodyRecetas").addEventListener("click", async e => {
        const btnVer = e.target.closest(".btn-ver-receta");
        if (btnVer) {
            await mostrarDetalleReceta(Number(btnVer.dataset.id), btnVer.dataset.nombre);
            return;
        }

        const btnEditar = e.target.closest(".btn-editar-receta");
        if (btnEditar) {
            await abrirEditarReceta(Number(btnEditar.dataset.id));
        }
    });
}

function agregarFilaIngrediente(idProductoSel = "", cantidadSel = "") {
    const contenedor = document.getElementById("listaIngredientesReceta");
    const fila = document.createElement("div");
    fila.className = "row g-2 align-items-center fila-ingrediente";

    let opciones = `<option value="">Seleccionar insumo...</option>`;
    insumosDisponibles.forEach(ins => {
        const selected = Number(ins.idProducto) === Number(idProductoSel) ? "selected" : "";
        const unidad = ins.abreviatura || ins.nombreUnidad || "";
        opciones += `<option value="${ins.idProducto}" ${selected}>${ins.nombreProducto} (${unidad})</option>`;
    });

    fila.innerHTML = `
        <div class="col-7">
            <select class="form-select form-select-sm sel-insumo" required>${opciones}</select>
        </div>
        <div class="col-4">
            <input type="number" class="form-control form-control-sm txt-cant-insumo" min="0.001" step="0.001" placeholder="Cantidad" value="${cantidadSel}" required>
        </div>
        <div class="col-1 text-end">
            <button type="button" class="btn btn-sm btn-outline-danger btn-quitar-ing" title="Quitar">
                <i class="bi bi-trash"></i>
            </button>
        </div>
    `;

    fila.querySelector(".btn-quitar-ing").addEventListener("click", () => {
        if (document.querySelectorAll(".fila-ingrediente").length > 1) {
            fila.remove();
        }
    });

    contenedor.appendChild(fila);
}

async function mostrarDetalleReceta(idReceta, nombreReceta) {
    document.getElementById("tituloDetalleReceta").innerHTML = `<i class="bi bi-eye me-2"></i> Ingredientes: ${nombreReceta}`;
    const tbody = document.getElementById("tbodyDetalleReceta");
    tbody.innerHTML = `<tr><td colspan="3" class="text-center text-muted py-3">Cargando ingredientes...</td></tr>`;

    bootstrap.Modal.getOrCreateInstance(document.getElementById("modalDetalleReceta")).show();

    try {
        const res = await consultarAPIProduccion(`${API_PRODUCCION}/recetas/${idReceta}/detalle`);
        const detalles = Array.isArray(res.datos) ? res.datos : [];

        if (detalles.length === 0) {
            tbody.innerHTML = `<tr><td colspan="3" class="text-center text-muted py-3">Esta receta no tiene ingredientes registrados.</td></tr>`;
            return;
        }

        tbody.replaceChildren();
        detalles.forEach(item => {
            const tr = document.createElement("tr");
            tr.innerHTML = `
                <td class="fw-semibold">${item.nombreProducto || "—"}</td>
                <td>${Number(item.cantidadNecesaria || 0)}</td>
                <td>${item.abreviatura || item.nombreUnidad || "—"}</td>
            `;
            tbody.appendChild(tr);
        });
    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="3" class="text-center text-danger py-3">${error.message}</td></tr>`;
    }
}

async function abrirEditarReceta(idReceta) {
    const receta = recetasLista.find(r => Number(r.idRecetas) === idReceta);
    if (!receta) return;

    document.getElementById("alertaModalReceta").className = "alert d-none";
    document.getElementById("hdnIdReceta").value = receta.idRecetas;
    document.getElementById("txtNombreReceta").value = receta.nombreReceta;
    document.getElementById("cmbEstadoRecetaModal").value = String(receta.estado || "ACTIVO").toUpperCase();
    document.getElementById("contenedorEstadoReceta").classList.remove("d-none");
    document.getElementById("tituloModalReceta").innerHTML = `<i class="bi bi-pencil-square me-2"></i> Editar receta`;

    const lista = document.getElementById("listaIngredientesReceta");
    lista.innerHTML = `<div class="text-muted small">Cargando ingredientes...</div>`;

    bootstrap.Modal.getOrCreateInstance(document.getElementById("modalReceta")).show();

    try {
        const res = await consultarAPIProduccion(`${API_PRODUCCION}/recetas/${idReceta}/detalle`);
        const detalles = Array.isArray(res.datos) ? res.datos : [];
        lista.replaceChildren();

        if (detalles.length === 0) {
            agregarFilaIngrediente();
        } else {
            detalles.forEach(d => agregarFilaIngrediente(d.idProducto, d.cantidadNecesaria));
        }
    } catch (error) {
        lista.replaceChildren();
        agregarFilaIngrediente();
    }
}

// ==================================================
// NOTIFICACIONES TOAST
// ==================================================

function mostrarNotificacionProduccion(mensaje, tipo = "exito") {
    const contenedor = document.getElementById("contenedorNotificaciones");
    const colores = { exito: "#198754", error: "#dc3545", advertencia: "#997404" };
    const iconos = { exito: "bi-check-circle-fill", error: "bi-x-circle-fill", advertencia: "bi-exclamation-triangle-fill" };
    const titulos = { exito: "Operación exitosa", error: "Error", advertencia: "Advertencia" };

    const toastEl = document.createElement("div");
    toastEl.className = "toast toast-nexora shadow";
    toastEl.style.borderTop = `4px solid ${colores[tipo] || "#0d6efd"}`;
    toastEl.innerHTML = `
        <div class="toast-header">
            <i class="bi ${iconos[tipo] || "bi-info-circle-fill"} me-2" style="color: ${colores[tipo] || "#0d6efd"};"></i>
            <strong class="me-auto">${titulos[tipo] || "Aviso"}</strong>
            <button type="button" class="btn-close" data-bs-dismiss="toast"></button>
        </div>
        <div class="toast-body">${mensaje}</div>
    `;

    contenedor.appendChild(toastEl);
    const toast = new bootstrap.Toast(toastEl, { autohide: true, delay: 4500 });
    toastEl.addEventListener("hidden.bs.toast", () => {
        toast.dispose();
        toastEl.remove();
    });
    toast.show();
}