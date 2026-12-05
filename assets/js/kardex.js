// ==================================================
// CONFIGURACION DE LA API
// ==================================================

const API_KARDEX = "http://127.0.0.1:5000/api/kardex";

let movimientosKardex = [];
let paginaActualKardex = 1;

const registrosPorPaginaKardex = 5;

let ultimaConsultaKardex = 0;

// INICIALIZACION DEL MODULO

document.addEventListener("DOMContentLoaded", function () {

    const contenido = document.getElementById("contenidoKardex");

    let usuario;

    try {

        usuario = JSON.parse(
            sessionStorage.getItem("usuarioERP")
        );

    } catch (error) {

        usuario = null;

    }

    if (!usuario || !usuario.token) {

        window.location.replace("index.html");
        return;

    }

    const rol = String(usuario.rol || "")
        .trim()
        .toLowerCase();

    const rolesPermitidos = [
        "administrador",
        "recursos humanos"
    ];

    if (!rolesPermitidos.includes(rol)) {

        contenido.hidden = true;

        const modal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalAccesoDenegado")
        );

        document.getElementById("btnVolverInicio")
            .addEventListener("click", function () {

                window.location.replace("inicio.html");

            });

        modal.show();

        return;

    }

    contenido.hidden = false;

    configurarFiltrosKardex();

    cargarKardex();

});

// CONSULTAR API

async function consultarAPIKardex(parametros = {}) {

    const usuario = JSON.parse(
        sessionStorage.getItem("usuarioERP")
    );

    if (!usuario || !usuario.token) {

        throw new Error("No existe una sesión válida.");

    }

    const query = new URLSearchParams();

    Object.entries(parametros).forEach(([clave, valor]) => {

        if (valor !== "" && valor !== null && valor !== undefined) {

            query.append(clave, valor);

        }

    });

    const consulta = query.toString();

    const url = `${API_KARDEX}/buscar` +
        (consulta ? `?${consulta}` : "");

    const respuesta = await fetch(url, {

        method: "GET",

        headers: {

            "Authorization": `Bearer ${usuario.token}`

        }

    });

    const resultado = await respuesta.json();

    if (respuesta.status === 401) {

        throw new Error(
            "Tu sesión ha expirado. Cierra sesión e inicia nuevamente."
        );

    }

    if (respuesta.status === 403) {

        throw new Error(
            "No tienes permisos para consultar el Kardex."
        );

    }

    if (!respuesta.ok || String(resultado.ban) !== "1") {

        throw new Error(
            resultado.msg || `Error HTTP ${respuesta.status}`
        );

    }

    return resultado.datos || [];

}

// CARGAR MOVIMIENTOS

async function cargarKardex(parametros = {}) {

    const tbody = document.getElementById("tbodyKardex");

    const idConsulta = ++ultimaConsultaKardex;

    ocultarAlertaKardex();

    movimientosKardex = [];

    paginaActualKardex = 1;

    document.getElementById("paginacionKardex").innerHTML = "";

    document.getElementById("lblInfoKardex").textContent =
        "Cargando registros...";

    actualizarResumenKardex();

    tbody.innerHTML = `
        <tr>
            <td colspan="6" class="text-center py-4">

                <div class="spinner-border spinner-border-sm text-secondary me-2"
                    role="status">
                </div>

                Cargando movimientos...

            </td>
        </tr>
    `;

    try {

        const datos = await consultarAPIKardex(parametros);

        if (idConsulta !== ultimaConsultaKardex) {

            return;

        }

        movimientosKardex = Array.isArray(datos)
            ? datos
            : [];

        actualizarResumenKardex();

        mostrarPaginaKardex();

    } catch (error) {

        if (idConsulta !== ultimaConsultaKardex) {

            return;

        }

        console.error("Error al cargar Kardex:", error);

        movimientosKardex = [];

        actualizarResumenKardex();

        document.getElementById("lblInfoKardex").textContent =
            "Mostrando 0 registros";

        document.getElementById("paginacionKardex").innerHTML = "";

        tbody.innerHTML = `
            <tr>
                <td colspan="6"
                    class="text-center text-danger py-4">

                    No fue posible cargar los movimientos.

                </td>
            </tr>
        `;

        mostrarAlertaKardex(error.message, "danger");

    }

}

// CONFIGURAR FILTROS DE BUSQUEDA

