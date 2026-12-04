// =============================================
// NEXORA ERP - MÓDULO CAPITAL HUMANO
// =============================================

const API_CAPITAL_HUMANO =
    "http://127.0.0.1:5000/api/capital-humano";

// VARIABLES DE PAGINACIÓN DE EMPLEADOS

// Almacenar los empleados obtenidos desde la API
let empleadosPaginados = [];

// Página que se está mostrando actualmente
let paginaActualEmpleados = 1;

// Cantidad de empleados por página
const registrosPorPaginaEmpleados = 5;


// Evento que se ejecuta al cargar la página
document.addEventListener("DOMContentLoaded", () => {

    const datosGuardados = sessionStorage.getItem("usuarioERP");

    if (!datosGuardados) {
        return;
    }

    const usuario = JSON.parse(datosGuardados);

// Validar acceso al módulo
if (!validarAccesoModulo(usuario.rol)) {
    return;
}

// Mostrar el contenido del módulo
document.getElementById("contenidoCapitalHumano").hidden = false;

    // Cargar información de la base de datos
    cargarEmpleados();
    cargarAsistencias();
    cargarTurnos();

    // Configurar eventos del buscador
    configurarBuscador();
    configurarAccionesEmpleados();
    configurarBotonAgregarEmpleado();
    configurarFormularioEmpleado();
    configurarBotonBajaEmpleado();

// Activar las validaciones de caracteres
configurarValidacionesEmpleado();
});

// =============================================
// CONSUMIR API
// =============================================

