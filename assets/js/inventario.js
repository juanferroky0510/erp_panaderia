
// NEXORA ERP - MODULO DE INVENTARIO

const API_INVENTARIO =
    "http://127.0.0.1:5000/api/inventario";

let productosPaginados = [];
let lotesPaginados = [];

let paginaActualProductos = 1;
let paginaActualInventario = 1;

const registrosPorPaginaInventario = 5;

// INICIALIZACION DEL MODULO

document.addEventListener("DOMContentLoaded", async () => {

    configurarModalEntrada();
    configurarFormularioEntrada();

    configurarModalSalida();
    configurarFormularioSalida();

    configurarModalMerma();
    configurarFormularioMerma();

    const usuario = JSON.parse(
        sessionStorage.getItem("usuarioERP")
    );

    if (!usuario || !usuario.token) {

        window.location.href = "index.html";
        return;

    }

    const rol = String(usuario.rol || "")
        .trim()
        .toLowerCase();

    if (!["administrador", "almacenista"].includes(rol)) {

        document.getElementById(
            "contenidoInventario"
        ).hidden = true;

        const modal = document.getElementById(
            "modalAccesoDenegado"
        );

        if (modal) {

            bootstrap.Modal.getOrCreateInstance(modal).show();

            document.getElementById(
                "btnVolverInicio"
            ).onclick = () => {

                window.location.href = "inicio.html";

            };

        } else {

            window.location.href = "inicio.html";

        }

        return;

    }

    configurarBuscadorProductos();
    configurarAccionesProductos();
    configurarFormularioProducto();
    configurarBotonBajaProducto();

    await Promise.all([
        cargarUnidadesMedida(),
        cargarProductos(),
        cargarInventario()
    ]);

});

// CONSUMIR API CON TOKEN JWT