function configurarFiltrosKardex() {

    const formulario = document.getElementById(
        "formFiltrosKardex"
    );

    formulario.addEventListener("submit", function (event) {

        event.preventDefault();

        const busqueda = document.getElementById(
            "txtBuscarProducto"
        ).value.trim();

        const tipoMovimiento = document.getElementById(
            "cmbTipoMovimiento"
        ).value;

        const fechaInicio = document.getElementById(
            "txtFechaInicio"
        ).value;

        const fechaFin = document.getElementById(
            "txtFechaFin"
        ).value;

        if (fechaInicio && fechaFin && fechaInicio > fechaFin) {

            mostrarAlertaKardex(
                "La fecha inicial no puede ser mayor que la fecha final.",
                "warning"
            );

            return;

        }

        cargarKardex({

            q: busqueda,

            tipoMovimiento: tipoMovimiento,

            fechaInicio: fechaInicio,

            fechaFin: fechaFin

        });

    });

    // LIMPIAR FILTROS

    formulario.addEventListener("reset", function () {

        ocultarAlertaKardex();

        cargarKardex();

    });

}

// CALCULAR RESUMEN DE MOVIMIENTOS

function actualizarResumenKardex() {

    let totalEntradas = 0;
    let totalSalidas = 0;
    let totalMermas = 0;

    movimientosKardex.forEach(movimiento => {

        const tipo = String(
            movimiento.tipoMovimiento || ""
        ).trim().toUpperCase();

        const costoTotal = Number(
            movimiento.costoTotal || 0
        );

        if (!Number.isFinite(costoTotal)) {

            return;

        }

        // Trabajar con centavos para evitar errores de redondeo.

        const centavos = Math.round(costoTotal * 100);

        switch (tipo) {

            case "ENTRADA":

                totalEntradas += centavos;
                break;

            case "SALIDA":

                totalSalidas += centavos;
                break;

            case "MERMA":

                totalMermas += centavos;
                break;

        }

    });

    document.getElementById("lblTotalEntradas").textContent =
        formatearMonedaKardex(totalEntradas / 100);

    document.getElementById("lblTotalSalidas").textContent =
        formatearMonedaKardex(totalSalidas / 100);

    document.getElementById("lblTotalMermas").textContent =
        formatearMonedaKardex(totalMermas / 100);

}

// MOSTRAR PAGINA DE MOVIMIENTOS