async function consultarAPI(ruta) {

    // Obtener los datos de la sesión actual
    const usuario = JSON.parse(
        sessionStorage.getItem("usuarioERP")
    );

    // Verificar que exista el token
    if (!usuario || !usuario.token) {
        throw new Error("No existe una sesión válida.");
    }

    // Realizar la petición enviando el token JWT
    const respuesta = await fetch(
        `${API_CAPITAL_HUMANO}${ruta}`,
        {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${usuario.token}`
            }
        }
    );

    if (!respuesta.ok) {
        throw new Error(`Error HTTP: ${respuesta.status}`);
    }

    const resultado = await respuesta.json();

    if (String(resultado.ban) !== "1") {
        throw new Error(resultado.msg || "Error en la consulta.");
    }

    return resultado.datos;
}

// =============================================
// PROTEGER TEXTO MOSTRADO EN LAS TABLAS
// =============================================

function escaparHTML(valor) {

    const elemento = document.createElement("div");

    elemento.textContent = valor ?? "";

    return elemento.innerHTML;
}

// =============================================
// MOSTRAR MENSAJES EN LAS TABLAS
// =============================================

function mostrarMensajeTabla(idTabla, columnas, mensaje) {

    document.getElementById(idTabla).innerHTML = `
        <tr>
            <td colspan="${columnas}"
                class="text-center text-muted py-4">
                ${escaparHTML(mensaje)}
            </td>
        </tr>
    `;
}

// =============================================
// LISTAR EMPLEADOS

async function cargarEmpleados(busqueda = "") {

    const lblInfo = document.getElementById("lblInfoEmpleados");

    const paginacion = document.getElementById("paginacionEmpleados");

    // Reiniciar la información anterior
    empleadosPaginados = [];
    paginaActualEmpleados = 1;

    lblInfo.textContent = "Cargando registros...";
    paginacion.innerHTML = "";

    mostrarMensajeTabla(
        "tbodyEmpleados", 8, "Cargando empleados..."
    );

    try {

        // Consultar los empleados desde la API
        const empleados = await consultarAPI(
            `/empleados/buscar?q=${encodeURIComponent(busqueda)}`
        );

        // Almacenar los registros obtenidos
        empleadosPaginados = Array.isArray(empleados)
            ? empleados
            : [];

        // Mostrar la primera página
        mostrarPaginaEmpleados();

    } catch (error) {

        console.error("Error al cargar empleados:", error);

        empleadosPaginados = [];

        paginacion.innerHTML = "";

        lblInfo.textContent =
            "No se pudieron cargar los registros";

        mostrarMensajeTabla(
            "tbodyEmpleados", 8, error.message
        );

    }

}


// =============================================
// MOSTRAR EMPLEADOS POR PÁGINA
// =============================================

function mostrarPaginaEmpleados() {

    const tbody = document.getElementById("tbodyEmpleados");

    const lblInfo = document.getElementById("lblInfoEmpleados");

    const total = empleadosPaginados.length;

    // Validar si existen registros
    if (total === 0) {

        lblInfo.textContent = "Mostrando 0 registros";

        mostrarMensajeTabla(
            "tbodyEmpleados", 8, "No se encontraron empleados."
        );

        generarPaginacionEmpleados();

        return;

    }

    // Calcular el total de páginas
    const totalPaginas = Math.ceil(
        total / registrosPorPaginaEmpleados
    );

    // Validar la página actual
    paginaActualEmpleados = Math.max(
        1,
        Math.min(paginaActualEmpleados, totalPaginas)
    );

    // Calcular los registros que se mostrarán
    const inicio =
        (paginaActualEmpleados - 1) *
        registrosPorPaginaEmpleados;

    const fin = Math.min(
        inicio + registrosPorPaginaEmpleados,
        total
    );

    // Obtener únicamente los empleados de la página actual
    const empleadosPagina = empleadosPaginados.slice(
        inicio,
        fin
    );

    // Actualizar el contador de registros
    lblInfo.textContent =
        `Mostrando ${inicio + 1} a ${fin} de ${total} registros`;

    // Generar las filas de la tabla
    tbody.innerHTML = empleadosPagina.map(empleado => {

        const id = Number(empleado.idEmpleado);

        const activo = empleado.estado === "ACTIVO";

        const claseEstado = activo
            ? "bg-success-subtle text-success"
            : "bg-danger-subtle text-danger";

        return `

            <tr>

                <td>${id}</td>

                <td class="fw-semibold">
                    ${escaparHTML(empleado.nombreCompleto)}
                </td>

                <td>
                    ${escaparHTML(empleado.nombrePuesto)}
                </td>

                <td>
                    ${escaparHTML(empleado.nombreTurno)}
                </td>

                <td>
                    ${formatearFecha(empleado.fechaContratacion)}
                </td>

                <td>
                    ${formatearSalario(empleado.salario)}
                </td>

                <td>

                    <span class="badge ${claseEstado}">
                        ${escaparHTML(empleado.estado)}
                    </span>

                </td>

                <td>

                    <div class="d-flex gap-1">

                        <button
                            type="button"
                            class="btn btn-sm btn-outline-primary"
                            data-accion="ver"
                            data-id="${id}"
                            title="Consultar empleado">

                            <i class="bi bi-eye"></i>

                        </button>

                        <button
                            type="button"
                            class="btn btn-sm btn-outline-secondary"
                            data-accion="editar"
                            data-id="${id}"
                            title="Editar empleado">

                            <i class="bi bi-pencil-square"></i>

                        </button>

                        <button
                            type="button"
                            class="btn btn-sm btn-outline-danger"
                            data-accion="baja"
                            data-id="${id}"
                            title="Dar de baja"
                            ${activo ? "" : "disabled"}>

                            <i class="bi bi-trash"></i>

                        </button>

                    </div>

                </td>

            </tr>

        `;

    }).join("");

    // Generar los botones de paginación
    generarPaginacionEmpleados();

}


// =============================================
// GENERAR BOTONES DE PAGINACIÓN
// =============================================

function generarPaginacionEmpleados() {

    const paginacion = document.getElementById(
        "paginacionEmpleados"
    );

    // Limpiar los botones anteriores
    paginacion.innerHTML = "";

    // Calcular la cantidad de páginas
    const totalPaginas = Math.ceil(
        empleadosPaginados.length /
        registrosPorPaginaEmpleados
    );

    // No mostrar paginación si no existen registros
    if (totalPaginas === 0) return;

    // Crear el botón anterior
    agregarBotonPaginacion(
        "Anterior",
        paginaActualEmpleados - 1,
        paginaActualEmpleados === 1
    );

    // Crear los números de página
    for (let i = 1; i <= totalPaginas; i++) {

        agregarBotonPaginacion(
            i,
            i,
            false,
            i === paginaActualEmpleados
        );

    }

    // Crear el botón siguiente
    agregarBotonPaginacion(
        "Siguiente",
        paginaActualEmpleados + 1,
        paginaActualEmpleados === totalPaginas
    );

}


// =============================================
// CREAR BOTÓN DE PAGINACIÓN
// =============================================

function agregarBotonPaginacion(
    texto,
    pagina,
    deshabilitado = false,
    activo = false
) {

    const paginacion = document.getElementById(
        "paginacionEmpleados"
    );

    // Crear elemento de la lista
    const li = document.createElement("li");

    li.className = "page-item";

    if (deshabilitado) {
        li.classList.add("disabled");
    }

    if (activo) {
        li.classList.add("active");
    }

    // Crear botón
    const boton = document.createElement("button");

    boton.type = "button";

    boton.className = "page-link";

    boton.textContent = texto;

    boton.disabled = deshabilitado;

    if (activo) {
        boton.setAttribute("aria-current", "page");
    }

    // Cambiar de página
    boton.addEventListener("click", () => {

        if (deshabilitado || activo) return;

        paginaActualEmpleados = pagina;

        mostrarPaginaEmpleados();

    });

    // Agregar el botón a la lista
    li.appendChild(boton);

    paginacion.appendChild(li);

}

// LISTAR ASISTENCIAS

async function cargarAsistencias() {

    const tbody = document.getElementById("tbodyAsistencias");

    mostrarMensajeTabla(
        "tbodyAsistencias", 5, "Cargando asistencias..."
    );

    try {

        const asistencias = await consultarAPI(
            "/asistencias/reporte"
        );

        if (!asistencias || asistencias.length === 0) {

            mostrarMensajeTabla(
                "tbodyAsistencias", 5, "No hay asistencias registradas."
            );

            return;
        }

        tbody.innerHTML = asistencias.map(asistencia => {

            const trabajando =
                asistencia.estadoAsistencia === "TRABAJANDO";

            const claseEstado = trabajando
                ? "bg-success-subtle text-success"
                : "bg-secondary-subtle text-secondary";

            return `
                <tr>
                    <td>
                        ${escaparHTML(asistencia.nombreCompleto)}
                    </td>

                    <td>
                        ${formatearFecha(asistencia.fecha)}
                    </td>

                    <td>
                        ${escaparHTML(asistencia.horaEntrada || "--")}
                    </td>

                    <td>
                        ${escaparHTML(asistencia.horaSalida || "--")}
                    </td>

                    <td>
                        <span class="badge ${claseEstado}">
                            ${escaparHTML(asistencia.estadoAsistencia)}
                        </span>
                    </td>
                </tr>
            `;

        }).join("");

    } catch (error) {

        console.error("Error al cargar asistencias:", error);

        mostrarMensajeTabla(
            "tbodyAsistencias", 5, error.message
        );
    }
}

// LISTAR TURNOS

async function cargarTurnos() {

    const tbody = document.getElementById("tbodyTurnos");

    mostrarMensajeTabla(
        "tbodyTurnos", 3, "Cargando turnos..."
    );

    try {

        const turnos = await consultarAPI("/turnos");

        if (!turnos || turnos.length === 0) {

            mostrarMensajeTabla(
                "tbodyTurnos", 3, "No hay turnos registrados."
            );

            return;
        }

        tbody.innerHTML = turnos.map(turno => `
            <tr>
                <td class="fw-semibold">
                    ${escaparHTML(turno.nombreTurno)}
                </td>

                <td>
                    ${escaparHTML(turno.horario)}
                </td>

                <td>
                    ${escaparHTML(turno.toleranciaMinutos)} minutos
                </td>
            </tr>
        `).join("");

    } catch (error) {

        console.error("Error al cargar turnos:", error);

        mostrarMensajeTabla(
            "tbodyTurnos", 3, error.message
        );
    }
}

// BUSCAR EMPLEADOS

function configurarBuscador() {

    const txtBuscar =
        document.getElementById("txtBuscarEmpleado");

    const btnBuscar =
        document.getElementById("btnBuscarEmpleado");

    const btnLimpiar =
        document.getElementById("btnLimpiarBusqueda");

    // Buscar mediante el botón
    btnBuscar.addEventListener("click", () => {

        cargarEmpleados(txtBuscar.value.trim());

    });

    // Buscar presionando Enter
    txtBuscar.addEventListener("keydown", (evento) => {

        if (evento.key === "Enter") {

            evento.preventDefault();

            cargarEmpleados(txtBuscar.value.trim());
        }

    });

    // Limpiar búsqueda
    btnLimpiar.addEventListener("click", () => {

        txtBuscar.value = "";

        cargarEmpleados();

        txtBuscar.focus();

    });
}

// FORMATEAR FECHAS

function formatearFecha(fecha) {

    if (!fecha) {
        return "--";
    }

    const partes = String(fecha).substring(0, 10).split("-");

    if (partes.length !== 3) {
        return escaparHTML(fecha);
    }

    return `${escaparHTML(partes[2])}/${escaparHTML(partes[1])}/${escaparHTML(partes[0])}`;
}

// FORMATEAR SALARIOS

function formatearSalario(salario) {

    return Number(salario || 0).toLocaleString("es-MX", {

        style: "currency",
        currency: "MXN"

    });
}

// CONSULTAR EMPLEADO

// Configurar los botones de acción de la tabla

// Configurar los botones de acción de la tabla
function configurarAccionesEmpleados() {

    const tabla = document.getElementById("tbodyEmpleados");

    tabla.addEventListener("click", async (evento) => {

        const boton = evento.target.closest("button[data-accion]");

        if (!boton || boton.disabled) return;

        const accion = boton.dataset.accion;
        const idEmpleado = boton.dataset.id;

        try {

            // Consultar empleado
            if (accion === "ver") {

                await consultarEmpleado(idEmpleado);

            }

            // Editar empleado
            if (accion === "editar") {

                await editarEmpleado(idEmpleado);

            }

            // Dar de baja empleado
            if (accion === "baja") {

                console.log("Botón de baja presionado");
                console.log("ID del empleado:", idEmpleado);

                abrirModalBajaEmpleado(idEmpleado, boton);

            }

      } catch (error) {

    console.error("Error en acción del empleado:", error);

    mostrarNotificacion(
        error.message || "No fue posible realizar la acción.",
        "error",
        "Error en la operación"
    );

}

    });

}

// Consultar la información de un empleado desde la API
async function consultarEmpleado(idEmpleado) {

    try {

        const resultado = await consultarAPI(
            `/empleados/obtener/${idEmpleado}`
        );

        const datos = resultado.datos ?? resultado;

        const empleado = Array.isArray(datos)
            ? datos[0]
            : datos;

        if (!empleado || !empleado.idEmpleado) {
            throw new Error("No se encontró el empleado.");
        }

        // Limpiar el formulario
        document.getElementById("formEmpleado").reset();

        // Ocultar mensajes anteriores
        document.getElementById("alertaEmpleado")
            .classList.add("d-none");

        // Configurar el título del modal
        document.getElementById("tituloModalEmpleado")
            .textContent = "Consultar empleado";

        // Cargar los datos del empleado
        llenarFormularioEmpleado(empleado);

        // Configurar el formulario en modo consulta
        configurarModoConsulta();

        // Mostrar el modal
        const modal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalEmpleado")
        );

        modal.show();

    } catch (error) {

        console.error("Error al consultar empleado:", error);

        mostrarNotificacion(
    error.message || "No fue posible consultar al empleado.",
    "error"
);

    }

}


// Llenar los campos del formulario
function llenarFormularioEmpleado(empleado) {

    document.getElementById("txtIdEmpleado").value =
        empleado.idEmpleado;

    document.getElementById("txtNombreEmpleado").value =
        empleado.nombreEmpleado || "";

    document.getElementById("txtApellidoPaterno").value =
        empleado.apellidoPaterno || "";

    document.getElementById("txtApellidoMaterno").value =
        empleado.apellidoMaterno || "";

    document.getElementById("txtCorreoEmpleado").value =
        empleado.correoEmpleado || "";

    document.getElementById("txtTelefonoEmpleado").value =
        empleado.telefonoEmpleado || "";

    document.getElementById("txtFechaContratacion").value =
        String(empleado.fechaContratacion || "").substring(0, 10);

    document.getElementById("txtSalario").value =
        empleado.salario ?? "";

    document.getElementById("txtEstadoEmpleado").value =
        empleado.estado || "";

    document.getElementById("txtContrasena").value = "";

    // Mostrar el puesto del empleado
    seleccionarOpcionEmpleado(
        "cmbPuesto",
        empleado.idPuesto,
        empleado.nombrePuesto
    );

    // Mostrar el turno del empleado
    seleccionarOpcionEmpleado(
        "cmbTurno",
        empleado.idTurno,
        empleado.nombreTurno
    );

}


// Seleccionar una opción de puesto o turno
function seleccionarOpcionEmpleado(idSelect, valor, texto) {

    const select = document.getElementById(idSelect);

    const existe = Array.from(select.options).some(
        opcion => opcion.value === String(valor)
    );

    if (!existe && valor != null) {

        const opcion = new Option(
            texto || String(valor),
            String(valor)
        );

        select.add(opcion);

    }

    select.value = valor == null ? "" : String(valor);

}


// Configurar el modal únicamente para consultar
function configurarModoConsulta() {

    const formulario = document.getElementById("formEmpleado");

    // Bloquear la edición de los campos
    formulario.querySelectorAll("input").forEach(campo => {
        campo.readOnly = true;
    });

    formulario.querySelectorAll("select").forEach(campo => {
        campo.disabled = true;
    });

    // Ocultar el campo de contraseña
    document.getElementById("campotxtContrasena")
        .classList.add("d-none");

    document.getElementById("txtContrasena").required = false;

    // Mostrar el estado del empleado
    document.getElementById("campoEstadoEmpleado")
        .classList.remove("d-none");

    // Ocultar el botón Guardar empleado
    document.getElementById("btnGuardarEmpleado")
        .classList.add("d-none");

}

// MODO AGREGAR EMPLEADO

function configurarModoAgregar() {

    const formulario = document.getElementById("formEmpleado");

    // Limpiar todos los campos
    formulario.reset();

    document.getElementById("txtIdEmpleado").value = "";

    // Habilitar los campos de texto
    formulario.querySelectorAll("input").forEach(campo => {
        campo.readOnly = false;
        campo.disabled = false;
    });

    // Habilitar los selectores
    formulario.querySelectorAll("select").forEach(campo => {
        campo.disabled = false;
    });

    // Cambiar el título del modal
    document.getElementById("tituloModalEmpleado")
        .textContent = "Agregar empleado";

    // Mostrar el campo de contraseña
    document.getElementById("campotxtContrasena")
        .classList.remove("d-none");

    document.getElementById("txtContrasena").required = true;

    // Ocultar el estado del empleado
    document.getElementById("campoEstadoEmpleado")
        .classList.add("d-none");

    document.getElementById("txtEstadoEmpleado").readOnly = true;

    // Mostrar el botón guardar
    const botonGuardar = document.getElementById("btnGuardarEmpleado");

    botonGuardar.classList.remove("d-none");
    botonGuardar.textContent = "Guardar empleado";
    botonGuardar.disabled = false;

    // Ocultar alertas anteriores
    document.getElementById("alertaEmpleado")
        .classList.add("d-none");

}

// CARGAR CATÁLOGOS DE EMPLEADOS

async function cargarCatalogosEmpleado() {

    const [respuestaPuestos, respuestaTurnos] = await Promise.all([
        consultarAPI("/puestos"),
        consultarAPI("/turnos")
    ]);

    const puestos = respuestaPuestos.datos ?? respuestaPuestos;
    const turnos = respuestaTurnos.datos ?? respuestaTurnos;

    if (!Array.isArray(puestos) || !Array.isArray(turnos)) {
        throw new Error("No fue posible cargar los catálogos.");
    }

    const cmbPuesto = document.getElementById("cmbPuesto");
    const cmbTurno = document.getElementById("cmbTurno");

    // Limpiar opciones anteriores
    cmbPuesto.innerHTML = '<option value="">Seleccionar...</option>';
    cmbTurno.innerHTML = '<option value="">Seleccionar...</option>';

    // Cargar puestos
    puestos.forEach(puesto => {

        cmbPuesto.add(
            new Option(puesto.nombrePuesto, puesto.idPuesto)
        );

    });

    // Cargar turnos
    turnos.forEach(turno => {

        cmbTurno.add(
            new Option(turno.nombreTurno, turno.idTurno)
        );

    });

}

// ABRIR MODAL AGREGAR EMPLEADO

async function abrirModalAgregarEmpleado() {

    try {

        configurarModoAgregar();

        await cargarCatalogosEmpleado();

        const modal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalEmpleado")
        );

        modal.show();

    } catch (error) {

        console.error("Error al abrir el modal:", error);

       mostrarNotificacion(
    "No fue posible cargar el formulario de empleados.",
    "error"
); 

    }

}

// Configurar el botón Agregar empleado
function configurarBotonAgregarEmpleado() {

    const boton = document.getElementById("btnAgregarEmpleado");

    if (!boton) {
        console.error("No se encontró btnAgregarEmpleado");
        return;
    }

    boton.addEventListener("click", abrirModalAgregarEmpleado);

}

// REGISTRAR NUEVO EMPLEADO

async function registrarEmpleado(evento) {

    // Evitar que se recargue la página
    evento.preventDefault();

   // Verificar si estamos editando un empleado existente
if (document.getElementById("txtIdEmpleado").value !== "") {

    await actualizarEmpleado();

    return;
}

    const formulario = document.getElementById("formEmpleado");
    const botonGuardar = document.getElementById("btnGuardarEmpleado");

    // Evitar envíos duplicados
    if (botonGuardar.disabled) return;

    // Validar los campos del formulario
    if (!formulario.reportValidity()) {
        return;
    }

    // Obtener los datos ingresados
    const datos = {

        nombreEmpleado: document.getElementById("txtNombreEmpleado").value.trim(),

        apellidoPaterno: document.getElementById("txtApellidoPaterno").value.trim(),

        apellidoMaterno: document.getElementById("txtApellidoMaterno").value.trim(),

        correoEmpleado: document.getElementById("txtCorreoEmpleado").value.trim(),

        contrasena: document.getElementById("txtContrasena").value,

        telefonoEmpleado: document.getElementById("txtTelefonoEmpleado").value.trim(),

        fechaContratacion: document.getElementById("txtFechaContratacion").value,

        salario: Number(document.getElementById("txtSalario").value),

        idPuesto: Number(document.getElementById("cmbPuesto").value),

        idTurno: Number(document.getElementById("cmbTurno").value)

    };

    try {

        // Deshabilitar el botón mientras se registra
        botonGuardar.disabled = true;
        botonGuardar.textContent = "Guardando...";

        document.getElementById("alertaEmpleado")
            .classList.add("d-none");

        // Obtener los datos de la sesión actual
const usuario = JSON.parse(
    sessionStorage.getItem("usuarioERP")
);

// Verificar que exista el token
if (!usuario || !usuario.token) {
    throw new Error("No existe una sesión válida.");
}

// Enviar los datos al servidor Flask
const respuesta = await fetch(
    `${API_CAPITAL_HUMANO}/empleados/insertar`,
    {
        method: "POST",

        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${usuario.token}`
        },

        body: JSON.stringify(datos)
    }
);

        const resultado = await respuesta.json();

        // Validar la respuesta del servidor
        if (!respuesta.ok || String(resultado.ban) !== "1") {

            mostrarAlertaEmpleado(
                resultado.msg || "No fue posible registrar al empleado.",
                "danger"
            );

            return;

        }

        // Limpiar el formulario
        formulario.reset();

        // Cerrar el modal
        const modal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalEmpleado")
        );

        modal.hide();

        // Mostrar mensaje de éxito
        mostrarNotificacion(
    resultado.msg || "Empleado registrado correctamente.",
    "exito",
    "Empleado registrado"
);

        // Actualizar la tabla de empleados
        await cargarEmpleados();

    } catch (error) {

        console.error("Error al registrar empleado:", error);

        mostrarAlertaEmpleado(
            "Ocurrió un error al comunicarse con el servidor.",
            "danger"
        );

    } finally {

        // Restablecer el botón
        botonGuardar.disabled = false;
        botonGuardar.textContent = "Guardar empleado";

    }

}