async function consultarAPIInventario(
    ruta,
    metodo = "GET",
    datos = null
) {

    const usuario = JSON.parse(
        sessionStorage.getItem("usuarioERP")
    );

    if (!usuario || !usuario.token) {

        throw new Error("No existe una sesión válida.");

    }

    const opciones = {

        method: metodo,

        headers: {

            "Authorization": `Bearer ${usuario.token}`

        }

    };

    if (datos !== null) {

        opciones.headers["Content-Type"] =
            "application/json";

        opciones.body = JSON.stringify(datos);

    }

    const respuesta = await fetch(
        API_INVENTARIO + ruta,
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

// MOSTRAR ALERTAS

function mostrarAlertaInventario(mensaje, tipo = "danger") {

    const alerta = document.getElementById(
        "alertaInventario"
    );

    alerta.className = `alert alert-${tipo}`;

    alerta.textContent = mensaje;

}

// PROTEGER TEXTO MOSTRADO EN LAS TABLAS

function escaparHTMLInventario(valor) {

    return String(valor ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

}

// FORMATEAR CANTIDADES

function formatearCantidadInventario(valor) {

    return Number(valor || 0).toLocaleString("es-MX", {

        maximumFractionDigits: 3

    });

}

// FORMATEAR MONEDA

function formatearMonedaInventario(valor) {

    return Number(valor || 0).toLocaleString("es-MX", {

        style: "currency",
        currency: "MXN"

    });

}

// FORMATEAR FECHAS

function formatearFechaInventario(valor) {

    if (!valor) return "—";

    const texto = String(valor);

    const coincidencia = texto.match(
        /^(\d{4})-(\d{2})-(\d{2})/
    );

    if (coincidencia) {

        return `${coincidencia[3]}/${coincidencia[2]}/${coincidencia[1]}`;

    }

    const fecha = new Date(valor);

    if (Number.isNaN(fecha.getTime())) {

        return texto;

    }

    return fecha.toLocaleDateString("es-MX", {

        timeZone: "UTC"

    });

}

// CARGAR UNIDADES DE MEDIDA

async function cargarUnidadesMedida() {

    const combo = document.getElementById(
        "cmbUnidadMedida"
    );

    try {

        const resultado = await consultarAPIInventario(
            "/unidades-medida"
        );

        combo.innerHTML =
            '<option value="">Seleccionar...</option>';

        resultado.datos.forEach(unidad => {

            const opcion = document.createElement("option");

            opcion.value = unidad.idUnidadMedida;

            opcion.textContent =
                `${unidad.nombreUnidad} (${unidad.abreviatura})`;

            combo.appendChild(opcion);

        });

    } catch (error) {

        mostrarAlertaInventario(

            "Error al cargar unidades de medida: " +
            error.message

        );

    }

}

// CARGAR PRODUCTOS

async function cargarProductos(busqueda = "") {

    const tbody = document.getElementById(
        "tbodyProductos"
    );

    productosPaginados = [];
    paginaActualProductos = 1;

    document.getElementById(
        "paginacionProductos"
    ).innerHTML = "";

    tbody.innerHTML = `
        <tr>
            <td colspan="8" class="text-center py-4">
                Cargando productos...
            </td>
        </tr>
    `;

    try {

        const resultado = await consultarAPIInventario(

            "/productos/buscar?q=" +
            encodeURIComponent(busqueda)

        );

        productosPaginados = resultado.datos || [];

        mostrarPaginaProductos();

    } catch (error) {

        tbody.innerHTML = `
            <tr>
                <td colspan="8"
                    class="text-center text-danger py-4">
                    ${escaparHTMLInventario(error.message)}
                </td>
            </tr>
        `;

        document.getElementById(
            "lblInfoProductos"
        ).textContent = "Mostrando 0 registros";

    }

}

// MOSTRAR PRODUCTOS PAGINADOS

function mostrarPaginaProductos() {

    const tbody = document.getElementById(
        "tbodyProductos"
    );

    const informacion = document.getElementById(
        "lblInfoProductos"
    );

    const total = productosPaginados.length;

    if (total === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="8"
                    class="text-center text-muted py-4">
                    No se encontraron productos.
                </td>
            </tr>
        `;

        informacion.textContent = "Mostrando 0 registros";

        document.getElementById(
            "paginacionProductos"
        ).innerHTML = "";

        return;

    }

    const inicio =
        (paginaActualProductos - 1) *
        registrosPorPaginaInventario;

    const fin = Math.min(
        inicio + registrosPorPaginaInventario,
        total
    );

    const productos = productosPaginados.slice(
        inicio,
        fin
    );

    tbody.innerHTML = productos.map(producto => {

        const activo =
            String(producto.estado).toUpperCase() === "ACTIVO";

        const colorStock =

            producto.estadoStock === "SIN EXISTENCIAS"
                ? "text-danger"
                : producto.estadoStock === "STOCK BAJO"
                    ? "text-warning"
                    : "text-success";

        return `
            <tr>

                <td>
                    ${escaparHTMLInventario(producto.folioProducto)}
                </td>

                <td>
                    ${escaparHTMLInventario(producto.nombreProducto)}
                </td>

                <td>
                    ${escaparHTMLInventario(producto.tipoProducto)}
                </td>

                <td>
                    ${escaparHTMLInventario(producto.abreviatura)}
                </td>

                <td class="${colorStock} fw-semibold">
                    ${formatearCantidadInventario(producto.existencias)}
                </td>

                <td>
                    ${formatearMonedaInventario(producto.precioVenta)}
                </td>

                <td>
                    <span class="${activo
                        ? "text-success"
                        : "text-danger"} fw-semibold">

                        ${escaparHTMLInventario(producto.estado)}

                    </span>
                </td>

                <td>

                    <div class="d-flex gap-1">

                        <button type="button"
                            class="btn btn-sm btn-outline-primary"
                            title="Ver producto"
                            data-accion="ver"
                            data-id="${Number(producto.idProducto)}">

                            <i class="bi bi-eye"></i>

                        </button>

                        <button type="button"
                            class="btn btn-sm btn-outline-secondary"
                            title="Editar producto"
                            data-accion="editar"
                            data-id="${Number(producto.idProducto)}"
                            ${activo ? "" : "disabled"}>

                            <i class="bi bi-pencil-square"></i>

                        </button>

                        <button type="button"
                            class="btn btn-sm btn-outline-danger"
                            title="Dar de baja"
                            data-accion="baja"
                            data-id="${Number(producto.idProducto)}"
                            ${activo ? "" : "disabled"}>

                            <i class="bi bi-trash"></i>

                        </button>

                    </div>

                </td>

            </tr>
        `;

    }).join("");

    informacion.textContent =
        `Mostrando ${inicio + 1} a ${fin} de ${total} registros`;

    generarPaginacionInventario(

        "paginacionProductos",
        total,
        paginaActualProductos,

        pagina => {

            paginaActualProductos = pagina;
            mostrarPaginaProductos();

        }

    );

}

// CARGAR INVENTARIO POR LOTES

async function cargarInventario() {

    const tbody = document.getElementById(
        "tbodyInventario"
    );

    lotesPaginados = [];
    paginaActualInventario = 1;

    document.getElementById(
        "paginacionInventario"
    ).innerHTML = "";

    tbody.innerHTML = `
        <tr>
            <td colspan="8" class="text-center py-4">
                Cargando inventario...
            </td>
        </tr>
    `;

    try {

        const resultado = await consultarAPIInventario(
            "/lotes"
        );

        lotesPaginados = resultado.datos || [];

        mostrarPaginaInventario();

    } catch (error) {

        tbody.innerHTML = `
            <tr>
                <td colspan="8"
                    class="text-center text-danger py-4">
                    ${escaparHTMLInventario(error.message)}
                </td>
            </tr>
        `;

        document.getElementById(
            "lblInfoInventario"
        ).textContent = "Mostrando 0 registros";

    }

}

// MOSTRAR INVENTARIO PAGINADO

function mostrarPaginaInventario() {

    const tbody = document.getElementById(
        "tbodyInventario"
    );

    const informacion = document.getElementById(
        "lblInfoInventario"
    );

    const total = lotesPaginados.length;

    if (total === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="8"
                    class="text-center text-muted py-4">
                    No se encontraron lotes registrados.
                </td>
            </tr>
        `;

        informacion.textContent = "Mostrando 0 registros";

        document.getElementById(
            "paginacionInventario"
        ).innerHTML = "";

        return;

    }

    const inicio =
        (paginaActualInventario - 1) *
        registrosPorPaginaInventario;

    const fin = Math.min(

        inicio + registrosPorPaginaInventario,
        total

    );

    const lotes = lotesPaginados.slice(inicio, fin);

    tbody.innerHTML = lotes.map(lote => {

        let colorEstado = "text-secondary";

        switch (lote.estadoLote) {

            case "DISPONIBLE":

                colorEstado = "text-success";
                break;

            case "POR CADUCAR":

                colorEstado = "text-warning";
                break;

            case "CADUCADO":

                colorEstado = "text-danger";
                break;

            case "AGOTADO":

                colorEstado = "text-secondary";
                break;

        }

        return `
            <tr>

                <td>
                    L${String(Number(lote.idInventario))
                        .padStart(3, "0")}
                </td>

                <td>
                    ${escaparHTMLInventario(lote.nombreProducto)}
                </td>

                <td>
                    ${escaparHTMLInventario(
                        formatearFechaInventario(lote.fechaIngreso)
                    )}
                </td>

                <td>
                    ${escaparHTMLInventario(
                        formatearFechaInventario(lote.fechaCaducidad)
                    )}
                </td>

                <td>
                    ${formatearCantidadInventario(lote.cantidadInicial)}
                    ${escaparHTMLInventario(lote.abreviatura)}
                </td>

                <td>
                    ${formatearCantidadInventario(lote.cantidadDisponible)}
                    ${escaparHTMLInventario(lote.abreviatura)}
                </td>

                <td>
                    ${formatearMonedaInventario(lote.costoUnitario)}
                </td>

                <td class="${colorEstado} fw-semibold">
                    ${escaparHTMLInventario(lote.estadoLote)}
                </td>

            </tr>
        `;

    }).join("");

    informacion.textContent =
        `Mostrando ${inicio + 1} a ${fin} de ${total} registros`;

    generarPaginacionInventario(

        "paginacionInventario",
        total,
        paginaActualInventario,

        pagina => {

            paginaActualInventario = pagina;
            mostrarPaginaInventario();

        }

    );

}

// GENERAR PAGINACION

function generarPaginacionInventario(
    idContenedor,
    total,
    paginaActual,
    cambiarPagina
) {

    const contenedor = document.getElementById(
        idContenedor
    );

    contenedor.innerHTML = "";

    const totalPaginas = Math.ceil(
        total / registrosPorPaginaInventario
    );

    if (totalPaginas === 0) return;

    function agregarBoton(
        texto,
        pagina,
        deshabilitado = false,
        activo = false
    ) {

        const li = document.createElement("li");

        li.className = "page-item";

        if (deshabilitado) li.classList.add("disabled");

        if (activo) li.classList.add("active");

        const boton = document.createElement("button");

        boton.type = "button";

        boton.className = "page-link";

        boton.textContent = texto;

        boton.disabled = deshabilitado;

        if (activo) {

            boton.setAttribute("aria-current", "page");

        }

        boton.addEventListener("click", () => {

            if (!deshabilitado && !activo) {

                cambiarPagina(pagina);

            }

        });

        li.appendChild(boton);

        contenedor.appendChild(li);

    }

    agregarBoton(
        "Anterior",
        paginaActual - 1,
        paginaActual === 1
    );

    for (let i = 1; i <= totalPaginas; i++) {

        agregarBoton(

            i,
            i,
            false,
            i === paginaActual

        );

    }

    agregarBoton(
        "Siguiente",
        paginaActual + 1,
        paginaActual === totalPaginas
    );

}

// CONFIGURAR BUSCADOR DE PRODUCTOS

function configurarBuscadorProductos() {

    const buscador = document.getElementById(
        "txtBuscarProducto"
    );

    const botonBuscar = document.getElementById(
        "btnBuscarProducto"
    );

    const botonLimpiar = document.getElementById(
        "btnLimpiarBusquedaProducto"
    );

    botonBuscar.addEventListener("click", () => {

        cargarProductos(buscador.value.trim());

    });

    buscador.addEventListener("keydown", evento => {

        if (evento.key === "Enter") {

            evento.preventDefault();

            cargarProductos(buscador.value.trim());

        }

    });

    botonLimpiar.addEventListener("click", () => {

        buscador.value = "";

        cargarProductos();

    });

}

// CONFIGURAR ACCIONES DE LOS PRODUCTOS

function configurarAccionesProductos() {

    const tbody = document.getElementById(
        "tbodyProductos"
    );

    tbody.addEventListener("click", async evento => {

        const boton = evento.target.closest(
            "button[data-accion]"
        );

        if (!boton || boton.disabled) return;

        const accion = boton.dataset.accion;

        const idProducto = Number(boton.dataset.id);

        if (!Number.isInteger(idProducto) || idProducto <= 0) {
            return;
        }

        switch (accion) {

            case "ver":

                await consultarDetalleProducto(idProducto);

                break;

            case "editar":

                await cargarProductoParaEditar(idProducto);

                break;

            case "baja":

    abrirModalBajaProducto(idProducto);

    break;  

        }

    });

}

// CONSULTAR DETALLE DEL PRODUCTO

async function consultarDetalleProducto(idProducto) {

    try {

        const resultado = await consultarAPIInventario(
            "/productos/obtener/" + idProducto
        );

        mostrarDetalleProducto(resultado.datos);

    } catch (error) {

        mostrarAlertaInventario(
            "Error al consultar el producto: " +
            error.message
        );

    }

}

// MOSTRAR DETALLE DEL PRODUCTO

function mostrarDetalleProducto(producto) {

    const unidad = producto.abreviatura || "";

    document.getElementById(
        "lblNombreProducto"
    ).textContent = producto.nombreProducto;

    document.getElementById(
        "lblExistenciasProducto"
    ).textContent =
        `${formatearCantidadInventario(producto.existencias)} ${unidad}`;

    document.getElementById(
        "lblStockMinimoProducto"
    ).textContent =
        `${formatearCantidadInventario(producto.stockMinimo)} ${unidad}`;

    document.getElementById(
        "lblPrecioVentaProducto"
    ).textContent =
        formatearMonedaInventario(producto.precioVenta);


    // ESTADO DEL PRODUCTO

    const estado = document.getElementById(
        "lblEstadoProducto"
    );

    estado.textContent = producto.estado;

    estado.className = "col-5 text-end fw-semibold";

    if (producto.estado === "ACTIVO") {

        estado.classList.add("text-success");

    } else {

        estado.classList.add("text-danger");

    }


    // ESTADO DE LAS EXISTENCIAS

    const estadoStock = document.getElementById(
        "lblEstadoStockProducto"
    );

    estadoStock.textContent = producto.estadoStock;

    estadoStock.className = "col-5 text-end fw-semibold";

    switch (producto.estadoStock) {

        case "SIN EXISTENCIAS":

            estadoStock.classList.add("text-danger");

            break;

        case "STOCK BAJO":

            estadoStock.classList.add("text-warning");

            break;

        default:

            estadoStock.classList.add("text-success");

            break;

    }


    // IMAGEN DEL PRODUCTO

    const imagen = document.getElementById(
        "imgDetalleProducto"
    );

    const icono = document.getElementById(
        "iconoProducto"
    );

    imagen.classList.add("d-none");

    icono.classList.remove("d-none");

    imagen.onload = () => {

        imagen.classList.remove("d-none");

        icono.classList.add("d-none");

    };

    imagen.onerror = () => {

        imagen.classList.add("d-none");

        icono.classList.remove("d-none");

    };

    if (producto.imagenProducto &&
        producto.imagenProducto.trim() !== "") {

        imagen.src = producto.imagenProducto;

    } else {

        imagen.removeAttribute("src");

    }


    // DESPLAZAR LA PANTALLA HACIA EL DETALLE

    document.getElementById(
        "lblNombreProducto"
    ).closest(".card").scrollIntoView({

        behavior: "smooth",

        block: "center"

    });

}

// CONFIGURAR FORMULARIO DE PRODUCTOS

function configurarFormularioProducto() {

    const formulario = document.getElementById(
        "formProducto"
    );

    formulario.addEventListener("submit", async evento => {

        evento.preventDefault();

        if (!formulario.reportValidity()) return;

        const modoNuevo = document.getElementById(
            "modoNuevo"
        ).checked;

        if (modoNuevo) {

            await registrarProducto();

        } else {

    await actualizarProducto();

}

    });

    formulario.addEventListener("reset", () => {

        document.getElementById(
            "txtIdProducto"
        ).value = "";

        document.getElementById(
            "alertaInventario"
        ).classList.add("d-none");

    });

}

// REGISTRAR NUEVO PRODUCTO

async function registrarProducto() {

    const formulario = document.getElementById(
        "formProducto"
    );

    const botonGuardar = document.getElementById(
        "btnGuardarProducto"
    );

    const datos = {

        nombreProducto: document.getElementById(
            "txtNombreProducto"
        ).value.trim(),

        descripcionProducto: document.getElementById(
            "txtDescripcionProducto"
        ).value.trim(),

        tipoProducto: document.getElementById(
    "cmbTipoProducto"
).value.trim(),

        stockMinimo: Number(document.getElementById(
            "txtStockMinimo"
        ).value),

        costoPromedio: Number(document.getElementById(
            "txtCostoPromedio"
        ).value),

        precioVenta: Number(document.getElementById(
            "txtPrecioVenta"
        ).value),

        imagenProducto: document.getElementById(
            "txtImagenProducto"
        ).value.trim(),

        idUnidadMedida: Number(document.getElementById(
            "cmbUnidadMedida"
        ).value)

    };

    if (!datos.nombreProducto) {

        mostrarAlertaInventario(
            "Ingrese el nombre del producto."
        );

        return;

    }

    if (!datos.tipoProducto || datos.idUnidadMedida <= 0) {

        mostrarAlertaInventario(
            "Seleccione el tipo y la unidad de medida."
        );

        return;

    }

    const contenidoOriginal = botonGuardar.innerHTML;

    try {

        botonGuardar.disabled = true;

        botonGuardar.innerHTML = `
            <span class="spinner-border spinner-border-sm me-2"></span>
            Guardando...
        `;

        const resultado = await consultarAPIInventario(

            "/productos/insertar",

            "POST",

            datos

        );

        formulario.reset();

        document.getElementById(
            "txtBuscarProducto"
        ).value = "";

        await Promise.all([

            cargarProductos(),

            cargarInventario()

        ]);

        mostrarAlertaInventario(

            resultado.msg || "Producto registrado correctamente.",

            "success"

        );

    } catch (error) {

        mostrarAlertaInventario(

            error.message,

            "danger"

        );

    } finally {

        botonGuardar.disabled = false;

        botonGuardar.innerHTML = contenidoOriginal;

    }

}

// CARGAR PRODUCTO PARA EDITAR

async function cargarProductoParaEditar(idProducto) {

    try {

        const resultado = await consultarAPIInventario(
            "/productos/obtener/" + idProducto
        );

        const producto = resultado.datos;

        if (!producto) {

            throw new Error("No se encontró el producto.");

        }

        if (producto.estado !== "ACTIVO") {

            mostrarAlertaInventario(
                "No se puede editar un producto inactivo.",
                "warning"
            );

            return;

        }

        // ACTIVAR MODO EDICION

        document.getElementById(
            "modoEditar"
        ).checked = true;

        // CARGAR DATOS DEL PRODUCTO

        document.getElementById(
            "txtIdProducto"
        ).value = producto.idProducto;

        document.getElementById(
            "txtFolioProducto"
        ).value = "P" + String(
            producto.idProducto
        ).padStart(3, "0");

        document.getElementById(
            "txtNombreProducto"
        ).value = producto.nombreProducto;

        document.getElementById(
            "cmbTipoProducto"
        ).value = producto.tipoProducto;

        document.getElementById(
            "cmbUnidadMedida"
        ).value = producto.idUnidadMedida;

        document.getElementById(
            "txtPrecioVenta"
        ).value = producto.precioVenta;

        document.getElementById(
            "txtCostoPromedio"
        ).value = producto.costoPromedio;

        document.getElementById(
            "txtStockMinimo"
        ).value = producto.stockMinimo;

        document.getElementById(
            "txtEstadoProducto"
        ).value = producto.estado;

        document.getElementById(
            "txtDescripcionProducto"
        ).value = producto.descripcionProducto || "";

        document.getElementById(
            "txtImagenProducto"
        ).value = producto.imagenProducto || "";

        // MOSTRAR DETALLE

        mostrarDetalleProducto(producto);

        // DESPLAZAR HACIA EL FORMULARIO

        document.getElementById(
            "formProducto"
        ).scrollIntoView({

            behavior: "smooth",
            block: "center"

        });

    } catch (error) {

        mostrarAlertaInventario(
            "Error al cargar el producto: " + error.message,
            "danger"
        );

    }

}

// ACTUALIZAR PRODUCTO

async function actualizarProducto() {

    const formulario = document.getElementById(
        "formProducto"
    );

    const botonGuardar = document.getElementById(
        "btnGuardarProducto"
    );

    const contenidoOriginal = botonGuardar.innerHTML;

    try {

        const datos = {

            idProducto: Number(document.getElementById(
                "txtIdProducto"
            ).value),

            nombreProducto: document.getElementById(
                "txtNombreProducto"
            ).value.trim(),

            descripcionProducto: document.getElementById(
                "txtDescripcionProducto"
            ).value.trim(),

            tipoProducto: document.getElementById(
                "cmbTipoProducto"
            ).value.trim(),

            stockMinimo: Number(document.getElementById(
                "txtStockMinimo"
            ).value),

            costoPromedio: Number(document.getElementById(
                "txtCostoPromedio"
            ).value),

            precioVenta: Number(document.getElementById(
                "txtPrecioVenta"
            ).value),

            imagenProducto: document.getElementById(
                "txtImagenProducto"
            ).value.trim(),

            idUnidadMedida: Number(document.getElementById(
                "cmbUnidadMedida"
            ).value)

        };

        // VALIDAR PRODUCTO SELECCIONADO

        if (!Number.isInteger(datos.idProducto) ||
            datos.idProducto <= 0) {

            throw new Error(
                "Seleccione un producto para editar."
            );

        }

        if (!datos.nombreProducto) {

            throw new Error(
                "Ingrese el nombre del producto."
            );

        }

        if (!datos.tipoProducto ||
            datos.idUnidadMedida <= 0) {

            throw new Error(
                "Seleccione el tipo y la unidad de medida."
            );

        }

        // DESHABILITAR BOTON

        botonGuardar.disabled = true;

        botonGuardar.innerHTML = `
            <span class="spinner-border spinner-border-sm me-2"></span>
            Actualizando...
        `;

        // ENVIAR DATOS A LA API

        const resultado = await consultarAPIInventario(

            "/productos/actualizar",

            "PUT",

            datos

        );

        // LIMPIAR FORMULARIO

        formulario.reset();

        document.getElementById(
            "modoNuevo"
        ).checked = true;

        document.getElementById(
            "txtIdProducto"
        ).value = "";

        document.getElementById(
            "txtFolioProducto"
        ).value = "Automático";

        document.getElementById(
            "txtBuscarProducto"
        ).value = "";

        // ACTUALIZAR TABLAS

        await Promise.all([

            cargarProductos(),

            cargarInventario()

        ]);

        // ACTUALIZAR DETALLE

        await consultarDetalleProducto(
            datos.idProducto
        );

        // MOSTRAR MENSAJE DE EXITO

        mostrarAlertaInventario(

            resultado.msg ||
            "Producto actualizado correctamente.",

            "success"

        );

    } catch (error) {

        mostrarAlertaInventario(

            error.message,

            "danger"

        );

    } finally {

        botonGuardar.disabled = false;

        botonGuardar.innerHTML = contenidoOriginal;

    }

}

// ABRIR MODAL DE BAJA DE PRODUCTO

function abrirModalBajaProducto(idProducto) {

    const producto = productosPaginados.find(
        p => Number(p.idProducto) === Number(idProducto)
    );

    if (!producto) {

        mostrarAlertaInventario(
            "No se encontró el producto.",
            "danger"
        );

        return;

    }

    document.getElementById(
        "idBajaProducto"
    ).value = idProducto;

    document.getElementById(
        "nombreBajaProducto"
    ).textContent = producto.nombreProducto;

    const alerta = document.getElementById(
        "alertaBajaProducto"
    );

    alerta.className = "alert d-none";
    alerta.textContent = "";

    const modal = bootstrap.Modal.getOrCreateInstance(
        document.getElementById("modalBajaProducto")
    );

    modal.show();

}

// ==========================================
// CONFIGURAR BOTON CONFIRMAR BAJA
// ==========================================

function configurarBotonBajaProducto() {

    const boton = document.getElementById(
        "btnConfirmarBajaProducto"
    );

    boton.addEventListener("click", darBajaProducto);

}

// DAR DE BAJA PRODUCTO

async function darBajaProducto() {

    const idProducto = Number(
        document.getElementById("idBajaProducto").value
    );

    const boton = document.getElementById(
        "btnConfirmarBajaProducto"
    );

    const alerta = document.getElementById(
        "alertaBajaProducto"
    );

    const contenidoOriginal = boton.innerHTML;

    try {

        boton.disabled = true;

        boton.innerHTML = `
            <span class="spinner-border spinner-border-sm me-2"></span>
            Procesando...
        `;

        const resultado = await consultarAPIInventario(

            "/productos/baja",

            "PUT",

            {
                idProducto: idProducto
            }

        );

        const modal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalBajaProducto")
        );

        modal.hide();

        await Promise.all([

            cargarProductos(
                document.getElementById(
                    "txtBuscarProducto"
                ).value.trim()
            ),

            cargarInventario()

        ]);

        await consultarDetalleProducto(idProducto);

        mostrarAlertaInventario(

            resultado.msg ||
            "Producto dado de baja correctamente.",

            "success"

        );

    } catch (error) {

        alerta.className = "alert alert-danger";

        alerta.textContent = error.message;

    } finally {

        boton.disabled = false;

        boton.innerHTML = contenidoOriginal;

    }

}

// CARGAR PRODUCTOS PARA REGISTRAR ENTRADA

async function cargarProductosEntrada() {

    const combo = document.getElementById(
        "cmbProductoEntrada"
    );

    combo.innerHTML = `
        <option value="">Cargando productos...</option>
    `;

    try {

        const resultado = await consultarAPIInventario(
            "/productos/buscar?q="
        );

        const productos = resultado.datos || [];

        const productosActivos = productos.filter(
            producto =>
                String(producto.estado).trim().toUpperCase() === "ACTIVO"
        );

        combo.innerHTML = `
            <option value="">Seleccionar...</option>
        `;

        productosActivos.forEach(producto => {

            const opcion = document.createElement("option");

            opcion.value = producto.idProducto;

            opcion.textContent =
                producto.folioProducto + " - " +
                producto.nombreProducto;

            combo.appendChild(opcion);

        });

        if (productosActivos.length === 0) {

            combo.innerHTML = `
                <option value="">
                    No hay productos activos
                </option>
            `;

        }

    } catch (error) {

        combo.innerHTML = `
            <option value="">
                Error al cargar productos
            </option>
        `;

        console.error(
            "Error al cargar productos de entrada:",
            error
        );

    }

}

// CONFIGURAR MODAL DE ENTRADA

function configurarModalEntrada() {

    const modal = document.getElementById(
        "modalEntrada"
    );

    if (!modal) return;

    modal.addEventListener(
        "show.bs.modal",
        cargarProductosEntrada
    );

}

// CONFIGURAR FORMULARIO DE ENTRADA

function configurarFormularioEntrada() {

    const formulario = document.getElementById("formEntrada");

    if (!formulario) return;

    formulario.addEventListener("submit", async (event) => {

        event.preventDefault();

        await registrarEntrada();

    });

}

// REGISTRAR ENTRADA DE INVENTARIO

async function registrarEntrada() {

    const formulario = document.getElementById("formEntrada");

    const boton = document.getElementById("btnGuardarEntrada");

    const alerta = document.getElementById("alertaEntrada");

    alerta.className = "alert d-none";
    alerta.textContent = "";

    const datos = {

        idProducto: Number(
            document.getElementById("cmbProductoEntrada").value
        ),

        fechaCaducidad:
            document.getElementById("txtCaducidadEntrada").value,

        cantidad: Number(
            document.getElementById("txtCantidadEntrada").value
        ),

        costoUnitario: Number(
            document.getElementById("txtCostoEntrada").value
        )

    };

    boton.disabled = true;
    boton.textContent = "Guardando...";

    try {

        const resultado = await consultarAPIInventario(

            "/lotes/registrar",
            "POST",
            datos

        );

        bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalEntrada")
        ).hide();

        formulario.reset();

        await Promise.all([

            cargarProductos(),
            cargarInventario()

        ]);

        mostrarAlertaInventario(

            resultado.msg || "Entrada registrada correctamente.",
            "success"

        );

    } catch (error) {

        alerta.className = "alert alert-danger";

        alerta.textContent = error.message;

        console.error("Error al registrar entrada:", error);

    } finally {

        boton.disabled = false;

        boton.textContent = "Guardar";

    }

}

