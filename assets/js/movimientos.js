
// ==================================================
// NEXORA ERP - MOVIMIENTOS DE INVENTARIO
// ==================================================

const API_MOVIMIENTOS = "http://127.0.0.1:5000/api/movimientos";

// Variables globales del módulo
let productosMovimientos = [];
let lotesMovimientos = [];
let movimientosPaginados = [];

let paginaActualMovimientos = 1;
const registrosPorPaginaMovimientos = 5;

let tipoMovimientoActual = "ENTRADA";
let registrandoMovimiento = false;
let versionSeleccionProducto = 0;
let versionHistorial = 0;

// INICIALIZAR MODULO

document.addEventListener("DOMContentLoaded", async () => {

    const datosGuardados = sessionStorage.getItem("usuarioERP");

    if (!datosGuardados) {
        return;
    }

    const usuario = JSON.parse(datosGuardados);

    if (!validarAccesoModulo(usuario.rol)) {
        return;
    }

    configurarOperacionesRapidas();
    configurarFormularioMovimiento();
    configurarFiltrosMovimientos();
    configurarAccionesMovimientos();

    await Promise.all([
        cargarProductosMovimientos(),
        cargarMovimientos(),
        cargarIndicadoresHoy()
    ]);

});

// CONSULTAR API CON TOKEN JWT