function mostrarPaginaKardex() {

    const tbody = document.getElementById("tbodyKardex");

    const lblInfo = document.getElementById("lblInfoKardex");

    const total = movimientosKardex.length;

    tbody.innerHTML = "";

    if (total === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="6"
                    class="text-center text-muted py-4">

                    No se encontraron movimientos.

                </td>
            </tr>
        `;

        lblInfo.textContent = "Mostrando 0 registros";

        document.getElementById("paginacionKardex").innerHTML = "";

        return;

    }

    const totalPaginas = Math.ceil(
        total / registrosPorPaginaKardex
    );

    paginaActualKardex = Math.max(
        1,
        Math.min(paginaActualKardex, totalPaginas)
    );

    const inicio = (
        paginaActualKardex - 1
    ) * registrosPorPaginaKardex;

    const fin = Math.min(
        inicio + registrosPorPaginaKardex,
        total
    );

    const movimientosPagina = movimientosKardex.slice(
        inicio,
        fin
    );

    movimientosPagina.forEach(movimiento => {

        const tipo = String(
            movimiento.tipoMovimiento || ""
        ).trim().toUpperCase();

        let claseMovimiento = "text-secondary";

        switch (tipo) {

            case "ENTRADA":

                claseMovimiento = "text-success";
                break;

            case "SALIDA":

                claseMovimiento = "text-primary";
                break;

            case "MERMA":

                claseMovimiento = "text-danger";
                break;

        }

        const fila = document.createElement("tr");

        agregarCeldaKardex(
            fila,
            formatearFechaKardex(
                movimiento.fechaMovimiento ||
                movimiento.fechaActualizacion
            )
        );

        agregarCeldaKardex(
            fila,
            movimiento.nombreProducto || "—"
        );

        agregarCeldaKardex(
            fila,
            formatearLoteKardex(movimiento.idInventario)
        );

        agregarCeldaKardex(
            fila,
            tipo,
            `${claseMovimiento} fw-semibold`
        );

        agregarCeldaKardex(
    fila,
    `${formatearCantidadKardex(movimiento.cantidad)} ${movimiento.abreviatura || ""}`.trim()
);

        agregarCeldaKardex(
            fila,
            formatearMonedaKardex(movimiento.costoTotal)
        );

        tbody.appendChild(fila);

    });

    lblInfo.textContent =
        `Mostrando ${inicio + 1} a ${fin} de ${total} registros`;

    generarPaginacionKardex();

}

// CREAR CELDAS DE LA TABLA

function agregarCeldaKardex(fila, contenido, clase = "") {

    const celda = document.createElement("td");

    celda.textContent = contenido;

    if (clase) {

        celda.className = clase;

    }

    fila.appendChild(celda);

}

// GENERAR PAGINACION

function generarPaginacionKardex() {

    const contenedor = document.getElementById(
        "paginacionKardex"
    );

    contenedor.innerHTML = "";

    const totalPaginas = Math.ceil(
        movimientosKardex.length / registrosPorPaginaKardex
    );

    if (totalPaginas === 0) {

        return;

    }

    // BOTON ANTERIOR

    agregarBotonPaginacionKardex(

        "Anterior",

        paginaActualKardex - 1,

        paginaActualKardex === 1

    );

    // NUMEROS DE PAGINA

    for (let pagina = 1; pagina <= totalPaginas; pagina++) {

        agregarBotonPaginacionKardex(

            pagina,

            pagina,

            false,

            pagina === paginaActualKardex

        );

    }

    // BOTON SIGUIENTE

    agregarBotonPaginacionKardex(

        "Siguiente",

        paginaActualKardex + 1,

        paginaActualKardex === totalPaginas

    );

}

// CREAR BOTONES DE PAGINACION

function agregarBotonPaginacionKardex(
    texto,
    pagina,
    deshabilitado = false,
    activo = false
) {

    const contenedor = document.getElementById(
        "paginacionKardex"
    );

    const elemento = document.createElement("li");

    elemento.className = "page-item";

    if (deshabilitado) {

        elemento.classList.add("disabled");

    }

    if (activo) {

        elemento.classList.add("active");

    }

    const boton = document.createElement("button");

    boton.type = "button";

    boton.className = "page-link";

    boton.textContent = texto;

    boton.disabled = deshabilitado;

    if (activo) {

        boton.setAttribute("aria-current", "page");

    }

    boton.addEventListener("click", function () {

        if (deshabilitado || activo) {

            return;

        }

        paginaActualKardex = pagina;

        mostrarPaginaKardex();

    });

    elemento.appendChild(boton);

    contenedor.appendChild(elemento);

}

// FORMATEAR MONEDA

function formatearMonedaKardex(valor) {

    const cantidad = Number(valor || 0);

    return new Intl.NumberFormat("es-MX", {

        style: "currency",

        currency: "MXN",

        minimumFractionDigits: 2,

        maximumFractionDigits: 2

    }).format(cantidad);

}


// FORMATEAR FECHAS

function formatearFechaKardex(valor) {

    if (!valor) {

        return "—";

    }

    const fecha = String(valor).substring(0, 10);

    const partes = fecha.split("-");

    if (partes.length !== 3) {

        return fecha;

    }

    const [anio, mes, dia] = partes;

    return `${dia}/${mes}/${anio}`;

}

// FORMATEAR CANTIDADES

function formatearCantidadKardex(valor) {

    return new Intl.NumberFormat("es-MX", {

        minimumFractionDigits: 0,

        maximumFractionDigits: 3

    }).format(Number(valor || 0));

}

// FORMATEAR FOLIO DEL LOTE

function formatearLoteKardex(idInventario) {

    if (idInventario === null || idInventario === undefined) {

        return "—";

    }

    return "L" + String(idInventario).padStart(3, "0");

}

// MOSTRAR ALERTAS

function mostrarAlertaKardex(mensaje, tipo = "danger") {

    const alerta = document.getElementById("alertaKardex");

    alerta.className = `alert alert-${tipo}`;

    alerta.textContent = mensaje;

}

// OCULTAR ALERTAS

function ocultarAlertaKardex() {

    const alerta = document.getElementById("alertaKardex");

    alerta.className = "alert d-none";

    alerta.textContent = "";

}