// MOSTRAR ALERTAS DEL FORMULARIO

function mostrarAlertaEmpleado(mensaje, tipo) {

    const alerta = document.getElementById("alertaEmpleado");

    alerta.className = `alert alert-${tipo}`;

    alerta.textContent = mensaje;

}

// CONFIGURAR FORMULARIO DE EMPLEADOS

function configurarFormularioEmpleado() {

    const formulario = document.getElementById("formEmpleado");

    formulario.addEventListener("submit", registrarEmpleado);

}

// MODO EDITAR EMPLEADO

function configurarModoEditar() {

    const formulario = document.getElementById("formEmpleado");

    // Habilitar los campos
    formulario.querySelectorAll("input").forEach(campo => {
        campo.readOnly = false;
        campo.disabled = false;
    });

    formulario.querySelectorAll("select").forEach(campo => {
        campo.disabled = false;
    });

    // Cambiar título del modal
    document.getElementById("tituloModalEmpleado")
        .textContent = "Editar empleado";

    // Ocultar la contraseña
    document.getElementById("campotxtContrasena")
        .classList.add("d-none");

    document.getElementById("txtContrasena").required = false;
    document.getElementById("txtContrasena").value = "";

    // Mostrar el estado sin permitir modificarlo
    document.getElementById("campoEstadoEmpleado")
        .classList.remove("d-none");

    document.getElementById("txtEstadoEmpleado").readOnly = true;

    // Configurar el botón guardar
    const botonGuardar = document.getElementById("btnGuardarEmpleado");

    botonGuardar.classList.remove("d-none");
    botonGuardar.textContent = "Guardar cambios";
    botonGuardar.disabled = false;

    // Ocultar alertas anteriores
    document.getElementById("alertaEmpleado")
        .classList.add("d-none");

}