async function consultarAPIMovimientos(
    ruta,
    metodo = "GET",
    datos = null
) {

    const usuario = JSON.parse(
        sessionStorage.getItem("usuarioERP")
    );

    if (!usuario || !usuario.token) {
        throw new Error(
            "No existe una sesión válida. Inicia sesión nuevamente."
        );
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

    const respuesta = await fetch(
        `${API_MOVIMIENTOS}${ruta}`,
        opciones
    );

    const resultado = await respuesta.json();

    if (!respuesta.ok || String(resultado.ban) !== "1") {

        throw new Error(
            resultado.msg ||
            `Error HTTP ${respuesta.status}`
        );

    }

    return resultado;

}

// FUNCIONES AUXILIARES

function obtenerFechaActual() {

    const fecha = new Date();

    const anio = fecha.getFullYear();

    const mes = String(
        fecha.getMonth() + 1
    ).padStart(2, "0");

    const dia = String(
        fecha.getDate()
    ).padStart(2, "0");

    return `${anio}-${mes}-${dia}`;

}


function formatearFechaMovimiento(fecha) {

    if (!fecha) {
        return "—";
    }

    const partes = String(fecha)
        .substring(0, 10)
        .split("-");

    if (partes.length !== 3) {
        return fecha;
    }

    return `${partes[2]}/${partes[1]}/${partes[0]}`;

}


function formatearCantidadMovimiento(valor) {

    if (valor === null || valor === undefined) {
        return "—";
    }

    const numero = Number(valor);

    if (!Number.isFinite(numero)) {
        return "—";
    }

    return numero.toLocaleString("es-MX", {
        maximumFractionDigits: 3
    });

}


function formatearMonedaMovimiento(valor) {

    if (valor === null || valor === undefined) {
        return "—";
    }

    const numero = Number(valor);

    if (!Number.isFinite(numero)) {
        return "—";
    }

    return numero.toLocaleString("es-MX", {
        style: "currency",
        currency: "MXN"
    });

}


function asignarTextoMovimiento(id, valor) {

    const elemento = document.getElementById(id);

    if (elemento) {
        elemento.textContent = valor ?? "—";
    }

}


function obtenerFolioMovimiento(id) {

    return `M${String(id).padStart(3, "0")}`;

}


function obtenerTipoMovimiento() {

    return tipoMovimientoActual;

}

// CARGAR INDICADORES DEL DIA

async function cargarIndicadoresHoy() {

    try {

        const hoy = obtenerFechaActual();

        const parametros = new URLSearchParams({
            fechaInicio: hoy,
            fechaFin: hoy
        });

        const resultado = await consultarAPIMovimientos(
            `/buscar?${parametros.toString()}`
        );

        const movimientos = Array.isArray(resultado.datos)
            ? resultado.datos
            : [];

        const entradas = movimientos.filter(
            movimiento => movimiento.tipoMovimiento === "ENTRADA"
        ).length;

        const salidas = movimientos.filter(
            movimiento => movimiento.tipoMovimiento === "SALIDA"
        ).length;

        const mermas = movimientos.filter(
            movimiento => movimiento.tipoMovimiento === "MERMA"
        ).length;

        asignarTextoMovimiento(
            "lblTotalHoy",
            movimientos.length
        );

        asignarTextoMovimiento(
            "lblEntradasHoy",
            entradas
        );

        asignarTextoMovimiento(
            "lblSalidasHoy",
            salidas
        );

        asignarTextoMovimiento(
            "lblMermasHoy",
            mermas
        );

    } catch (error) {

        console.error(
            "Error al cargar indicadores:",
            error
        );

        asignarTextoMovimiento("lblTotalHoy", "—");
        asignarTextoMovimiento("lblEntradasHoy", "—");
        asignarTextoMovimiento("lblSalidasHoy", "—");
        asignarTextoMovimiento("lblMermasHoy", "—");

        mostrarNotificacionMovimiento(
            error.message,
            "error"
        );

    }

}

// CARGAR PRODUCTOS

async function cargarProductosMovimientos() {

    const combo = document.getElementById("cmbProducto");

    try {

        const resultado = await consultarAPIMovimientos(
            "/productos"
        );

        productosMovimientos = Array.isArray(resultado.datos)
            ? resultado.datos
            : [];

        combo.replaceChildren(
            new Option("Seleccionar producto", "")
        );

        productosMovimientos
            .filter(producto =>
                String(producto.estado).toUpperCase() === "ACTIVO"
            )
            .forEach(producto => {

                const opcion = new Option(
                    producto.nombreProducto,
                    producto.idProducto
                );

                combo.add(opcion);

            });

    } catch (error) {

        productosMovimientos = [];

        combo.replaceChildren(
            new Option("Error al cargar productos", "")
        );

        mostrarNotificacionMovimiento(
            error.message,
            "error"
        );

    }

}

// CONFIGURAR OPERACIONES RAPIDAS

function configurarOperacionesRapidas() {

    document.querySelectorAll(".btnAbrirMovimiento")
        .forEach(boton => {

            boton.addEventListener("click", () => {

                prepararModalMovimiento(
                    boton.dataset.tipo
                );

            });

        });

}

// PREPARAR MODAL DE REGISTRO

function prepararModalMovimiento(tipo) {

    limpiarFormularioMovimiento();

    tipoMovimientoActual = tipo;

    const titulo = document.getElementById(
        "tituloModalMovimiento"
    );

    const encabezado = document.getElementById(
        "encabezadoModalMovimiento"
    );

    const botonRegistrar = document.getElementById(
        "btnRegistrarMovimiento"
    );

    if (tipo === "ENTRADA") {

        document.getElementById("rbEntrada").checked = true;

        titulo.textContent = "Registrar entrada";

        encabezado.style.backgroundColor = "#198754";

        botonRegistrar.className = "btn btn-success";

        botonRegistrar.innerHTML = `
            <i class="bi bi-check-circle me-1"></i>
            Registrar entrada
        `;

    } else if (tipo === "SALIDA") {

        document.getElementById("rbSalida").checked = true;

        titulo.textContent = "Registrar salida FEFO";

        encabezado.style.backgroundColor = "#0d6efd";

        botonRegistrar.className = "btn btn-primary";

        botonRegistrar.innerHTML = `
            <i class="bi bi-check-circle me-1"></i>
            Registrar salida
        `;

    } else if (tipo === "MERMA") {

        document.getElementById("rbMerma").checked = true;

        titulo.textContent = "Registrar merma";

        encabezado.style.backgroundColor = "#997404";

        botonRegistrar.className = "btn btn-warning";

        botonRegistrar.innerHTML = `
            <i class="bi bi-check-circle me-1"></i>
            Registrar merma
        `;

    }

    configurarCamposMovimiento(tipo);

    const usuario = JSON.parse(
        sessionStorage.getItem("usuarioERP")
    );

    document.getElementById(
        "txtEmpleadoResponsable"
    ).value = usuario.nombreCompleto || "Usuario";

    document.getElementById(
        "txtFechaMovimiento"
    ).value = obtenerFechaActual();

}

// MOSTRAR CAMPOS SEGUN EL TIPO DE MOVIMIENTO

function configurarCamposMovimiento(tipo) {

    const esEntrada = tipo === "ENTRADA";
    const esSalida = tipo === "SALIDA";
    const esMerma = tipo === "MERMA";

    configurarCampoMovimiento(
        "campoCostoUnitario",
        "txtCostoUnitario",
        esEntrada
    );

    configurarCampoMovimiento(
        "campoFechaCaducidad",
        "txtFechaCaducidad",
        esEntrada
    );

    configurarCampoMovimiento(
        "campoLote",
        "cmbLote",
        esMerma
    );

    configurarCampoMovimiento(
        "campoCausaMerma",
        "txtCausaMerma",
        esMerma
    );

    document.getElementById("infoSalidaFEFO")
        .classList.toggle("d-none", !esSalida);

}


function configurarCampoMovimiento(
    idContenedor,
    idCampo,
    visible
) {

    const contenedor = document.getElementById(
        idContenedor
    );

    const campo = document.getElementById(
        idCampo
    );

    contenedor.classList.toggle(
        "d-none",
        !visible
    );

    campo.disabled = !visible;

    campo.required = visible;

}

// CONFIGURAR FORMULARIO

function configurarFormularioMovimiento() {

    const formulario = document.getElementById(
        "formMovimiento"
    );

    const comboProducto = document.getElementById(
        "cmbProducto"
    );

    const comboLote = document.getElementById(
        "cmbLote"
    );

    comboProducto.addEventListener(
        "change",
        seleccionarProductoMovimiento
    );

    comboLote.addEventListener(
        "change",
        actualizarCantidadMaximaMerma
    );

    formulario.addEventListener("submit", async evento => {

        evento.preventDefault();

        await registrarMovimiento();

    });

    document.getElementById("modalMovimiento")
        .addEventListener("hidden.bs.modal", () => {

            limpiarFormularioMovimiento();

        });

}

// SELECCIONAR PRODUCTO

async function seleccionarProductoMovimiento() {

    const versionActual = ++versionSeleccionProducto;

    const idProducto = Number(
        document.getElementById("cmbProducto").value
    );

    limpiarInformacionProducto();

    limpiarComboLotes();

    const cantidad = document.getElementById("txtCantidad");

    cantidad.value = "";
    cantidad.removeAttribute("max");

    document.getElementById("txtCostoUnitario").value = "";

    ocultarAlertaRegistroMovimiento();

    if (!idProducto) {
        return;
    }

    const producto = productosMovimientos.find(
        item => Number(item.idProducto) === idProducto
    );

    if (!producto) {
        return;
    }

    asignarTextoMovimiento(
        "lblNombreProducto",
        producto.nombreProducto
    );

    asignarTextoMovimiento(
        "lblTipoProducto",
        producto.tipoProducto
    );

    asignarTextoMovimiento(
        "lblExistencias",
        formatearCantidadMovimiento(producto.existencias)
    );

    asignarTextoMovimiento(
        "lblStockMinimo",
        formatearCantidadMovimiento(producto.stockMinimo)
    );

    asignarTextoMovimiento(
        "lblUnidadMedida",
        producto.nombreUnidad
    );

    asignarTextoMovimiento(
        "lblPrecioVenta",
        formatearMonedaMovimiento(producto.precioVenta)
    );

    document.getElementById("txtUnidad").value =
        producto.abreviatura ||
        producto.nombreUnidad ||
        "";

    if (tipoMovimientoActual === "ENTRADA") {

        document.getElementById("txtCostoUnitario").value =
            producto.costoPromedio ?? "";

    }

    if (tipoMovimientoActual === "SALIDA") {

        cantidad.max = Number(producto.existencias) || 0;

    }

    if (tipoMovimientoActual === "MERMA") {

        await cargarLotesProducto(
            idProducto,
            versionActual
        );

    }

}

// CARGAR LOTES DEL PRODUCTO

async function cargarLotesProducto(
    idProducto,
    versionActual
) {

    const combo = document.getElementById("cmbLote");

    combo.replaceChildren(
        new Option("Cargando lotes...", "")
    );

    try {

        const resultado = await consultarAPIMovimientos(
            "/lotes"
        );

        if (versionActual !== versionSeleccionProducto) {
            return;
        }

        const lotes = Array.isArray(resultado.datos)
            ? resultado.datos
            : [];

        // Filtrar únicamente los lotes del producto
        // seleccionado que tengan existencias disponibles.

        lotesMovimientos = lotes.filter(lote => {

            return Number(lote.idProducto) === idProducto &&
                obtenerCantidadDisponibleLote(lote) > 0;

        });

        combo.replaceChildren(
            new Option("Seleccionar lote", "")
        );

        lotesMovimientos.forEach(lote => {

            const id = obtenerIdLote(lote);

            if (!id) {
                return;
            }

            const disponible = obtenerCantidadDisponibleLote(
                lote
            );

            const caducidad = formatearFechaMovimiento(
                lote.fechaCaducidad
            );

            combo.add(new Option(
                `Lote ${id} | Disponible: ${disponible} | Caducidad: ${caducidad}`,
                id
            ));

        });

        if (combo.options.length === 1) {

            combo.replaceChildren(
                new Option("No existen lotes disponibles", "")
            );

        }

    } catch (error) {

        if (versionActual !== versionSeleccionProducto) {
            return;
        }

        limpiarComboLotes();

        mostrarAlertaRegistroMovimiento(
            error.message
        );

    }

}

// OBTENER DATOS DEL LOTE

function obtenerIdLote(lote) {

    return lote.idInventario ??
        lote.idinventario ??
        null;

}


function obtenerCantidadDisponibleLote(lote) {

    const cantidad = Number(
        lote.cantidadDisponible ??
        lote.cantidadActual ??
        lote.existencias ??
        0
    );

    return Number.isFinite(cantidad)
        ? cantidad
        : 0;

}


function actualizarCantidadMaximaMerma() {

    const idLote = Number(
        document.getElementById("cmbLote").value
    );

    const lote = lotesMovimientos.find(
        item => Number(obtenerIdLote(item)) === idLote
    );

    const campoCantidad = document.getElementById(
        "txtCantidad"
    );

    campoCantidad.value = "";

    campoCantidad.removeAttribute("max");

    if (lote) {

        campoCantidad.max = obtenerCantidadDisponibleLote(
            lote
        );

    }

}

// LIMPIAR INFORMACION DEL PRODUCTO

function limpiarInformacionProducto() {

    asignarTextoMovimiento(
        "lblNombreProducto",
        "Información del producto"
    );

    asignarTextoMovimiento("lblTipoProducto", "—");
    asignarTextoMovimiento("lblExistencias", "—");
    asignarTextoMovimiento("lblStockMinimo", "—");
    asignarTextoMovimiento("lblUnidadMedida", "—");
    asignarTextoMovimiento("lblPrecioVenta", "—");

    document.getElementById("txtUnidad").value = "";

}


function limpiarComboLotes() {

    lotesMovimientos = [];

    document.getElementById("cmbLote")
        .replaceChildren(
            new Option("Seleccionar lote", "")
        );

}


function limpiarFormularioMovimiento() {

    versionSeleccionProducto++;

    document.getElementById("formMovimiento").reset();

    document.getElementById("txtCantidad")
        .removeAttribute("max");

    limpiarInformacionProducto();

    limpiarComboLotes();

    ocultarAlertaRegistroMovimiento();

}

// REGISTRAR MOVIMIENTO

async function registrarMovimiento() {

    if (registrandoMovimiento) {
        return;
    }

    ocultarAlertaRegistroMovimiento();

    const formulario = document.getElementById(
        "formMovimiento"
    );

    if (!formulario.reportValidity()) {
        return;
    }

    const tipo = obtenerTipoMovimiento();

    const idProducto = Number(
        document.getElementById("cmbProducto").value
    );

    const cantidad = Number(
        document.getElementById("txtCantidad").value
    );

    if (!idProducto) {

        mostrarAlertaRegistroMovimiento(
            "Selecciona un producto."
        );

        return;

    }

    if (!Number.isFinite(cantidad) || cantidad <= 0) {

        mostrarAlertaRegistroMovimiento(
            "La cantidad debe ser mayor que cero."
        );

        return;

    }

    let datos = {

        tipoMovimiento: tipo,
        idProducto: idProducto,
        cantidad: cantidad

    };

    // ENTRADA

    if (tipo === "ENTRADA") {

        const costoUnitario = Number(
            document.getElementById("txtCostoUnitario").value
        );

        const fechaCaducidad = document.getElementById(
            "txtFechaCaducidad"
        ).value;

        if (!Number.isFinite(costoUnitario) ||
            costoUnitario <= 0) {

            mostrarAlertaRegistroMovimiento(
                "Ingresa un costo unitario válido."
            );

            return;

        }

        if (!fechaCaducidad) {

            mostrarAlertaRegistroMovimiento(
                "Selecciona la fecha de caducidad."
            );

            return;

        }

        datos.costoUnitario = costoUnitario;

        datos.fechaCaducidad = fechaCaducidad;

    }

    // SALIDA FEFO

    if (tipo === "SALIDA") {

        const producto = productosMovimientos.find(
            item => Number(item.idProducto) === idProducto
        );

        if (!producto ||
            cantidad > Number(producto.existencias)) {

            mostrarAlertaRegistroMovimiento(
                "La cantidad supera las existencias disponibles."
            );

            return;

        }

    }

    // MERMA

    if (tipo === "MERMA") {

        const idInventario = Number(
            document.getElementById("cmbLote").value
        );

        const causaMerma = document.getElementById(
            "txtCausaMerma"
        ).value.trim();

        if (!idInventario) {

            mostrarAlertaRegistroMovimiento(
                "Selecciona el lote afectado."
            );

            return;

        }

        if (!causaMerma || causaMerma.length > 100) {

            mostrarAlertaRegistroMovimiento(
                "Ingresa una causa de merma válida."
            );

            return;

        }

        const lote = lotesMovimientos.find(
            item => Number(obtenerIdLote(item)) === idInventario
        );

        if (!lote ||
            cantidad > obtenerCantidadDisponibleLote(lote)) {

            mostrarAlertaRegistroMovimiento(
                "La cantidad supera las existencias del lote."
            );

            return;

        }

        datos = {

            tipoMovimiento: tipo,
            idInventario: idInventario,
            cantidad: cantidad,
            causaMerma: causaMerma

        };

    }

    // ENVIAR DATOS A LA API

    const boton = document.getElementById(
        "btnRegistrarMovimiento"
    );

    const contenidoOriginal = boton.innerHTML;

    registrandoMovimiento = true;

    boton.disabled = true;

    boton.innerHTML = `
        <span class="spinner-border spinner-border-sm me-2"></span>
        Registrando...
    `;

    const controlesModal = document.querySelectorAll(
        "#modalMovimiento input, " +
        "#modalMovimiento select, " +
        "#modalMovimiento textarea, " +
        "#modalMovimiento [data-bs-dismiss]"
    );

    const estadosControles = Array.from(controlesModal)
        .map(control => ({
            control,
            disabled: control.disabled
        }));

    controlesModal.forEach(control => {
        control.disabled = true;
    });

    try {

        const resultado = await consultarAPIMovimientos(
            "/registrar",
            "POST",
            datos
        );

        const modal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalMovimiento")
        );

        modal.hide();

        mostrarNotificacionMovimiento(
            resultado.msg,
            "exito"
        );

        // Actualizar productos, historial e indicadores

        await Promise.all([
            cargarProductosMovimientos(),
            cargarMovimientos(),
            cargarIndicadoresHoy()
        ]);

    } catch (error) {

        mostrarAlertaRegistroMovimiento(
            error.message
        );

    } finally {

        registrandoMovimiento = false;

        boton.disabled = false;

        boton.innerHTML = contenidoOriginal;

        estadosControles.forEach(item => {

            item.control.disabled = item.disabled;

        });

    }

}