// CARGAR PRODUCTOS PARA SALIDA FEFO

async function cargarProductosSalida() {

    const combo = document.getElementById(
        "cmbProductoSalida"
    );

    const alerta = document.getElementById(
        "alertaSalida"
    );

    alerta.className = "alert d-none";
    alerta.textContent = "";

    combo.innerHTML = `
        <option value="">Cargando productos...</option>
    `;

    try {

        const resultado = await consultarAPIInventario(
            "/productos/buscar?q="
        );

        const productos = resultado.datos || [];

        const productosDisponibles = productos.filter(
            producto =>
                String(producto.estado).trim().toUpperCase() === "ACTIVO" &&
                Number(producto.existencias) > 0
        );

        combo.innerHTML = `
            <option value="">Seleccionar...</option>
        `;

        productosDisponibles.forEach(producto => {

            const opcion = document.createElement("option");

            opcion.value = producto.idProducto;

            opcion.textContent =
                producto.folioProducto + " - " +
                producto.nombreProducto + " (" +
                formatearCantidadInventario(producto.existencias) +
                " " + producto.abreviatura + " disponibles)";

            combo.appendChild(opcion);

        });

        if (productosDisponibles.length === 0) {

            combo.innerHTML = `
                <option value="">
                    No hay productos con existencias
                </option>
            `;

        }

    } catch (error) {

        combo.innerHTML = `
            <option value="">
                Error al cargar productos
            </option>
        `;

        alerta.className = "alert alert-danger";
        alerta.textContent = error.message;

    }

}