// ABRIR MODAL EDITAR EMPLEADO

async function editarEmpleado(idEmpleado) {

    try {

        // Consultar los datos actuales del empleado
        const resultado = await consultarAPI(
            `/empleados/obtener/${idEmpleado}`
        );

        const datos = resultado.datos ?? resultado;

        const empleado = Array.isArray(datos)
            ? datos[0]
            : datos;

        if (!empleado || !empleado.idEmpleado) {
            throw new Error("No se encontró el empleado.");
        }

        // Limpiar el formulario
        document.getElementById("formEmpleado").reset();

        // Configurar el modo edición
        configurarModoEditar();

        // Cargar los puestos y turnos disponibles
        await cargarCatalogosEmpleado();

        // Llenar el formulario con los datos actuales
        llenarFormularioEmpleado(empleado);

        // Abrir el modal
        const modal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalEmpleado")
        );

        modal.show();

    } catch (error) {

        console.error("Error al editar empleado:", error);

        mostrarNotificacion(
    error.message || "No fue posible obtener los datos.",
    "error"
);

    }

}

// ACTUALIZAR EMPLEADO

async function actualizarEmpleado() {

    const formulario = document.getElementById("formEmpleado");
    const botonGuardar = document.getElementById("btnGuardarEmpleado");
    const alerta = document.getElementById("alertaEmpleado");

    // Validar los campos del formulario
    if (!formulario.reportValidity()) {
        return;
    }

    // Obtener los datos modificados
    const datos = {
        idEmpleado: Number(
            document.getElementById("txtIdEmpleado").value
        ),

        nombreEmpleado: document.getElementById("txtNombreEmpleado").value.trim(),

        apellidoPaterno: document.getElementById("txtApellidoPaterno").value.trim(),

        apellidoMaterno: document.getElementById("txtApellidoMaterno").value.trim(),

        correoEmpleado: document.getElementById("txtCorreoEmpleado").value.trim(),

        telefonoEmpleado: document.getElementById("txtTelefonoEmpleado").value.trim(),

        fechaContratacion: document.getElementById("txtFechaContratacion").value,

        salario: Number(
            document.getElementById("txtSalario").value
        ),

        idPuesto: Number(
            document.getElementById("cmbPuesto").value
        ),

        idTurno: Number(
            document.getElementById("cmbTurno").value
        )
    };

    try {

        // Ocultar alertas anteriores
        alerta.classList.add("d-none");

        // Deshabilitar el botón mientras se guarda
        botonGuardar.disabled = true;
        botonGuardar.textContent = "Guardando...";

        // Enviar los datos al servidor mediante PUT
       // Obtener los datos de la sesión actual
const usuario = JSON.parse(
    sessionStorage.getItem("usuarioERP")
);

// Verificar que exista el token
if (!usuario || !usuario.token) {
    throw new Error("No existe una sesión válida.");
}

// Enviar los datos al servidor mediante PUT
const respuesta = await fetch(
    `${API_CAPITAL_HUMANO}/empleados/actualizar`,
    {
        method: "PUT",

        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${usuario.token}`
        },

        body: JSON.stringify(datos)
    }
);

        const resultado = await respuesta.json();

        // Validar la respuesta del servidor
        if (!respuesta.ok || String(resultado.ban) !== "1") {

            throw new Error(
                resultado.msg || "No fue posible actualizar el empleado."
            );

        }

        // Cerrar el modal
        const modal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalEmpleado")
        );

        modal.hide();

        // Actualizar la tabla de empleados
        await cargarEmpleados();

        // Mostrar mensaje de confirmación
        mostrarNotificacion(
    resultado.msg || "Empleado actualizado correctamente.",
    "exito",
    "Empleado actualizado"
);

    } catch (error) {

        console.error("Error al actualizar empleado:", error);

        // Mostrar el mensaje de error en el formulario
        alerta.className = "alert alert-danger";
        alerta.textContent = error.message;

    } finally {

        // Restaurar el botón
        botonGuardar.disabled = false;
        botonGuardar.textContent = "Guardar cambios";

    }

}

// ABRIR MODAL DE BAJA DE EMPLEADO

function abrirModalBajaEmpleado(idEmpleado, boton) {

    // Obtener la fila del empleado
    const fila = boton.closest("tr");

    // Obtener el nombre completo
    const nombreCompleto = fila.cells[1].textContent.trim();

    // Obtener los elementos del modal
    const modalElemento = document.getElementById("modalBajaEmpleado");
    const campoId = document.getElementById("idBajaEmpleado");
    const campoNombre = document.getElementById("nombreBajaEmpleado");
    const alerta = document.getElementById("alertaBajaEmpleado");
    const botonConfirmar = document.getElementById("btnConfirmarBaja");

    // Verificar que existan los elementos HTML
    if (!modalElemento || !campoId || !campoNombre ||
        !alerta || !botonConfirmar) {

        console.error({
            modalElemento,
            campoId,
            campoNombre,
            alerta,
            botonConfirmar
        });

        throw new Error(
            "No se encontraron todos los elementos del modal de baja."
        );

    }

    // Guardar el identificador
    campoId.value = idEmpleado;

    // Mostrar el nombre del empleado
    campoNombre.textContent = nombreCompleto;

    // Limpiar alertas anteriores
    alerta.className = "alert d-none";
    alerta.textContent = "";

    // Restaurar el botón de confirmación
    botonConfirmar.disabled = false;
    botonConfirmar.textContent = "Confirmar baja";

    // Abrir el modal
    const modal = bootstrap.Modal.getOrCreateInstance(
        modalElemento
    );

    modal.show();

    console.log("Modal de baja abierto correctamente");

}

// CONFIGURAR BOTÓN CONFIRMAR BAJA

function configurarBotonBajaEmpleado() {

    const boton = document.getElementById("btnConfirmarBaja");

    boton.addEventListener("click", darBajaEmpleado);

}

// DAR DE BAJA EMPLEADO

async function darBajaEmpleado() {

    // Obtener los elementos del modal
    const boton = document.getElementById("btnConfirmarBaja");
    const alerta = document.getElementById("alertaBajaEmpleado");

    // Obtener el identificador del empleado
    const idEmpleado = Number(
        document.getElementById("idBajaEmpleado").value
    );

    // Evitar solicitudes duplicadas
    if (boton.disabled) return;

    // Validar el identificador
    if (!Number.isInteger(idEmpleado) || idEmpleado <= 0) {

        alerta.className = "alert alert-danger";
        alerta.textContent = "Identificador de empleado no válido.";

        return;

    }

    try {

        // Ocultar alertas anteriores
        alerta.className = "alert d-none";
        alerta.textContent = "";

        // Deshabilitar el botón durante la solicitud
        boton.disabled = true;
        boton.textContent = "Procesando...";

        // Enviar la solicitud al servidor Flask
        // Obtener los datos de la sesión actual
const usuario = JSON.parse(
    sessionStorage.getItem("usuarioERP")
);

// Verificar que exista el token
if (!usuario || !usuario.token) {
    throw new Error("No existe una sesión válida.");
}

// Enviar la solicitud de baja al servidor
const respuesta = await fetch(
    `${API_CAPITAL_HUMANO}/empleados/baja`,
    {
        method: "PUT",

        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${usuario.token}`
        },

        body: JSON.stringify({
            idEmpleado: idEmpleado
        })
    }
);

        // Obtener la respuesta de la API
        const resultado = await respuesta.json();

        // Validar el resultado
        if (!respuesta.ok || String(resultado.ban) !== "1") {

            throw new Error(
                resultado.msg || "No fue posible dar de baja al empleado."
            );

        }

        // Cerrar el modal
        const modal = bootstrap.Modal.getOrCreateInstance(
            document.getElementById("modalBajaEmpleado")
        );

        modal.hide();

        // Actualizar la tabla de empleados
        await cargarEmpleados(
            document.getElementById("txtBuscarEmpleado").value.trim()
        );

        // Mostrar mensaje de confirmación
        mostrarNotificacion(
    resultado.msg || "Empleado dado de baja correctamente.",
    "exito",
    "Baja de empleado"
);

    } catch (error) {

        console.error("Error al dar de baja empleado:", error);

        // Mostrar el error dentro del modal
        alerta.className = "alert alert-danger";
        alerta.textContent = error.message;

    } finally {

        // Restaurar el botón
        boton.disabled = false;
        boton.textContent = "Confirmar baja";

    }

}