// CONFIGURAR FILTROS

function configurarFiltrosMovimientos() {

    const formulario = document.getElementById(
        "formFiltrosMovimientos"
    );

    formulario.addEventListener("submit", evento => {

        evento.preventDefault();

        cargarMovimientos();

    });

    formulario.addEventListener("reset", () => {

        // Esperar a que el formulario limpie los campos

        setTimeout(() => {

            cargarMovimientos();

        }, 0);

    });

}

// OBTENER FILTROS DE BUSQUEDA

function obtenerFiltrosMovimientos() {

    return {

        q: document.getElementById(
            "txtBuscarMovimiento"
        ).value.trim(),

        tipo: document.getElementById(
            "cmbFiltroTipo"
        ).value,

        fechaInicio: document.getElementById(
            "txtFechaInicio"
        ).value,

        fechaFin: document.getElementById(
            "txtFechaFin"
        ).value

    };

}

// CARGAR HISTORIAL DE MOVIMIENTOS

async function cargarMovimientos() {

    const filtros = obtenerFiltrosMovimientos();

    if (filtros.fechaInicio &&
        filtros.fechaFin &&
        filtros.fechaInicio > filtros.fechaFin) {

        mostrarNotificacionMovimiento(
            "La fecha inicial no puede ser mayor que la fecha final.",
            "advertencia"
        );

        return;

    }

    const versionActual = ++versionHistorial;

    movimientosPaginados = [];

    paginaActualMovimientos = 1;

    document.getElementById(
        "paginacionMovimientos"
    ).replaceChildren();

    mostrarMensajeTablaMovimientos(
        "Cargando movimientos..."
    );

    asignarTextoMovimiento(
        "lblInfoMovimientos",
        "Cargando registros..."
    );

    try {

        const parametros = new URLSearchParams();

        Object.entries(filtros).forEach(([clave, valor]) => {

            if (valor) {
                parametros.append(clave, valor);
            }

        });

        const resultado = await consultarAPIMovimientos(
            `/buscar?${parametros.toString()}`
        );

        if (versionActual !== versionHistorial) {
            return;
        }

        movimientosPaginados = Array.isArray(resultado.datos)
            ? resultado.datos
            : [];

        // Mostrar primero los movimientos recientes

        movimientosPaginados.sort((a, b) => {

            return Number(b.idMovimientoInventario) -
                Number(a.idMovimientoInventario);

        });

        mostrarPaginaMovimientos();

    } catch (error) {

        if (versionActual !== versionHistorial) {
            return;
        }

        movimientosPaginados = [];

        mostrarMensajeTablaMovimientos(
            error.message,
            true
        );

        asignarTextoMovimiento(
            "lblInfoMovimientos",
            "Mostrando 0 registros"
        );

    }

}