// CONFIGURAR MODAL DE SALIDA FEFO

function configurarModalSalida() {

    const modal = document.getElementById(
        "modalSalida"
    );

    if (!modal) return;

    modal.addEventListener("show.bs.modal", () => {

        document.getElementById("formSalida").reset();

        cargarProductosSalida();

    });

}


// CONFIGURAR FORMULARIO DE SALIDA FEFO

function configurarFormularioSalida() {

    const formulario = document.getElementById(
        "formSalida"
    );

    if (!formulario) return;

    formulario.addEventListener("submit", async evento => {

        evento.preventDefault();

        if (!formulario.reportValidity()) return;

        await registrarSalidaFEFO();

    });

}

// REGISTRAR SALIDA FEFO

async function registrarSalidaFEFO() {

    const formulario = document.getElementById("formSalida");

    const boton = document.getElementById("btnGuardarSalida");

    const alerta = document.getElementById("alertaSalida");

    alerta.className = "alert d-none";
    alerta.textContent = "";

    const datos = {

        idProducto: Number(
            document.getElementById("cmbProductoSalida").value
        ),

        cantidad: Number(
            document.getElementById("txtCantidadSalida").value
        )

    };

    boton.disabled = true;
    boton.textContent = "Guardando...";

    try {

        const resultado = await consultarAPIInventario(

            "/salidas/registrar",
            "POST",
            datos

        );

        bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalSalida")
        ).hide();

        formulario.reset();

        await Promise.all([

            cargarProductos(),
            cargarInventario()

        ]);

        mostrarAlertaInventario(

            resultado.msg ||
            "Salida FEFO registrada correctamente.",

            "success"

        );

    } catch (error) {

        alerta.className = "alert alert-danger";

        alerta.textContent = error.message;

        console.error("Error al registrar salida FEFO:", error);

    } finally {

        boton.disabled = false;

        boton.textContent = "Guardar";

    }

}