// NOTIFICACIONES DEL SISTEMA

// Función para mostrar notificaciones Bootstrap
function mostrarNotificacion(
    mensaje,
    tipo = "exito",
    titulo = ""
) {

    // Obtener el contenedor de notificaciones
    const contenedor = document.getElementById(
        "contenedorNotificaciones"
    );

    if (!contenedor) return;

    // Configuración de los tipos de notificaciones
    const configuraciones = {

        exito: {
            icono: "bi-check-circle-fill",
            titulo: "Operación exitosa"
        },

        error: {
            icono: "bi-x-circle-fill",
            titulo: "Error en la operación"
        },

        advertencia: {
            icono: "bi-exclamation-triangle-fill",
            titulo: "Advertencia"
        },

        informacion: {
            icono: "bi-info-circle-fill",
            titulo: "Información"
        }

    };

    // Obtener la configuración correspondiente
    const configuracion =
        configuraciones[tipo] || configuraciones.informacion;

    // Crear la notificación
    const notificacion = document.createElement("div");

    notificacion.className =
        `toast toast-nexora toast-${tipo}`;

    notificacion.setAttribute(
        "role",
        tipo === "error" ? "alert" : "status"
    );

    notificacion.setAttribute("aria-atomic", "true");

    // Estructura de la notificación
    notificacion.innerHTML = `

        <div class="toast-header">

            <i class="bi ${configuracion.icono}
                icono-notificacion">
            </i>

            <strong class="me-auto titulo-notificacion">
            </strong>

            <button type="button"
                class="btn-close"
                data-bs-dismiss="toast"
                aria-label="Cerrar">
            </button>

        </div>

        <div class="toast-body">
        </div>

    `;

    // Mostrar el título y mensaje de forma segura
    notificacion.querySelector(
        ".titulo-notificacion"
    ).textContent = titulo || configuracion.titulo;

    notificacion.querySelector(
        ".toast-body"
    ).textContent = mensaje;

    // Agregar la notificación al contenedor
    contenedor.appendChild(notificacion);

    // Configurar la notificación Bootstrap
    const toast = new bootstrap.Toast(notificacion, {

        autohide: true,

        delay: 5000

    });

    // Eliminar la notificación cuando se cierre
    notificacion.addEventListener(
        "hidden.bs.toast",
        () => {

            toast.dispose();

            notificacion.remove();

        }
    );

    // Mostrar la notificación
    toast.show();

}

// RESTRICCIÓN DE CARACTERES EN FORMULARIO

function configurarValidacionesEmpleado() {

    // Campos que únicamente permiten nombres y apellidos
    const camposTexto = [
        "txtNombreEmpleado",
        "txtApellidoPaterno",
        "txtApellidoMaterno"
    ];

    camposTexto.forEach(id => {

        const campo = document.getElementById(id);

        if (!campo) return;

        campo.addEventListener("input", () => {

            campo.value = campo.value.replace(
                /[^\p{L}\p{M} '\-]/gu, ""
            );

        });

    });

    // Validación del teléfono
    const telefono = document.getElementById(
        "txtTelefonoEmpleado"
    );

    if (telefono) {

        telefono.addEventListener("input", () => {

            telefono.value = telefono.value
                .replace(/[^0-9]/g, "")
                .slice(0, 10);

        });

    }

}