// MOSTRAR MENSAJES EN LA TABLA

function mostrarMensajeTablaMovimientos(
    mensaje,
    esError = false
) {

    const tbody = document.getElementById(
        "tbodyMovimientos"
    );

    const fila = document.createElement("tr");

    const celda = document.createElement("td");

    celda.colSpan = 9;

    celda.className = esError
        ? "text-center text-danger py-4"
        : "text-center text-muted py-4";

    celda.textContent = mensaje;

    fila.appendChild(celda);

    tbody.replaceChildren(fila);

}

// MOSTRAR PAGINA DE MOVIMIENTOS

function mostrarPaginaMovimientos() {

    const tbody = document.getElementById(
        "tbodyMovimientos"
    );

    const total = movimientosPaginados.length;

    tbody.replaceChildren();

    if (total === 0) {

        mostrarMensajeTablaMovimientos(
            "No se encontraron movimientos."
        );

        asignarTextoMovimiento(
            "lblInfoMovimientos",
            "Mostrando 0 registros"
        );

        document.getElementById(
            "paginacionMovimientos"
        ).replaceChildren();

        return;

    }

    const totalPaginas = Math.ceil(
        total / registrosPorPaginaMovimientos
    );

    paginaActualMovimientos = Math.min(
        Math.max(paginaActualMovimientos, 1),
        totalPaginas
    );

    const inicio = (
        paginaActualMovimientos - 1
    ) * registrosPorPaginaMovimientos;

    const fin = Math.min(
        inicio + registrosPorPaginaMovimientos,
        total
    );

    const registros = movimientosPaginados.slice(
        inicio,
        fin
    );

    registros.forEach(movimiento => {

        const fila = crearFilaMovimiento(
            movimiento
        );

        tbody.appendChild(fila);

    });

    asignarTextoMovimiento(
        "lblInfoMovimientos",
        `Mostrando ${inicio + 1} a ${fin} de ${total} registros`
    );

    generarPaginacionMovimientos();

}