// CARGAR LOTES PARA REGISTRAR MERMA

async function cargarLotesMerma() {

    const combo = document.getElementById("cmbLoteMerma");

    const alerta = document.getElementById("alertaMerma");

    alerta.className = "alert d-none";
    alerta.textContent = "";

    combo.innerHTML = `
        <option value="">Cargando lotes...</option>
    `;

    try {

        const resultado = await consultarAPIInventario(
            "/lotes"
        );

        const lotes = resultado.datos || [];

        const lotesDisponibles = lotes.filter(
            lote => Number(lote.cantidadDisponible) > 0
        );

        combo.innerHTML = `
            <option value="">Seleccionar...</option>
        `;

        lotesDisponibles.forEach(lote => {

            const opcion = document.createElement("option");

            opcion.value = lote.idInventario;

            opcion.dataset.disponible =
                lote.cantidadDisponible;

            opcion.textContent =
                "L" +
                String(lote.idInventario).padStart(3, "0") +
                " - " +
                lote.nombreProducto +
                " (" +
                formatearCantidadInventario(
                    lote.cantidadDisponible
                ) +
                " " +
                lote.abreviatura +
                " disponibles)";

            combo.appendChild(opcion);

        });

        if (lotesDisponibles.length === 0) {

            combo.innerHTML = `
                <option value="">
                    No hay lotes con existencias
                </option>
            `;

        }

    } catch (error) {

        combo.innerHTML = `
            <option value="">
                Error al cargar lotes
            </option>
        `;

        alerta.className = "alert alert-danger";
        alerta.textContent = error.message;

    }

}

