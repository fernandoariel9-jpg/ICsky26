import { diferenciaDiasCalendario, mostrarFecha } from "./utils/fechas";
import { useEffect, useRef, useState } from "react";
import { API_URL } from "./config";
import EquiposPorServicio from "./EquiposPorServicio";
import EstadisticasEquipo from "./EstadisticasEquipo";
import ResumenRIC37 from "./ResumenRIC37";
import ResumenMantenimiento from "./ResumenMantenimiento";
import { consultarCorrectivosRIC, recuperarAvanceRIC } from "./protocolos/apiPreventivos";

const STOCK_API = `${API_URL.Base}/api/stock`;

export default function Equipos({ setVista, personal }) {
  const [serie, setSerie] = useState("");
  const [equipo, setEquipo] = useState(null);
  const [error, setError] = useState("");
  const [mostrarForm, setMostrarForm] = useState(false);
  const [descripcion, setDescripcion] = useState("");
  const [tipoMantenimiento, setTipoMantenimiento] = useState("");
  const [diagnosticos, setDiagnosticos] = useState([]);
  const [diagnosticoSeleccionado, setDiagnosticoSeleccionado] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [estados, setEstados] = useState([]);
  const [mostrarFinalizar, setMostrarFinalizar] = useState(false);
  const [estadoFinal, setEstadoFinal] = useState("");
  const [mantenimientoParaFinalizar, setMantenimientoParaFinalizar] = useState(null);
  const [historial, setHistorial] = useState([]);
  const [mostrarHistorial, setMostrarHistorial] = useState(false);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [mantenimientoSeleccionado, setMantenimientoSeleccionado] = useState(null);
  const [mantenimientoEnEdicion, setMantenimientoEnEdicion] = useState(null);
  const [ric37Seleccionado, setRic37Seleccionado] = useState(null);
  const inputImagenRef = useRef(null);
  const guardandoMantenimientoRef = useRef(false);
  const [guardandoMantenimiento, setGuardandoMantenimiento] = useState(false);
  const [coincidencias, setCoincidencias] = useState([]);
  const [equiposVencidos, setEquiposVencidos] = useState([]);
  const [mostrarVencidos, setMostrarVencidos] = useState(false);
  const [cargandoVencidos, setCargandoVencidos] = useState(false);
  const [cantidadVencidos, setCantidadVencidos] = useState(0);
  const [equiposProximos, setEquiposProximos] = useState([]);
  const [cantidadProximos, setCantidadProximos] = useState(0);
  const [mostrarProximos, setMostrarProximos] = useState(false);
  const [cargandoProximos, setCargandoProximos] = useState(false);
  const [mostrarPorServicio, setMostrarPorServicio] = useState(false);
  const [mostrarEstadisticas, setMostrarEstadisticas] = useState(false);
  const [estadisticasEquipo, setEstadisticasEquipo] = useState(null);
  const [cargandoEstadisticas, setCargandoEstadisticas] = useState(false);

  const [mostrarRepuestos, setMostrarRepuestos] = useState(false);
  const [mantenimientoRepuestos, setMantenimientoRepuestos] = useState(null);
  const [existenciasRepuestos, setExistenciasRepuestos] = useState([]);
  const [todasExistenciasRepuestos, setTodasExistenciasRepuestos] = useState([]);
  const [busquedaRepuestos, setBusquedaRepuestos] = useState("");
  const [cargandoRepuestos, setCargandoRepuestos] = useState(false);
  const [guardandoRepuestos, setGuardandoRepuestos] = useState(false);
  const [repuestoItemId, setRepuestoItemId] = useState("");
  const [repuestoCantidad, setRepuestoCantidad] = useState("");
  const [repuestosSeleccionados, setRepuestosSeleccionados] = useState([]);
  const [errorRepuestos, setErrorRepuestos] = useState("");
  const [transferenciaRepuesto, setTransferenciaRepuesto] = useState(null);
  const [cantidadTransferenciaRepuesto, setCantidadTransferenciaRepuesto] = useState("");
  const [observacionTransferenciaRepuesto, setObservacionTransferenciaRepuesto] = useState("");
  const [solicitandoTransferenciaRepuesto, setSolicitandoTransferenciaRepuesto] = useState(false);
  const [mensajeTransferenciaRepuesto, setMensajeTransferenciaRepuesto] = useState("");

  const areaPersonal = String(personal?.area || "").trim().toUpperCase();

  const normalizarBusquedaStock = (valor = "") =>
    String(valor ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const existenciasRepuestosFiltradas = (() => {
    const q = normalizarBusquedaStock(busquedaRepuestos);
    if (!q) return existenciasRepuestos;

    return existenciasRepuestos.filter((e) =>
      normalizarBusquedaStock([
        e.codigo,
        e.descripcion,
        e.categoria,
        e.unidad
      ].filter(Boolean).join(" ")).includes(q)
    );
  })();

  const existenciasRepuestosOtrasAreas = (() => {
    const q = normalizarBusquedaStock(busquedaRepuestos);
    if (!q) return [];

    return todasExistenciasRepuestos
      .filter((e) => String(e.area || "").trim().toUpperCase() !== areaPersonal)
      .filter((e) => Number(e.cantidad || 0) > 0)
      .filter((e) =>
        normalizarBusquedaStock([
          e.codigo,
          e.descripcion,
          e.categoria,
          e.unidad,
          e.area
        ].filter(Boolean).join(" ")).includes(q)
      )
      .sort((a, b) => {
        const porDescripcion = String(a.descripcion || "").localeCompare(String(b.descripcion || ""), "es");
        if (porDescripcion !== 0) return porDescripcion;
        return String(a.area || "").localeCompare(String(b.area || ""), "es");
      });
  })();

  useEffect(() => { fetchEstados(); }, []);

  useEffect(() => {
    const tareaGuardada = localStorage.getItem("tareaActiva");
    if (!tareaGuardada) return;
    const tarea = JSON.parse(tareaGuardada);
    if (tarea.numero_serie) setSerie(tarea.numero_serie);
  }, []);

  useEffect(() => {
    const equipoActualizado = localStorage.getItem("equipoActualizado");
    if (equipoActualizado) {
      localStorage.removeItem("equipoActualizado");
      buscarEquipo(equipoActualizado);
    }
  }, []);

  const fetchEstados = async () => {
    try {
      const res = await fetch(API_URL.Estados);
      const data = await res.json();
      setEstados(data);
    } catch (err) {
      console.error("Error cargando estados:", err);
    }
  };

  const cargarEstadisticasEquipo = async () => {
    if (!equipo?.numero_serie) return alert("Primero seleccione un equipo.");
    if (mostrarEstadisticas) {
      setMostrarEstadisticas(false);
      return;
    }
    try {
      setCargandoEstadisticas(true);
      const res = await fetch(`${API_URL.Base}/api/estadisticas/equipo/${encodeURIComponent(equipo.numero_serie)}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron obtener las estadísticas");
      setEstadisticasEquipo(data);
      setMostrarEstadisticas(true);
    } catch (err) {
      console.error("Error cargando estadísticas:", err);
      alert(err.message || "No se pudieron obtener las estadísticas del equipo.");
    } finally {
      setCargandoEstadisticas(false);
    }
  };

  const cargarEquiposProximos = async () => {
    try {
      setCargandoProximos(true);

      const res = await fetch(
        `${API_URL.Base}/api/indicadores/mantenimientos-programados?area=${encodeURIComponent(personal?.area || "")}`,
        { cache: "no-store" }
      );

      if (!res.ok) throw new Error("Error al obtener equipos próximos");

      const data = await res.json();
      const proximos = Array.isArray(data.proximos) ? data.proximos : [];

      setEquiposProximos(proximos);
      setCantidadProximos(proximos.length);
      setMostrarProximos(true);
    } catch (e) {
      console.error("Error equipos próximos:", e);
      alert("No se pudieron obtener los equipos con mantenimiento próximo");
    } finally {
      setCargandoProximos(false);
    }
  };

  const cargarEquiposVencidos = async () => {
    try {
      setCargandoVencidos(true);

      const res = await fetch(
        `${API_URL.Base}/api/indicadores/mantenimientos-programados?area=${encodeURIComponent(personal?.area || "")}`,
        { cache: "no-store" }
      );

      if (!res.ok) throw new Error("Error al obtener equipos vencidos");

      const data = await res.json();
      const vencidos = Array.isArray(data.vencidos) ? data.vencidos : [];

      setEquiposVencidos(vencidos);
      setCantidadVencidos(vencidos.length);
      setMostrarVencidos(true);
    } catch (e) {
      console.error("Error equipos vencidos:", e);
      alert("No se pudieron obtener los equipos con mantenimiento vencido");
    } finally {
      setCargandoVencidos(false);
    }
  };

  const cambiarEstado = async (id, nuevoEstado) => {
    try {
      const res = await fetch(`${API_URL.Equipos}/${id}/estado`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ estado: nuevoEstado, usuario: personal.nombre })
      });
      if (!res.ok) throw new Error("Error HTTP");
      setEquipo(await res.json());
    } catch (err) {
      console.error(err);
      alert("❌ Error al actualizar estado");
    }
  };

  const subirImagen = (e) => {
    const archivo = e.target.files[0];
    if (!archivo || !equipo?.numero_serie) return;
    const img = new Image();
    const reader = new FileReader();
    reader.onload = (ev) => { img.src = ev.target.result; };
    img.onload = async () => {
      const MAX_WIDTH = 600;
      const MAX_HEIGHT = 600;
      let width = img.width;
      let height = img.height;
      if (width > MAX_WIDTH || height > MAX_HEIGHT) {
        const escala = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
        width = Math.round(width * escala);
        height = Math.round(height * escala);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      const imagenComprimida = canvas.toDataURL("image/jpeg", 0.6);
      try {
        const res = await fetch(`${API_URL.Equipos}/${encodeURIComponent(equipo.numero_serie)}/imagen`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imagen: imagenComprimida })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Error al guardar la imagen");
        setEquipo({ ...equipo, imagen: imagenComprimida });
        alert("Imagen guardada correctamente.");
      } catch (err) {
        console.error(err);
        alert("No se pudo guardar la imagen.");
      }
    };
    reader.readAsDataURL(archivo);
  };

  function formatTimestamp(ts) {
    if (!ts) return "";
    if (/^\d{2}\/\d{2}\/\d{4}/.test(ts)) return ts;
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(ts)) {
      const [fechaPart, horaPart] = ts.split(" ");
      const [year, month, day] = fechaPart.split("-").map(Number);
      const [hour, min, sec = "00"] = horaPart.split(":");
      return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year}, ${String(hour).padStart(2, "0")}:${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
    }
    try {
      const d = new Date(ts);
      return new Intl.DateTimeFormat("es-AR", {
        timeZone: "America/Argentina/Buenos_Aires",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).format(d);
    } catch {
      return String(ts);
    }
  }

  function getFechaLocal() {
    const d = new Date();
    d.setSeconds(0, 0);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  const protocolosMantenimiento = [
    { protocolo: "RIC29", tipo: "preventivo", descripcion: "cardiodesfibrilador", vista: "ric29" },
    { protocolo: "RIC39", tipo: "preventivo", descripcion: "monitor multiparametrico", vista: "ric39" },
    { protocolo: "RIC39", tipo: "preventivo", descripcion: "oximetro de pulso", vista: "ric39" },
    { protocolo: "RIC39", tipo: "preventivo", descripcion: "saturometro", vista: "ric39" },
    { protocolo: "RIC39", tipo: "preventivo", descripcion: "saturometro de pulso", vista: "ric39" },
    { protocolo: "RIC48", tipo: "preventivo", descripcion: "electrocardiografo", vista: "ric48" },
    { protocolo: "RIC59", tipo: "preventivo", descripcion: "ecografo", vista: "ric59" }
  ];

  const normalizarTexto = (texto = "") =>
    String(texto).normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

  const esCardiodesfibrilador = (descripcionEquipo = "") =>
    normalizarTexto(descripcionEquipo).includes("cardiodesfibrilador");

  const obtenerProtocoloMantenimiento = (tipo, descripcionEquipo) => {
    const tipoNormalizado = normalizarTexto(tipo);
    const descripcionNormalizada = normalizarTexto(descripcionEquipo);
    return protocolosMantenimiento.find((p) =>
      normalizarTexto(p.tipo) === tipoNormalizado &&
      descripcionNormalizada.includes(normalizarTexto(p.descripcion))
    ) || null;
  };

  const retomarPreventivoConRIC = async (m) => {
    const origenId = String(m?.id || "");
    if (!origenId || !equipo?.numero_serie) return;

    const vistasRIC = {
      RIC10: "ric10", RIC29: "ric29", RIC39: "ric39",
      RIC48: "ric48", RIC56: "ric56", RIC59: "ric59",
      RIC64: "ric64", RIC71: "ric71"
    };

    try {
      let codigo = "";

      // Primero se consulta el protocolo guardado en PostgreSQL.
      // No se consulta GET /ric01: ese endpoint no existe.
      try {
        const avance = await recuperarAvanceRIC(origenId);
        codigo = String(avance?.codigo_ric || "").toUpperCase();
      } catch (error) {
        console.warn("No se pudo consultar el avance del preventivo:", error);
      }

      // Si todavía no hay avance, se busca el código en el vínculo con
      // correctivos derivados del preventivo.
      if (!codigo) {
        try {
          const resultado = await consultarCorrectivosRIC(origenId);
          const vinculos = Array.isArray(resultado?.vinculos) ? resultado.vinculos : [];
          codigo = String(vinculos[0]?.codigo_ric || "").toUpperCase();
        } catch (error) {
          console.warn("No se pudieron consultar los correctivos vinculados:", error);
        }
      }

      // Compatibilidad con borradores guardados en el navegador.
      if (!codigo) {
        const disponibles = Object.keys(vistasRIC).filter((ric) =>
          localStorage.getItem(`correctivo-derivado:${ric}:${origenId}`) ||
          localStorage.getItem(`preventivo:${ric.toLowerCase()}:${origenId}`)
        );
        if (disponibles.length === 1) codigo = disponibles[0];
      }

      // Para preventivos antiguos que aún no tienen avance ni vínculo,
      // se determina el protocolo según el tipo de equipo.
      if (!codigo) {
        const protocolo = obtenerProtocoloMantenimiento("preventivo", equipo.descripcion);
        codigo = String(protocolo?.protocolo || "").toUpperCase();
      }

      if (!vistasRIC[codigo]) {
        alert("No se pudo determinar el protocolo RIC de este preventivo. Verifique la clasificación del equipo.");
        return;
      }

      localStorage.setItem("tareaActiva", JSON.stringify({
        ...m,
        id: m.id,
        ric01_id: m.id,
        equipo_id: equipo.id,
        numero_serie: equipo.numero_serie,
        descripcion: equipo.descripcion,
        marca_modelo: equipo.marca_modelo,
        area: equipo.area,
        servicio: equipo.servicio,
        sub_servicio: equipo.sub_servicio,
        tipo_mantenimiento: "Preventivo"
      }));
      setVista(vistasRIC[codigo]);
    } catch (error) {
      alert(error.message || "No se pudo retomar el protocolo.");
    }
  };

  const abrirRIC37 = async () => {
    if (!equipo) return alert("Primero seleccione un equipo.");
    if (!equipo.servicio || !equipo.sub_servicio) {
      return alert("⚠️ No se puede iniciar RIC37.\n\nEl equipo debe tener asignados Servicio y Subservicio.");
    }

    try {
      const res = await fetch(API_URL.Ric01, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          usuario: personal?.nombre || "",
          fecha: getFechaLocal(),
          tarea: `RIC37 - Seguridad eléctrica - ${equipo.descripcion} ${equipo.marca_modelo || ""} - Serie: ${equipo.numero_serie}`,
          diagnostico: "RIC37 - Seguridad eléctrica",
          tipo_mantenimiento: "Correctivo",
          descripcion: equipo.descripcion,
          marca_modelo: equipo.marca_modelo,
          numero_serie: equipo.numero_serie,
          area: equipo.area || personal?.area || "",
          servicio: equipo.servicio,
          subservicio: equipo.sub_servicio,
          asignado: personal?.nombre || "",
          solicitado_por: personal?.nombre || "",
          origen: "interno",
          solucion: ""
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudo crear el mantenimiento correctivo para RIC37");

      const id = data.ric01_id || data.id;
      if (!id) throw new Error("El mantenimiento fue creado pero no se recibió su ID.");

      localStorage.setItem("tareaActiva", JSON.stringify({
        ...data,
        id,
        ric01_id: id,
        equipo_id: equipo.id,
        numero_serie: equipo.numero_serie,
        descripcion: equipo.descripcion,
        marca_modelo: equipo.marca_modelo,
        area: equipo.area || personal?.area || "",
        servicio: equipo.servicio,
        sub_servicio: equipo.sub_servicio,
        tipo_mantenimiento: "Correctivo",
        diagnostico: "RIC37 - Seguridad eléctrica",
        asignado: personal?.nombre || "",
        origen_ric37: true
      }));

      setVista("ric37");
    } catch (err) {
      console.error("Error iniciando RIC37:", err);
      alert(err.message || "No se pudo iniciar RIC37.");
    }
  };

  const abrirRIC44 = () => {
    if (!equipo) return alert("Primero seleccione un equipo.");
    localStorage.setItem("tareaActiva", JSON.stringify({
      id: equipo.mantenimiento_id || null,
      ric01_id: equipo.mantenimiento_id || null,
      equipo_id: equipo.id,
      numero_serie: equipo.numero_serie,
      descripcion: equipo.descripcion,
      marca_modelo: equipo.marca_modelo,
      area: equipo.area,
      servicio: equipo.servicio,
      sub_servicio: equipo.sub_servicio,
      tipo_mantenimiento: equipo.tipo_mantenimiento || ""
    }));
    setVista("ric44");
  };

  const continuarMantenimientoAbierto = async (m) => {
    const esPreventivo = String(m?.tipo_mantenimiento || "").trim().toLowerCase() === "preventivo";
    const protocolo = esPreventivo
      ? obtenerProtocoloMantenimiento("preventivo", equipo?.descripcion)
      : null;

    // Un preventivo con protocolo se retoma siempre desde su formulario RIC.
    // Solo los preventivos sin protocolo y los correctivos usan el formulario general.
    if (protocolo) {
      await retomarPreventivoConRIC(m);
      return;
    }

    setMantenimientoEnEdicion(m);
    setTipoMantenimiento(m.tipo_mantenimiento || "");
    setDiagnosticoSeleccionado(m.diagnostico || "");
    setObservaciones(m.solucion || "");
    setDescripcion(m.descripcion || "");
    if ((m.tipo_mantenimiento || "").trim().toLowerCase() === "correctivo") cargarDiagnosticos();
    setMostrarForm(true);
  };

  const abrirFinalizarMantenimiento = (m) => {
    const abiertos = Array.isArray(equipo?.mantenimientos_abiertos) ? equipo.mantenimientos_abiertos : [];
    const quedanOtros = abiertos.filter((x) => x.id !== m.id).length > 0;
    setMantenimientoParaFinalizar(m);
    setEstadoFinal(quedanOtros ? (equipo?.estado || "") : "");
    setMostrarFinalizar(true);
  };

  const limpiarTransferenciaRepuesto = () => {
    setTransferenciaRepuesto(null);
    setCantidadTransferenciaRepuesto("");
    setObservacionTransferenciaRepuesto("");
  };

  const cerrarRepuestos = (forzar = false) => {
    if ((guardandoRepuestos || solicitandoTransferenciaRepuesto) && !forzar) return;
    setMostrarRepuestos(false);
    setMantenimientoRepuestos(null);
    setExistenciasRepuestos([]);
    setTodasExistenciasRepuestos([]);
    setBusquedaRepuestos("");
    setRepuestoItemId("");
    setRepuestoCantidad("");
    setRepuestosSeleccionados([]);
    setErrorRepuestos("");
    setMensajeTransferenciaRepuesto("");
    limpiarTransferenciaRepuesto();
  };

  const abrirRepuestos = async (mantenimiento) => {
    if (!mantenimiento?.id) return alert("No se pudo identificar el mantenimiento.");
    if (!areaPersonal) return alert("El técnico no tiene un área asignada.");

    setMantenimientoRepuestos(mantenimiento);
    setRepuestoItemId("");
    setRepuestoCantidad("");
    setRepuestosSeleccionados([]);
    setBusquedaRepuestos("");
    setErrorRepuestos("");
    setMensajeTransferenciaRepuesto("");
    limpiarTransferenciaRepuesto();
    setMostrarRepuestos(true);
    setCargandoRepuestos(true);

    try {
      const res = await fetch(`${STOCK_API}/existencias`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "No se pudieron obtener las existencias");
      const lista = Array.isArray(data) ? data : [];
      setTodasExistenciasRepuestos(lista);

      const disponibles = lista
        .filter((e) => String(e.area || "").trim().toUpperCase() === areaPersonal)
        .filter((e) => Number(e.cantidad || 0) > 0)
        .sort((a, b) => String(a.descripcion || "").localeCompare(String(b.descripcion || ""), "es"));
      setExistenciasRepuestos(disponibles);
    } catch (err) {
      console.error("Error cargando repuestos:", err);
      setErrorRepuestos(err.message || "No se pudieron cargar los repuestos");
    } finally {
      setCargandoRepuestos(false);
    }
  };

  const agregarRepuesto = () => {
    setErrorRepuestos("");
    const itemId = Number(repuestoItemId);
    const cantidad = Number(repuestoCantidad);
    const existencia = existenciasRepuestos.find((e) => Number(e.item_id || e.id) === itemId);
    if (!existencia) return setErrorRepuestos("Seleccione un repuesto.");
    if (!Number.isFinite(cantidad) || cantidad <= 0) return setErrorRepuestos("Ingrese una cantidad válida.");
    const yaAgregado = repuestosSeleccionados.find((r) => r.item_id === itemId);
    const cantidadTotal = cantidad + Number(yaAgregado?.cantidad || 0);
    const disponible = Number(existencia.cantidad || 0);
    if (cantidadTotal > disponible) return setErrorRepuestos(`Stock insuficiente. Disponible: ${disponible} ${existencia.unidad || ""}`);
    const repuesto = { item_id: itemId, codigo: existencia.codigo || "", descripcion: existencia.descripcion || "Repuesto", unidad: existencia.unidad || "", cantidad: cantidadTotal, disponible };
    setRepuestosSeleccionados((actuales) => {
      const existe = actuales.some((r) => r.item_id === itemId);
      return existe ? actuales.map((r) => r.item_id === itemId ? repuesto : r) : [...actuales, repuesto];
    });
    setRepuestoItemId("");
    setRepuestoCantidad("");
  };

  const quitarRepuesto = (itemId) => setRepuestosSeleccionados((actuales) => actuales.filter((r) => r.item_id !== itemId));

  const confirmarRepuestos = async () => {
    if (!mantenimientoRepuestos?.id) return setErrorRepuestos("No se identificó el mantenimiento.");
    if (repuestosSeleccionados.length === 0) return setErrorRepuestos("Agregue al menos un repuesto.");
    const detalle = repuestosSeleccionados.map((r) => `${r.descripcion}: ${r.cantidad} ${r.unidad || ""}`).join("\n");
    if (!window.confirm(`¿REGISTRAR ESTOS REPUESTOS EN EL MANTENIMIENTO #${mantenimientoRepuestos.id}?\n\n${detalle}`)) return;
    setGuardandoRepuestos(true);
    setErrorRepuestos("");
    let registrados = 0;
    try {
      for (const repuesto of repuestosSeleccionados) {
        const res = await fetch(`${STOCK_API}/salidas`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ item_id: repuesto.item_id, area: areaPersonal, cantidad: Number(repuesto.cantidad), tipo: "CONSUMO", ric01_id: Number(mantenimientoRepuestos.id), personal_id: personal?.id || null, personal_nombre: personal?.nombre || null, observacion: `REPUESTO UTILIZADO EN MANTENIMIENTO #${mantenimientoRepuestos.id} - ${equipo?.descripcion || "EQUIPO"} - SERIE ${equipo?.numero_serie || "-"}` })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          const prefijo = registrados > 0 ? `${registrados} repuesto(s) ya fueron registrados. ` : "";
          throw new Error(prefijo + (data.error || `No se pudo registrar ${repuesto.descripcion}`));
        }
        registrados += 1;
      }
      alert(`✅ ${registrados} repuesto(s) registrado(s) en el mantenimiento #${mantenimientoRepuestos.id}`);
      cerrarRepuestos(true);
    } catch (err) {
      console.error("Error registrando repuestos:", err);
      setErrorRepuestos(err.message || "No se pudieron registrar los repuestos");
    } finally {
      setGuardandoRepuestos(false);
    }
  };


  const solicitarTransferenciaDesdeMantenimiento = async () => {
    if (!transferenciaRepuesto) return setErrorRepuestos("Seleccione un repuesto de otra área.");

    const cantidad = Number(cantidadTransferenciaRepuesto);
    const disponible = Number(transferenciaRepuesto.cantidad || 0);

    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      return setErrorRepuestos("La cantidad a transferir debe ser un número entero mayor que cero.");
    }

    if (cantidad > disponible) {
      return setErrorRepuestos(
        `Stock insuficiente en ${transferenciaRepuesto.area}. Disponible: ${disponible} ${transferenciaRepuesto.unidad || ""}`
      );
    }

    try {
      setSolicitandoTransferenciaRepuesto(true);
      setErrorRepuestos("");
      setMensajeTransferenciaRepuesto("");

      const res = await fetch(`${STOCK_API}/transferencias`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item_id: Number(transferenciaRepuesto.item_id || transferenciaRepuesto.id),
          cantidad,
          area_origen: String(transferenciaRepuesto.area || "").trim().toUpperCase(),
          area_destino: areaPersonal,
          solicitado_por_id: personal?.id || null,
          solicitado_por_nombre: personal?.nombre || null,
          observacion: [
            observacionTransferenciaRepuesto.trim(),
            mantenimientoRepuestos?.id
              ? `SOLICITADO DESDE MANTENIMIENTO #${mantenimientoRepuestos.id}`
              : ""
          ].filter(Boolean).join(" - ")
        })
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo solicitar la transferencia.");

      setMensajeTransferenciaRepuesto(
        `✅ Transferencia solicitada a ${transferenciaRepuesto.area}. Queda pendiente de aprobación por el área origen.`
      );
      limpiarTransferenciaRepuesto();
    } catch (err) {
      console.error("Error solicitando transferencia desde mantenimiento:", err);
      setErrorRepuestos(err.message || "No se pudo solicitar la transferencia.");
    } finally {
      setSolicitandoTransferenciaRepuesto(false);
    }
  };

  const guardarMantenimiento = async () => {
    if (guardandoMantenimientoRef.current) return;

    if (!equipo?.servicio || !equipo?.sub_servicio) {
      alert("⚠️ No se puede iniciar el mantenimiento.\n\nEl equipo debe tener asignados Servicio y Subservicio.");
      return;
    }
    // Avisar antes de crear un preventivo sin protocolo RIC asociado.
    // La tarea se crea normalmente si el técnico confirma.
    if (
      !mantenimientoEnEdicion?.id &&
      tipoMantenimiento?.trim().toLowerCase() === "preventivo" &&
      !obtenerProtocoloMantenimiento(tipoMantenimiento, equipo?.descripcion)
    ) {
      const confirmar = window.confirm(
        "⚠️ Este equipo no tiene un protocolo RIC asociado.\\n\\n" +
        "Se iniciará y guardará la tarea de mantenimiento preventivo, " +
        "pero no se abrirá ningún formulario RIC.\\n\\n" +
        "¿Desea continuar?"
      );
      if (!confirmar) return;
    }

    guardandoMantenimientoRef.current = true;
    setGuardandoMantenimiento(true);

    try {
      const tareaGuardada = localStorage.getItem("tareaActiva");
      const tareaActiva = tareaGuardada ? JSON.parse(tareaGuardada) : null;
      const esPreventivo = tipoMantenimiento?.trim().toLowerCase() === "preventivo";
      const mantenimientoContinuar = mantenimientoEnEdicion;
      const continuar = Boolean(mantenimientoContinuar?.id);
      const protocolo = obtenerProtocoloMantenimiento(tipoMantenimiento, equipo?.descripcion);
      let res;
      if (continuar) {
        res = await fetch(`${API_URL.Ric01}/${mantenimientoContinuar.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ diagnostico: diagnosticoSeleccionado, descripcion, solucion: observaciones, fecha_comp: getFechaLocal() }) });
      } else if (esPreventivo) {
        res = await fetch(API_URL.Ric01, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usuario: personal.nombre, fecha: getFechaLocal(), tarea: `Mantenimiento ${tipoMantenimiento} - ${equipo.descripcion} ${equipo.marca_modelo} - Serie: ${equipo.numero_serie}`, diagnostico: diagnosticoSeleccionado, tipo_mantenimiento: tipoMantenimiento, descripcion: equipo.descripcion, marca_modelo: equipo.marca_modelo, numero_serie: equipo.numero_serie, area: equipo.area || personal.area, servicio: equipo.servicio, subservicio: equipo.sub_servicio, asignado: personal.nombre, solicitado_por: personal.nombre, origen: "interno", solucion: observaciones }) });
      } else if (tareaActiva) {
        res = await fetch(`${API_URL.Ric01}/${tareaActiva.id}/iniciar-mantenimiento`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ diagnostico: diagnosticoSeleccionado, tipo_mantenimiento: tipoMantenimiento, descripcion: equipo.descripcion, marca_modelo: equipo.marca_modelo, numero_serie: equipo.numero_serie, servicio: equipo.servicio, subservicio: equipo.sub_servicio, asignado: personal.nombre, solucion: observaciones }) });
      } else {
        res = await fetch(API_URL.Ric01, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ usuario: personal.nombre, fecha: getFechaLocal(), tarea: `Mantenimiento ${tipoMantenimiento} - ${equipo.descripcion} ${equipo.marca_modelo} - Serie: ${equipo.numero_serie}`, diagnostico: diagnosticoSeleccionado, tipo_mantenimiento: tipoMantenimiento, descripcion: equipo.descripcion, marca_modelo: equipo.marca_modelo, numero_serie: equipo.numero_serie, area: personal.area, servicio: equipo.servicio, subservicio: equipo.sub_servicio, asignado: personal.nombre, solicitado_por: personal.nombre, origen: "interno", solucion: observaciones }) });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al guardar el mantenimiento");
      if (protocolo && !continuar) {
        localStorage.setItem("tareaActiva", JSON.stringify({ ...data, tipo_mantenimiento: tipoMantenimiento, descripcion: equipo.descripcion, marca_modelo: equipo.marca_modelo, numero_serie: equipo.numero_serie, area: equipo.area || personal.area, servicio: equipo.servicio, subservicio: equipo.sub_servicio, asignado: personal.nombre, diagnostico: diagnosticoSeleccionado }));
        setMostrarForm(false); setTipoMantenimiento(""); setDiagnosticoSeleccionado(""); setObservaciones(""); setDescripcion(""); setMantenimientoEnEdicion(null); setVista(protocolo.vista); return;
      }
      alert(continuar ? `Mantenimiento #${mantenimientoContinuar.id} actualizado ✅` : "Mantenimiento iniciado ✅");
      setMostrarForm(false); setTipoMantenimiento(""); setDiagnosticoSeleccionado(""); setObservaciones(""); setDescripcion(""); setMantenimientoEnEdicion(null); localStorage.removeItem("tareaActiva"); setEquipo(null); setSerie("");
    } catch (err) {
      console.error("ERROR COMPLETO:", err);
      alert(err.message || "Error al guardar el mantenimiento");
    } finally {
      guardandoMantenimientoRef.current = false;
      setGuardandoMantenimiento(false);
    }
  };

  const finalizarMantenimiento = async () => {
    if (!mantenimientoParaFinalizar?.id) return alert("Seleccione un mantenimiento para finalizar");
    const abiertos = Array.isArray(equipo?.mantenimientos_abiertos) ? equipo.mantenimientos_abiertos : [];
    const quedanOtros = abiertos.filter((x) => x.id !== mantenimientoParaFinalizar.id).length > 0;
    const estadoAEnviar = quedanOtros ? equipo?.estado : estadoFinal;
    if (!estadoAEnviar) return alert("Seleccione un estado para el equipo");
    try {
      const fechaFin = new Date().toISOString().slice(0, 19).replace("T", " ");
      const numeroSerie = equipo.numero_serie;
      const res = await fetch(`${API_URL.Ric01}/finalizar/${mantenimientoParaFinalizar.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fecha_fin: fechaFin, estado: estadoAEnviar, numero_serie: numeroSerie, usuario: personal.nombre }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Error al finalizar mantenimiento");
      alert(`✅ Mantenimiento #${mantenimientoParaFinalizar.id} finalizado`);
      setMostrarFinalizar(false); setEstadoFinal(""); setMantenimientoParaFinalizar(null); setMostrarForm(false); setTipoMantenimiento(""); setDiagnosticoSeleccionado(""); setObservaciones(""); setDescripcion(""); setMantenimientoEnEdicion(null); localStorage.removeItem("tareaActiva"); await buscarEquipo(numeroSerie);
    } catch (err) {
      console.error(err);
      alert(err.message);
    }
  };

  const cargarDiagnosticos = async () => {
    try { const res = await fetch(API_URL.DiagnosticosRIC02); const data = await res.json(); setDiagnosticos(data); } catch { alert("Error cargando diagnósticos"); }
  };

  const handleTipoChange = (value) => { setTipoMantenimiento(value); if (value === "Correctivo") cargarDiagnosticos(); };

  const buscarCoincidencias = async (texto = serie) => {
    const termino = String(texto || "").trim();

    if (!termino) {
      setCoincidencias([]);
      setEquipo(null);
      setError("Ingrese un número de serie o parte del mismo.");
      return;
    }

    try {
      setError("");
      const res = await fetch(
        `${API_URL.Base}/buscar-equipos?q=${encodeURIComponent(termino)}`
      );
      if (!res.ok) throw new Error("Error buscando equipos");

      const data = await res.json();
      const lista = Array.isArray(data) ? data : [];

      const exacto = lista.find(
        (item) =>
          String(item.numero_serie || "").trim().toLowerCase() ===
          termino.toLowerCase()
      );

      if (exacto) {
        setCoincidencias([]);
        await buscarEquipo(exacto.numero_serie);
        return;
      }

      setEquipo(null);
      setCoincidencias(lista);

      if (lista.length === 0) {
        setError("No se encontraron equipos.");
      }
    } catch (err) {
      console.error(err);
      setEquipo(null);
      setCoincidencias([]);
      setError("No se pudo realizar la búsqueda.");
    }
  };

  const buscarEquipo = async (serieBuscar = serie) => {
    const serieFinal = typeof serieBuscar === "string" ? serieBuscar : serie;
    if (!serieFinal) return;
    try {
      const res = await fetch(`${API_URL.BuscarEquipo}/${encodeURIComponent(serieFinal)}`);
      if (!res.ok) throw new Error("No encontrado");
      const data = await res.json();
      const tareaGuardada = localStorage.getItem("tareaActiva");
      if (tareaGuardada) { const tarea = JSON.parse(tareaGuardada); if (tarea.numero_serie !== data.numero_serie) localStorage.removeItem("tareaActiva"); }
      setEquipo(data); setError(""); setEstadisticasEquipo(null); setMostrarEstadisticas(false); setMantenimientoEnEdicion(null); setMostrarForm(false); setTipoMantenimiento(""); setDiagnosticoSeleccionado(""); setObservaciones(""); setDescripcion(""); setSerie(serieFinal);
    } catch (err) { setEquipo(null); setEstadisticasEquipo(null); setMostrarEstadisticas(false); setMantenimientoEnEdicion(null); setError("Equipo no encontrado"); }
  };

  const verHistorial = async () => {
    if (!equipo?.numero_serie) return;
    try { setCargandoHistorial(true); const res = await fetch(`${API_URL.HistorialEquipo}/${equipo.numero_serie}/historial`); if (!res.ok) throw new Error("Error obteniendo historial"); setHistorial(await res.json()); setMostrarHistorial(true); } catch (err) { console.error(err); alert("No se pudo obtener el historial."); } finally { setCargandoHistorial(false); }
  };

  const imprimirHistorial = () => { if (!equipo?.numero_serie) return; window.open(`${API_URL.HistorialEquipo}/${equipo.numero_serie}/historial/pdf`, "_blank"); };

  const abrirPDFHistorialAptitud = async (id) => {
    try {
      const token = localStorage.getItem("personal_token");
      if (!token) throw new Error("La sesión del personal no está disponible.");
      const base = API_URL.AuCardio || `${API_URL.Base}/api/au-cardio`;
      const res = await fetch(`${base}/${id}/pdf`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo generar el informe AU Cardio.");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error) {
      console.error("Error abriendo PDF AU Cardio desde historial:", error);
      alert(error.message || "No se pudo abrir el informe AU Cardio.");
    }
  };

  return (
    <div className="p-4 max-w-md mx-auto">
      <button onClick={cargarEquiposProximos} className="w-full mb-4 bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-xl shadow">{cargandoProximos ? "Consultando..." : "🟠 Ver preventivos próximos a vencer"}<span className="ml-2 font-bold">({cantidadProximos})</span></button>
      <button onClick={cargarEquiposVencidos} className="w-full mb-4 bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-4 rounded-xl shadow">{cargandoVencidos ? "Consultando..." : "⚠️ Ver mantenimientos vencidos"}<span className="ml-2 font-bold">({cantidadVencidos})</span></button>

      {mostrarProximos && <div className="bg-white rounded-2xl shadow-md p-4 mb-6"><div className="flex justify-between items-center mb-4"><h2 className="text-xl font-bold text-gray-800">Preventivos próximos a vencer</h2><span className="ml-2 font-bold text-orange-600">({cantidadProximos})</span><button onClick={() => setMostrarProximos(false)} className="text-gray-500 hover:text-gray-800 font-bold">✕</button></div>{equiposProximos.length === 0 ? <p className="text-green-600 font-semibold">✓ No hay preventivos que venzan en los próximos 30 días.</p> : <div className="space-y-3">{equiposProximos.map((e) => { const diasRestantes = diferenciaDiasCalendario(e.proximo_mant); return <div key={e.id} className="border rounded-xl p-4 hover:bg-gray-50"><div className="flex justify-between items-start gap-2"><div><p className="font-bold text-gray-800">{e.descripcion}</p><p className="text-sm text-gray-600">{e.marca_modelo || "Sin marca/modelo"}</p><p className="text-sm"><strong>Nº serie:</strong> {e.numero_serie}</p><p className="text-sm"><strong>Servicio:</strong> {e.servicio || "Sin asignar"}</p><p className="text-sm"><strong>Sub Servicio:</strong> {e.sub_servicio || "Sin asignar"}</p><p className="text-sm"><strong>Área:</strong> {e.area || "Sin asignar"}</p></div><div className="text-right"><p className="text-sm text-gray-600">Último mantenimiento</p><p className="font-semibold">{e.ultimo_mant ? mostrarFecha(e.ultimo_mant) : "-"}</p><p className="text-sm text-gray-600 mt-2">Próximo mantenimiento</p><p className="font-bold text-orange-600">{mostrarFecha(e.proximo_mant)}</p><p className="text-sm font-semibold text-orange-600">{diasRestantes === null ? "Fecha de vencimiento inválida" : `Vence en ${diasRestantes} días`}</p></div></div><button onClick={() => { setMostrarProximos(false); buscarEquipo(e.numero_serie); }} className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-xl">Ver equipo</button></div>; })}</div>}</div>}

      {mostrarVencidos && <div className="bg-white rounded-2xl shadow-md p-4 mb-6"><div className="flex justify-between items-center mb-4"><h2 className="text-xl font-bold text-gray-800">Equipos con mantenimiento vencido</h2><span className="ml-2 font-bold text-red-600">({cantidadVencidos})</span><button onClick={() => setMostrarVencidos(false)} className="text-gray-500 hover:text-gray-800 font-bold">✕</button></div>{equiposVencidos.length === 0 ? <p className="text-green-600 font-semibold">✓ No hay equipos con mantenimiento vencido.</p> : <div className="space-y-3">{equiposVencidos.map((e) => { const diasVencido = diferenciaDiasCalendario(e.proximo_mant); return <div key={e.id} className="border rounded-xl p-4 hover:bg-gray-50"><div className="flex justify-between items-start gap-2"><div><p className="font-bold text-gray-800">{e.descripcion}</p><p className="text-sm text-gray-600">{e.marca_modelo || "Sin marca/modelo"}</p><p className="text-sm"><strong>Nº serie:</strong> {e.numero_serie}</p><p className="text-sm"><strong>Servicio:</strong> {e.servicio || "Sin asignar"}</p><p className="text-sm"><strong>Sub Servicio:</strong> {e.sub_servicio || "Sin asignar"}</p><p className="text-sm"><strong>Área:</strong> {e.area || "Sin asignar"}</p></div><div className="text-right"><p className="text-sm text-gray-600">Último mantenimiento</p><p className="font-semibold">{e.ultimo_mant ? mostrarFecha(e.ultimo_mant) : "-"}</p><p className="text-sm text-gray-600 mt-2">Próximo mantenimiento</p><p className="font-bold text-red-600">{mostrarFecha(e.proximo_mant)}</p><p className="text-sm font-semibold text-red-600">{diasVencido === null ? "Fecha de vencimiento inválida" : `Vencido hace ${Math.abs(diasVencido)} días`}</p></div></div><button onClick={() => { setMostrarVencidos(false); buscarEquipo(e.numero_serie); }} className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2 rounded-xl">Ver equipo</button></div>; })}</div>}</div>}

      <button onClick={() => setMostrarPorServicio(true)} className="w-full mb-4 bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-4 rounded-xl shadow">📋 Ver equipos por servicio</button>
      {mostrarPorServicio && <EquiposPorServicio personal={personal} buscarEquipo={buscarEquipo} onCerrar={() => setMostrarPorServicio(false)} setVista={setVista} />}
      <h1 className="text-xl font-bold mb-4">🔧 Búsqueda de Equipos</h1>
      <div className="flex items-center gap-2">
        <input
          type="text"
          value={serie}
          onChange={(e) => {
            setSerie(e.target.value);
            setCoincidencias([]);
            setError("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") buscarCoincidencias();
          }}
          placeholder="Número de serie completo o parcial..."
          className="flex-1 border rounded px-3 py-2"
        />
      </div>
      <div className="flex gap-2"><button onClick={() => buscarCoincidencias()} className="flex-1 bg-green-600 text-white px-4 py-2 rounded-xl">🔍 Buscar</button><button onClick={() => setVista("nuevoEquipo")} className="bg-blue-600 text-white px-4 py-2 rounded-xl">➕ Nuevo</button></div>
      {localStorage.getItem("tareaActiva") && <div className="bg-yellow-100 p-2 rounded mb-3">🔧 Iniciando mantenimiento desde tarea</div>}
      {coincidencias.length > 0 && <div className="border rounded bg-white shadow max-h-64 overflow-y-auto mt-1">{coincidencias.map((item) => <div key={item.id} onClick={() => { setSerie(item.numero_serie); setCoincidencias([]); buscarEquipo(item.numero_serie); }} className="p-2 border-b cursor-pointer hover:bg-blue-100"><div className="font-semibold">{item.descripcion}</div><div className="text-sm text-gray-600">{item.marca_modelo}</div><div className="text-sm">Serie: <b>{item.numero_serie}</b></div><div className="text-xs text-gray-500">{item.servicio}</div></div>)}</div>}

      {equipo && <div className="bg-white shadow rounded-xl p-3 mt-3">
        <p><b>Equipo:</b> {equipo.descripcion}</p><p><b>Marca:</b> {equipo.marca_modelo}</p><p><b>Serie:</b> {equipo.numero_serie}</p><p><b>Servicio:</b> {equipo.servicio}</p><p><b>Sub Servicio:</b> {equipo.sub_servicio}</p><p><b>Área:</b> {equipo.area}</p><p><b>Estado:</b> {equipo.estado}</p>
        <div className="mt-4 flex justify-center">{equipo.imagen ? <img src={equipo.imagen} alt="Equipo" className="max-w-full w-96 max-h-72 object-contain rounded-lg border shadow cursor-pointer" onClick={() => window.open(equipo.imagen, "_blank")} /> : <div className="w-96 h-60 border-2 border-dashed rounded-lg flex items-center justify-center text-gray-500 bg-gray-100">Sin fotografía</div>}</div>
        <div className="mt-2"><button onClick={() => inputImagenRef.current.click()} className="bg-blue-500 text-white px-4 py-2 rounded-xl w-full">📷 Imágen</button><button onClick={() => { localStorage.setItem("equipoEditar", JSON.stringify(equipo)); setVista("nuevoEquipo"); }} className="bg-orange-500 text-white px-4 py-2 rounded-xl w-full mt-2">✏️ Editar equipo</button></div>
        <p className="text-sm font-semibold mb-1 mt-2">Cambiar estado:</p><select value={equipo.estado || ""} onChange={(e) => cambiarEstado(equipo.id, e.target.value)} className="w-full border rounded px-2 py-1 text-sm"><option value="">Seleccionar estado</option>{estados.map((est) => <option key={est.id} value={est.estado}>{est.estado}</option>)}</select>
        <p><b>Último mantenimiento preventivo:</b> {equipo.ultimo_mant || "-"}</p>
        <button onClick={cargarEstadisticasEquipo} disabled={cargandoEstadisticas} className="mt-3 w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-400 text-white px-4 py-2 rounded-xl font-semibold">{cargandoEstadisticas ? "📊 Consultando estadísticas..." : mostrarEstadisticas ? "📊 Ocultar estadísticas" : "📊 Ver estadísticas del equipo"}</button>
        {mostrarEstadisticas && estadisticasEquipo && <div className="mt-3"><EstadisticasEquipo equipo={estadisticasEquipo} /></div>}
        <button onClick={verHistorial} className="mt-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl w-full">📋 Historial del equipo</button>
        <button onClick={imprimirHistorial} className="mt-3 w-full bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl">📄 Imprimir historial</button>
        <button onClick={() => { setMantenimientoEnEdicion(null); setTipoMantenimiento(""); setDiagnosticoSeleccionado(""); setObservaciones(""); setDescripcion(""); setMostrarForm(true); }} className="px-4 py-2 rounded-xl w-full mt-3 bg-blue-500 text-white">🛠️ Iniciar mantenimiento</button>
        <button onClick={abrirRIC37} className="px-4 py-2 rounded-xl w-full mt-2 bg-blue-700 hover:bg-blue-800 text-white">⚡ RIC37 - Seguridad eléctrica</button>
        <button onClick={abrirRIC44} className="px-4 py-2 rounded-xl w-full mt-2 bg-orange-600 hover:bg-orange-700 text-white">♻️ RIC44 - Obsolescencia</button>
        {esCardiodesfibrilador(equipo.descripcion) && (
          <button
            onClick={() => {
              localStorage.setItem("equipoAptitudCardio", JSON.stringify(equipo));
              setVista("au_cardio");
            }}
            className="px-4 py-2 rounded-xl w-full mt-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold"
          >
            ❤️ Aptitud de uso - Cardiodesfibrilador
          </button>
        )}

        {equipo.estado?.toLowerCase() !== "activo" && equipo.mantenimiento_id && <div className="bg-yellow-50 border border-yellow-300 rounded p-2 mt-2 text-sm"><p>🔧 Mantenimiento abierto #{equipo.mantenimiento_id}</p>{equipo.tipo_mantenimiento && <p>Tipo: {equipo.tipo_mantenimiento}</p>}{equipo.diagnostico && <p>Diagnóstico: {equipo.diagnostico}</p>}</div>}
        {Array.isArray(equipo.mantenimientos_abiertos) && equipo.mantenimientos_abiertos.length > 0 && <div className="mt-3"><p className="font-bold text-gray-800 mb-2">🔧 Mantenimientos abiertos ({equipo.mantenimientos_abiertos.length})</p><div className="space-y-2">{equipo.mantenimientos_abiertos.map((m) => <div key={m.id} className="border border-yellow-300 bg-yellow-50 rounded-xl p-3 text-sm"><div className="flex justify-between items-center"><strong>Mantenimiento #{m.id}</strong><span className="text-orange-600 font-semibold">ABIERTO</span></div><p><strong>Tipo:</strong> {m.tipo_mantenimiento || "Sin especificar"}</p>{String(m.diagnostico || "").toUpperCase().includes("RIC37") && <p className="mt-1 font-semibold text-blue-800">⚡ Correctivo generado por RIC37 - Seguridad eléctrica</p>}{m.diagnostico && <p><strong>Diagnóstico:</strong> {m.diagnostico}</p>}{Array.isArray(m.consumos) && m.consumos.length > 0 && <div className="mt-2 bg-cyan-50 border border-cyan-200 rounded-lg p-2"><p className="font-bold text-cyan-900">🔩 Repuestos e insumos utilizados</p>{m.consumos.map(x => <p key={x.id} className="text-xs mt-1">{x.codigo ? x.codigo + " · " : ""}{x.descripcion} — {x.cantidad} {x.unidad || "unidad"}{x.personal_nombre ? " · " + x.personal_nombre : ""}</p>)}</div>}{Array.isArray(m.consumos) && m.consumos.length > 0 && <div className="mt-2 rounded-lg border border-cyan-200 bg-cyan-50 p-2"><p className="font-bold text-cyan-800 mb-1">🔩 Repuestos e insumos utilizados</p>{m.consumos.map(consumo => <p key={consumo.id} className="text-xs">{consumo.codigo ? `${consumo.codigo} · ` : ""}{consumo.descripcion} — {consumo.cantidad} {consumo.unidad || "unidad"}{consumo.personal_nombre ? ` · ${consumo.personal_nombre}` : ""}</p>)}</div>}{m.fecha && <p><strong>Inicio:</strong> {formatTimestamp(m.fecha)}</p>}{m.asignado && <p><strong>Técnico:</strong> {m.asignado}</p>}<div className="grid grid-cols-2 gap-2 mt-2"><button onClick={() => continuarMantenimientoAbierto(m)} className="bg-yellow-500 hover:bg-yellow-600 text-white px-3 py-2 rounded-xl font-semibold">{String(m.tipo_mantenimiento || "").trim().toLowerCase() === "preventivo" && obtenerProtocoloMantenimiento("preventivo", equipo?.descripcion) ? "↩️ Retomar protocolo RIC" : "🔧 Continuar"}</button><button onClick={() => abrirFinalizarMantenimiento(m)} className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-xl font-semibold">✅ Finalizar</button><button onClick={() => abrirRepuestos(m)} className="col-span-2 bg-cyan-700 hover:bg-cyan-800 text-white px-3 py-2 rounded-xl font-semibold">🔩 Usar repuestos</button></div></div>)}</div></div>}
      </div>}

      {error && <p className="text-red-500 mt-3">{error}</p>}
      {mostrarForm && <div className="bg-gray-100 p-3 rounded-xl mt-3">{mantenimientoEnEdicion && <div className="bg-yellow-50 border border-yellow-300 rounded p-2 mb-2"><p className="font-bold">🔧 Continuando mantenimiento #{mantenimientoEnEdicion.id}</p><p>Tipo: <strong>{mantenimientoEnEdicion.tipo_mantenimiento || "Sin especificar"}</strong></p>{mantenimientoEnEdicion.diagnostico && <p>Diagnóstico: <strong>{mantenimientoEnEdicion.diagnostico}</strong></p>}{mantenimientoEnEdicion.fecha && <p className="text-sm text-gray-600">Iniciado: <strong>{formatTimestamp(mantenimientoEnEdicion.fecha)}</strong></p>}</div>}{!mantenimientoEnEdicion && <select value={tipoMantenimiento} onChange={(e) => handleTipoChange(e.target.value)} className="w-full border p-2 rounded-xl mb-2"><option value="">Seleccionar tipo</option><option value="Correctivo">Correctivo</option><option value="Preventivo">Preventivo</option><option value="Verificación">Verificación</option></select>}{!mantenimientoEnEdicion && tipoMantenimiento === "Correctivo" && <select value={diagnosticoSeleccionado} onChange={(e) => setDiagnosticoSeleccionado(e.target.value)} className="w-full border p-2 rounded-xl mb-2"><option value="">Seleccionar diagnóstico</option>{diagnosticos.map((d, i) => <option key={i} value={d.diagnostico}>{d.diagnostico}</option>)}</select>}<textarea value={observaciones} onChange={(e) => setObservaciones(e.target.value)} placeholder="Ingrese solución / avance realizado..." className="w-full border p-2 rounded-xl mb-2" rows={4} /><button onClick={guardarMantenimiento} disabled={guardandoMantenimiento} className="bg-green-500 disabled:bg-green-300 text-white px-4 py-2 rounded-xl w-full disabled:cursor-wait">{guardandoMantenimiento ? "Guardando..." : "💾 Guardar"}</button></div>}

      {mostrarHistorial && <div className="fixed inset-0 bg-black/50 flex justify-center items-center z-50"><div className="bg-white rounded-xl shadow-xl w-11/12 max-w-6xl max-h-[85vh] overflow-hidden"><div className="flex justify-between items-center p-4 border-b"><h2 className="text-xl font-bold">📋 Historial del equipo</h2><button onClick={() => setMostrarHistorial(false)} className="text-red-600 font-bold">✖</button></div><div className="overflow-auto max-h-[70vh]"><div className="p-4 space-y-4">{historial.map((h) => { let color = "border-gray-300"; let icono = "⚪"; switch ((h.tipo_mantenimiento || "").toLowerCase()) { case "correctivo": color = "border-red-500"; icono = "🔴"; break; case "preventivo": color = "border-green-500"; icono = "🟢"; break; case "calibración": case "calibracion": color = "border-yellow-500"; icono = "🟡"; break; case "instalación": case "instalacion": color = "border-blue-500"; icono = "🔵"; break; default: break; } const esPreventivo = (h.tipo_mantenimiento || "").trim().toLowerCase() === "preventivo"; const tieneRIC37 = !!h.ric37?.id; return <div key={h.id} className={`border-l-8 ${color} bg-white rounded-lg shadow p-4`}><div className="flex justify-between items-center"><h3 className="font-bold text-lg flex items-center gap-2">{icono}{h.tipo_mantenimiento || "Sin tipo"}{h.fin && <span className="text-green-600 text-xl">✅</span>}</h3><span className="text-sm text-gray-500">{formatTimestamp(h.fecha)}</span></div><div className="mt-3 text-sm space-y-2"><p>👤 <strong>Solicitado por:</strong> {h.solicitado_por || h.usuario}</p><p>👨‍🔧 <strong>Técnico:</strong> {h.asignado || "-"}</p>{h.es_aptitud_cardio && <div className="rounded-lg border border-indigo-200 bg-indigo-50 p-3"><p className="font-bold text-indigo-900">Resultado general: {h.resultado_general || "Sin resultado"}</p><div className="mt-3 space-y-2">{(h.etapas || []).map((etapa, i) => <div key={i} className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-2 last:border-0"><span className="font-medium text-gray-800">{etapa.nombre}</span><span className={`text-xs font-bold ${etapa.resultado === "NO CONFORME" ? "text-red-700" : etapa.resultado === "CONFORME" ? "text-green-700" : "text-gray-500"}`}>{etapa.resultado}</span><span className={`text-xs ${etapa.tiene_observaciones ? "font-semibold text-amber-700" : "text-gray-500"}`}>{etapa.tiene_observaciones ? "Con observaciones" : "Sin observaciones"}</span>{etapa.resultado_ric37 && <span className="w-full text-xs font-semibold text-blue-800">Seguridad eléctrica (RIC37): <strong className={etapa.resultado_ric37 === "CONFORME" ? "text-green-700" : etapa.resultado_ric37 === "NO CONFORME" ? "text-red-700" : "text-gray-600"}>{etapa.resultado_ric37}</strong></span>}</div>)}</div><button onClick={() => abrirPDFHistorialAptitud(h.au_cardio_id)} className="mt-3 w-full rounded-xl bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-700">📄 Ver / Descargar informe AU Cardio</button></div>}{!h.es_aptitud_cardio && h.diagnostico && <div className="bg-red-50 rounded p-3"><strong>🩺 Diagnóstico</strong><p className="mt-1 whitespace-pre-wrap">{h.diagnostico}</p></div>}{!h.es_aptitud_cardio && h.solucion && <div className="bg-green-50 rounded p-3"><strong>💡 Solución</strong><p className="mt-1 whitespace-pre-wrap">{h.solucion}</p></div>}{h.observacion && <div className="bg-blue-50 rounded p-3"><strong>📝 Observaciones</strong><p className="mt-1 whitespace-pre-wrap">{h.observacion}</p></div>}{h.calificacion && <p>⭐ <strong>Calificación:</strong> {h.calificacion}</p>}{Array.isArray(h.consumos) && h.consumos.length > 0 && <div className="rounded-lg border border-cyan-200 bg-cyan-50 p-3"><p className="font-bold text-cyan-900 mb-2">🔩 Repuestos e insumos utilizados</p><ul className="space-y-1">{h.consumos.map((x) => <li key={x.id} className="text-sm text-gray-700"><strong>{x.codigo ? x.codigo + " · " : ""}{x.descripcion}</strong> — {x.cantidad} {x.unidad || "unidad"}{x.personal_nombre ? " · Técnico: " + x.personal_nombre : ""}</li>)}</ul></div>}{Array.isArray(h.consumos) && h.consumos.length > 0 && <div className="mt-2 rounded-lg border border-cyan-200 bg-cyan-50 p-3"><p className="font-bold text-cyan-800 mb-1">🔩 Repuestos e insumos utilizados</p>{h.consumos.map(consumo => <p key={consumo.id} className="text-sm">{consumo.codigo ? `${consumo.codigo} · ` : ""}{consumo.descripcion} — {consumo.cantidad} {consumo.unidad || "unidad"}{consumo.personal_nombre ? ` · Técnico: ${consumo.personal_nombre}` : ""}</p>)}</div>}<div className="flex flex-col md:flex-row gap-2 pt-2">{esPreventivo && <button onClick={() => setMantenimientoSeleccionado(h)} className="flex-1 bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded-xl font-semibold">📄 Resumen del mantenimiento</button>}{tieneRIC37 && <button onClick={() => setRic37Seleccionado(h.ric37.id)} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded-xl font-semibold">📋 Resumen RIC37</button>}</div></div></div>; })}</div></div></div></div>}
      {mantenimientoSeleccionado && <ResumenMantenimiento mantenimiento={mantenimientoSeleccionado} onCerrar={() => setMantenimientoSeleccionado(null)} />}
      {ric37Seleccionado && <ResumenRIC37 id={ric37Seleccionado} onCerrar={() => setRic37Seleccionado(null)} />}

      {mostrarFinalizar && mantenimientoParaFinalizar && <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"><div className="bg-white p-5 rounded-xl shadow-xl w-96 max-w-full"><h2 className="text-lg font-bold mb-2">Finalizar mantenimiento #{mantenimientoParaFinalizar.id}</h2><p className="mb-4 text-sm"><strong>Tipo:</strong> {mantenimientoParaFinalizar.tipo_mantenimiento || "Sin especificar"}</p>{Array.isArray(equipo?.mantenimientos_abiertos) && equipo.mantenimientos_abiertos.filter((m) => m.id !== mantenimientoParaFinalizar.id).length > 0 ? <div className="bg-yellow-50 border border-yellow-300 rounded p-3 mb-4 text-sm"><p className="font-semibold">⚠️ El equipo tiene otros mantenimientos abiertos.</p><p>Se cerrará únicamente este mantenimiento y el equipo conservará su estado actual: <strong>{equipo.estado}</strong>.</p></div> : <><p className="mb-2">¿En qué estado queda el equipo?</p><select value={estadoFinal} onChange={(e) => setEstadoFinal(e.target.value)} className="w-full border p-2 rounded mb-4"><option value="">Seleccionar estado</option>{estados.map((est) => <option key={est.id} value={est.estado}>{est.estado}</option>)}</select></>}<div className="flex gap-2"><button onClick={() => { setMostrarFinalizar(false); setEstadoFinal(""); setMantenimientoParaFinalizar(null); }} className="flex-1 bg-gray-500 text-white py-2 rounded">Cancelar</button><button onClick={finalizarMantenimiento} className="flex-1 bg-green-600 text-white py-2 rounded">Confirmar</button></div></div></div>}

      {mostrarRepuestos && mantenimientoRepuestos && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-3">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto p-4">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <h2 className="text-lg font-bold text-gray-800">
                  🔩 Repuestos del mantenimiento #{mantenimientoRepuestos.id}
                </h2>
                <p className="text-sm text-gray-600">
                  {equipo?.descripcion} · Serie {equipo?.numero_serie}
                </p>
                <p className="text-xs text-gray-500">
                  Stock disponible en {areaPersonal || "área sin definir"}
                </p>
              </div>
              <button
                onClick={cerrarRepuestos}
                disabled={guardandoRepuestos || solicitandoTransferenciaRepuesto}
                className="text-gray-500 hover:text-red-600 font-bold text-xl disabled:opacity-50"
              >
                ✕
              </button>
            </div>

            {errorRepuestos && (
              <div className="mb-3 bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-sm">
                {errorRepuestos}
              </div>
            )}

            {cargandoRepuestos ? (
              <div className="py-8 text-center text-gray-500">Cargando repuestos...</div>
            ) : (
              <>
                <div className="mb-3">
                  <label className="block text-sm font-semibold mb-1">Buscar repuesto</label>
                  <input
                    type="text"
                    value={busquedaRepuestos}
                    onChange={(e) => {
                      setBusquedaRepuestos(e.target.value);
                      setRepuestoItemId("");
                      limpiarTransferenciaRepuesto();
                      setMensajeTransferenciaRepuesto("");
                    }}
                    placeholder="Código, descripción o categoría..."
                    className="w-full border rounded-xl px-3 py-2"
                    autoFocus
                  />
                </div>

                {mensajeTransferenciaRepuesto && (
                  <div className="mb-3 bg-green-50 border border-green-200 text-green-800 rounded-xl p-3 text-sm">
                    {mensajeTransferenciaRepuesto}
                  </div>
                )}

                {existenciasRepuestos.length === 0 ? (
                  <div className="py-4 text-center text-gray-500 bg-gray-50 rounded-xl">
                    No hay repuestos con stock disponible en {areaPersonal}.
                  </div>
                ) : existenciasRepuestosFiltradas.length === 0 ? (
                  <div className="py-4 text-center text-gray-500 bg-gray-50 rounded-xl">
                    No se encontraron coincidencias con stock propio en {areaPersonal}.
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-2">
                      <select
                        value={repuestoItemId}
                        onChange={(e) => setRepuestoItemId(e.target.value)}
                        className="w-full border rounded-xl px-3 py-2"
                      >
                        <option value="">Seleccionar repuesto</option>
                        {existenciasRepuestosFiltradas.map((r) => {
                          const id = r.item_id || r.id;
                          return (
                            <option key={`${id}-${r.area}`} value={id}>
                              {r.codigo ? `${r.codigo} · ` : ""}
                              {r.descripcion} — {r.cantidad} {r.unidad}
                            </option>
                          );
                        })}
                      </select>

                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={repuestoCantidad}
                        onChange={(e) => setRepuestoCantidad(e.target.value)}
                        placeholder="Cantidad"
                        className="w-full border rounded-xl px-3 py-2"
                      />
                    </div>

                    <button
                      onClick={agregarRepuesto}
                      className="mt-2 w-full bg-cyan-700 hover:bg-cyan-800 text-white font-semibold py-2 rounded-xl"
                    >
                      ＋ Agregar repuesto
                    </button>
                  </>
                )}

                {busquedaRepuestos.trim() && (
                  <div className="mt-5 border-t pt-4">
                    <div className="mb-2">
                      <p className="font-bold text-gray-800">🔄 Stock disponible en otras áreas</p>
                      <p className="text-xs text-gray-500">
                        Si tu área no dispone del repuesto, podés solicitar una transferencia desde este mantenimiento.
                      </p>
                    </div>

                    {existenciasRepuestosOtrasAreas.length === 0 ? (
                      <div className="bg-gray-50 rounded-xl p-3 text-sm text-gray-500 text-center">
                        No hay coincidencias disponibles en otras áreas.
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-52 overflow-y-auto">
                        {existenciasRepuestosOtrasAreas.map((r) => {
                          const id = Number(r.item_id || r.id);
                          const seleccionada =
                            transferenciaRepuesto &&
                            Number(transferenciaRepuesto.item_id || transferenciaRepuesto.id) === id &&
                            String(transferenciaRepuesto.area || "") === String(r.area || "");

                          return (
                            <div
                              key={`${id}-${r.area}`}
                              className={`border rounded-xl p-3 ${seleccionada ? "border-purple-500 bg-purple-50" : "bg-white"}`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="font-semibold text-sm">
                                    {r.codigo ? `${r.codigo} · ` : ""}
                                    {r.descripcion}
                                  </p>
                                  <p className="text-xs text-gray-600 mt-1">
                                    Área: <strong>{r.area}</strong> · Disponible:{" "}
                                    <strong>{r.cantidad} {r.unidad}</strong>
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTransferenciaRepuesto(r);
                                    setCantidadTransferenciaRepuesto("");
                                    setObservacionTransferenciaRepuesto("");
                                    setErrorRepuestos("");
                                  }}
                                  className="shrink-0 bg-purple-600 hover:bg-purple-700 text-white px-3 py-2 rounded-xl text-xs font-semibold"
                                >
                                  Solicitar
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {transferenciaRepuesto && (
                      <div className="mt-3 border border-purple-300 bg-purple-50 rounded-xl p-3">
                        <p className="font-bold text-purple-900 text-sm">
                          Solicitar desde {transferenciaRepuesto.area}
                        </p>
                        <p className="text-sm text-gray-700 mt-1">
                          {transferenciaRepuesto.codigo ? `${transferenciaRepuesto.codigo} · ` : ""}
                          {transferenciaRepuesto.descripcion}
                        </p>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                          <input
                            type="number"
                            min="1"
                            step="1"
                            value={cantidadTransferenciaRepuesto}
                            onChange={(e) => setCantidadTransferenciaRepuesto(e.target.value)}
                            placeholder="Cantidad"
                            className="w-full border rounded-xl px-3 py-2 bg-white"
                          />
                          <input
                            type="text"
                            value={observacionTransferenciaRepuesto}
                            onChange={(e) => setObservacionTransferenciaRepuesto(e.target.value)}
                            placeholder="Observación opcional"
                            className="w-full border rounded-xl px-3 py-2 bg-white"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-2 mt-3">
                          <button
                            type="button"
                            onClick={limpiarTransferenciaRepuesto}
                            disabled={solicitandoTransferenciaRepuesto}
                            className="bg-gray-500 text-white py-2 rounded-xl disabled:opacity-50"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            onClick={solicitarTransferenciaDesdeMantenimiento}
                            disabled={solicitandoTransferenciaRepuesto || !cantidadTransferenciaRepuesto}
                            className="bg-purple-700 hover:bg-purple-800 text-white py-2 rounded-xl font-semibold disabled:bg-gray-300"
                          >
                            {solicitandoTransferenciaRepuesto ? "Solicitando..." : "Confirmar solicitud"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {repuestosSeleccionados.length > 0 && (
              <div className="mt-4">
                <p className="font-bold text-gray-800 mb-2">
                  Repuestos a utilizar ({repuestosSeleccionados.length})
                </p>
                <div className="space-y-2">
                  {repuestosSeleccionados.map((r) => (
                    <div key={r.item_id} className="border rounded-xl p-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">
                          {r.codigo ? `${r.codigo} · ` : ""}{r.descripcion}
                        </p>
                        <p className="text-sm text-gray-600">
                          Cantidad: <strong>{r.cantidad} {r.unidad}</strong>
                        </p>
                        <p className="text-xs text-gray-500">
                          Disponible: {r.disponible} {r.unidad}
                        </p>
                      </div>
                      <button
                        onClick={() => quitarRepuesto(r.item_id)}
                        disabled={guardandoRepuestos || solicitandoTransferenciaRepuesto}
                        className="shrink-0 bg-red-600 text-white px-3 py-2 rounded-xl text-sm disabled:opacity-50"
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 mt-4">
              <button
                onClick={cerrarRepuestos}
                disabled={guardandoRepuestos || solicitandoTransferenciaRepuesto}
                className="bg-gray-500 text-white py-2 rounded-xl disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarRepuestos}
                disabled={guardandoRepuestos || solicitandoTransferenciaRepuesto || repuestosSeleccionados.length === 0}
                className="bg-green-600 hover:bg-green-700 text-white py-2 rounded-xl font-semibold disabled:bg-gray-300"
              >
                {guardandoRepuestos ? "Registrando..." : "Confirmar consumo"}
              </button>
            </div>
          </div>
        </div>
      )}

      <button onClick={() => setVista("tareas")} className="bg-gray-400 text-white px-4 py-2 rounded-xl w-full mt-4">← Volver</button>
      <input ref={inputImagenRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={subirImagen} />
    </div>
  );
}