// CREAR FILA DE MOVIMIENTO

function crearFilaMovimiento(movimiento) {

    const fila = document.createElement("tr");

    const unidad = movimiento.abreviatura || "";

    const folio = obtenerFolioMovimiento(
        movimiento.idMovimientoInventario
    );

    const fecha = formatearFechaMovimiento(
        movimiento.fechaMovimiento
    );

    const hora = movimiento.horaMovimiento || "";

    agregarCeldaMovimiento(
        fila,
        folio,
        "fw-semibold text-nowrap"
    );

    agregarCeldaMovimiento(
        fila,
        `${fecha} ${hora}`,
        "text-nowrap"
    );

    agregarCeldaMovimiento(
        fila,
        movimiento.nombreProducto
    );


    // Tipo de movimiento

    const celdaTipo = document.createElement("td");

    const etiqueta = document.createElement("span");

    etiqueta.className = obtenerClaseTipoMovimiento(
        movimiento.tipoMovimiento
    );

    etiqueta.textContent = movimiento.tipoMovimiento;

    celdaTipo.appendChild(etiqueta);

    fila.appendChild(celdaTipo);


    // Cantidad

    agregarCeldaMovimiento(
        fila,
        `${formatearCantidadMovimiento(movimiento.cantidad)} ${unidad}`,
        "text-nowrap"
    );


    // Stock anterior

    agregarCeldaMovimiento(
        fila,
        formatearCantidadMovimiento(
            movimiento.stockAnterior
        )
    );


    // Stock posterior

    agregarCeldaMovimiento(
        fila,
        formatearCantidadMovimiento(
            movimiento.stockPosterior
        ),
        "fw-semibold"
    );


    // Responsable

    agregarCeldaMovimiento(
        fila,
        movimiento.nombreEmpleado
    );


    // Boton de detalle

    const celdaAccion = document.createElement("td");

    celdaAccion.className = "text-center";

    const boton = document.createElement("button");

    boton.type = "button";

    boton.className = "btn btn-sm btn-outline-primary";

    boton.dataset.accion = "ver";

    boton.dataset.id = movimiento.idMovimientoInventario;

    boton.title = "Consultar detalle";

    boton.setAttribute(
        "aria-label",
        "Consultar detalle del movimiento"
    );

    boton.innerHTML = `<i class="bi bi-eye"></i>`;

    celdaAccion.appendChild(boton);

    fila.appendChild(celdaAccion);

    return fila;

}