// CONFIGURAR MODAL DE MERMA

function configurarModalMerma() {

    const modal = document.getElementById("modalMerma");

    if (!modal) return;

    modal.addEventListener("show.bs.modal", () => {

        document.getElementById("formMerma").reset();

        cargarLotesMerma();

    });

}

// CONFIGURAR FORMULARIO DE MERMA

function configurarFormularioMerma() {

    const formulario = document.getElementById(
        "formMerma"
    );

    if (!formulario) return;

    formulario.addEventListener("submit", async evento => {

        evento.preventDefault();

        if (!formulario.reportValidity()) return;

        await registrarMerma();

    });

}

// REGISTRAR MERMA DE INVENTARIO

async function registrarMerma() {

    const formulario = document.getElementById(
        "formMerma"
    );

    const boton = document.getElementById(
        "btnGuardarMerma"
    );

    const alerta = document.getElementById(
        "alertaMerma"
    );

    const combo = document.getElementById(
        "cmbLoteMerma"
    );

    alerta.className = "alert d-none";
    alerta.textContent = "";

    const datos = {

        idInventario: Number(combo.value),

        cantidad: Number(
            document.getElementById(
                "txtCantidadMerma"
            ).value
        ),

        causaMerma: document.getElementById(
            "txtCausaMerma"
        ).value.trim()

    };

    try {

        // VALIDAR LOTE SELECCIONADO

        if (!Number.isInteger(datos.idInventario) ||
            datos.idInventario <= 0) {

            throw new Error(
                "Seleccione un lote de inventario."
            );

        }

        // VALIDAR CANTIDAD

        if (!Number.isFinite(datos.cantidad) ||
            datos.cantidad <= 0) {

            throw new Error(
                "La cantidad debe ser mayor a cero."
            );

        }

        const disponible = Number(
            combo.selectedOptions[0].dataset.disponible
        );

        if (datos.cantidad > disponible) {

            throw new Error(
                "La cantidad supera las existencias disponibles del lote."
            );

        }

        // VALIDAR CAUSA

        if (!datos.causaMerma) {

            throw new Error(
                "Ingrese la causa de la merma."
            );

        }

        // DESHABILITAR BOTON

        boton.disabled = true;
        boton.textContent = "Guardando...";

        // ENVIAR DATOS A LA API

        const resultado = await consultarAPIInventario(

            "/mermas/registrar",
            "POST",
            datos

        );

        // CERRAR MODAL

        bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalMerma")
        ).hide();

        // LIMPIAR FORMULARIO

        formulario.reset();

        // ACTUALIZAR TABLAS

        await Promise.all([

            cargarProductos(),
            cargarInventario()

        ]);

        // MOSTRAR MENSAJE DE EXITO

        mostrarAlertaInventario(

            resultado.msg ||
            "Merma registrada correctamente.",

            "success"

        );

    } catch (error) {

        alerta.className = "alert alert-danger";

        alerta.textContent = error.message;

        console.error(
            "Error al registrar merma:",
            error
        );

    } finally {

        boton.disabled = false;

        boton.textContent = "Guardar";

    }

}