// CREAR CELDAS

function agregarCeldaMovimiento(
    fila,
    valor,
    clase = ""
) {

    const celda = document.createElement("td");

    celda.textContent = valor ?? "—";

    celda.className = clase;

    fila.appendChild(celda);

}


// COLORES POR TIPO DE MOVIMIENTO

function obtenerClaseTipoMovimiento(tipo) {

    switch (tipo) {

        case "ENTRADA":

            return "badge bg-success-subtle text-success";

        case "SALIDA":

            return "badge bg-primary-subtle text-primary";

        case "MERMA":

            return "badge bg-warning-subtle text-warning-emphasis";

        default:

            return "badge text-bg-secondary";

    }

}


// PAGINACION

function generarPaginacionMovimientos() {

    const paginacion = document.getElementById(
        "paginacionMovimientos"
    );

    paginacion.replaceChildren();

    const totalPaginas = Math.ceil(
        movimientosPaginados.length /
        registrosPorPaginaMovimientos
    );

    if (totalPaginas <= 1) {
        return;
    }

    agregarBotonPaginacionMovimiento(
        "Anterior",
        paginaActualMovimientos - 1,
        paginaActualMovimientos === 1
    );

    for (let pagina = 1; pagina <= totalPaginas; pagina++) {

        agregarBotonPaginacionMovimiento(
            pagina,
            pagina,
            false,
            pagina === paginaActualMovimientos
        );

    }

    agregarBotonPaginacionMovimiento(
        "Siguiente",
        paginaActualMovimientos + 1,
        paginaActualMovimientos === totalPaginas
    );

}


function agregarBotonPaginacionMovimiento(
    texto,
    pagina,
    deshabilitado = false,
    activo = false
) {

    const paginacion = document.getElementById(
        "paginacionMovimientos"
    );

    const elemento = document.createElement("li");

    elemento.className = "page-item";

    if (deshabilitado) {

        elemento.classList.add("disabled");

    }

    if (activo) {

        elemento.classList.add("active");

        elemento.setAttribute("aria-current", "page");

    }

    const boton = document.createElement("button");

    boton.type = "button";

    boton.className = "page-link";

    boton.textContent = texto;

    boton.disabled = deshabilitado;

    boton.addEventListener("click", () => {

        if (deshabilitado || activo) {
            return;
        }

        paginaActualMovimientos = pagina;

        mostrarPaginaMovimientos();

    });

    elemento.appendChild(boton);

    paginacion.appendChild(elemento);

}

// ACCIONES DEL HISTORIAL

function configurarAccionesMovimientos() {

    const tbody = document.getElementById(
        "tbodyMovimientos"
    );

    tbody.addEventListener("click", evento => {

        const boton = evento.target.closest(
            "button[data-accion]"
        );

        if (!boton) {
            return;
        }

        const id = Number(boton.dataset.id);

        if (boton.dataset.accion === "ver") {

            mostrarDetalleMovimiento(id);

        }

    });

}

// CONSULTAR DETALLE DEL MOVIMIENTO

function mostrarDetalleMovimiento(id) {

    const movimiento = movimientosPaginados.find(
        item => Number(item.idMovimientoInventario) === id
    );

    if (!movimiento) {

        mostrarNotificacionMovimiento(
            "No se encontró el movimiento.",
            "error"
        );

        return;

    }

    const contenedor = document.getElementById(
        "detalleMovimiento"
    );

    contenedor.replaceChildren();

    const unidad = movimiento.abreviatura || "";

    const datos = [

        [
            "Folio",
            obtenerFolioMovimiento(
                movimiento.idMovimientoInventario
            )
        ],

        [
            "Tipo de movimiento",
            movimiento.tipoMovimiento
        ],

        [
            "Producto",
            movimiento.nombreProducto
        ],

        [
            "Lote",
            movimiento.idInventario
        ],

        [
            "Fecha",
            formatearFechaMovimiento(
                movimiento.fechaMovimiento
            )
        ],

        [
            "Hora",
            movimiento.horaMovimiento
        ],

        [
            "Cantidad",
            `${formatearCantidadMovimiento(movimiento.cantidad)} ${unidad}`
        ],

        [
            "Unidad de medida",
            movimiento.nombreUnidad
        ],

        [
            "Stock anterior",
            formatearCantidadMovimiento(
                movimiento.stockAnterior
            )
        ],

        [
            "Stock posterior",
            formatearCantidadMovimiento(
                movimiento.stockPosterior
            )
        ],

        [
            "Costo aplicado",
            formatearMonedaMovimiento(
                movimiento.costoAplicado
            )
        ],

        [
            "Costo total",
            formatearMonedaMovimiento(
                movimiento.costoTotal
            )
        ],

        [
            "Fecha de caducidad",
            formatearFechaMovimiento(
                movimiento.fechaCaducidad
            )
        ],

        [
            "Origen del inventario",
            movimiento.origenInventario
        ],

        [
            "Empleado responsable",
            movimiento.nombreEmpleado
        ]

    ];

    if (movimiento.tipoMovimiento === "MERMA") {

        datos.push([
            "Causa de merma",
            movimiento.causaMerma
        ]);

    }

    datos.forEach(([etiqueta, valor]) => {

        const termino = document.createElement("dt");

        termino.className = "col-sm-5 mb-2";

        termino.textContent = etiqueta;

        const descripcion = document.createElement("dd");

        descripcion.className = "col-sm-7 mb-2";

        descripcion.textContent = valor ?? "—";

        contenedor.appendChild(termino);

        contenedor.appendChild(descripcion);

    });

    const modal = bootstrap.Modal.getOrCreateInstance(
        document.getElementById(
            "modalDetalleMovimiento"
        )
    );

    modal.show();

}

// ALERTAS DEL FORMULARIO

function mostrarAlertaRegistroMovimiento(mensaje) {

    const alerta = document.getElementById(
        "alertaRegistroMovimiento"
    );

    alerta.className = "alert alert-danger";

    alerta.textContent = mensaje;

}


function ocultarAlertaRegistroMovimiento() {

    const alerta = document.getElementById(
        "alertaRegistroMovimiento"
    );

    alerta.className = "alert d-none";

    alerta.textContent = "";

}

// NOTIFICACIONES TOAST

function mostrarNotificacionMovimiento(
    mensaje,
    tipo = "exito"
) {

    const contenedor = document.getElementById(
        "contenedorNotificaciones"
    );

    const configuraciones = {

        exito: {

            titulo: "Operación exitosa",
            icono: "bi-check-circle-fill",
            color: "#198754"

        },

        error: {

            titulo: "Error",
            icono: "bi-x-circle-fill",
            color: "#dc3545"

        },

        advertencia: {

            titulo: "Advertencia",
            icono: "bi-exclamation-triangle-fill",
            color: "#997404"

        },

        informacion: {

            titulo: "Información",
            icono: "bi-info-circle-fill",
            color: "#0d6efd"

        }

    };

    const configuracion = configuraciones[tipo] ||
        configuraciones.informacion;

    const elemento = document.createElement("div");

    elemento.className = "toast toast-nexora shadow";

    elemento.setAttribute("role", "alert");

    elemento.setAttribute("aria-live", "assertive");

    elemento.setAttribute("aria-atomic", "true");

    elemento.style.borderTop =
        `4px solid ${configuracion.color}`;

    elemento.innerHTML = `
        <div class="toast-header">

            <i class="bi ${configuracion.icono} me-2"
                style="color: ${configuracion.color};">
            </i>

            <strong class="me-auto"></strong>

            <button type="button"
                class="btn-close"
                data-bs-dismiss="toast"
                aria-label="Cerrar">
            </button>

        </div>

        <div class="toast-body"></div>
    `;

    elemento.querySelector("strong").textContent =
        configuracion.titulo;

    elemento.querySelector(".toast-body").textContent =
        mensaje;

    contenedor.appendChild(elemento);

    const toast = new bootstrap.Toast(elemento, {

        autohide: true,

        delay: 5000

    });

    elemento.addEventListener("hidden.bs.toast", () => {

        toast.dispose();

        elemento.remove();

    });

    toast.show();

}
