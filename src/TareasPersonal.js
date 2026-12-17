import React, { useEffect, useState } from "react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { API_URL } from "./config";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import RegistroUsuario from "./RegistroUsuario";
import { FaWhatsapp } from "react-icons/fa";
import { FaSearch } from "react-icons/fa";
import GuardiasServicios from "./GuardiasServicios";
import ResumenEstados from "./ResumenEstados";
import RepuestosRIC from "./protocolos/RepuestosRIC";

const API_TAREAS = API_URL.Tareas;
const API_AREAS = API_URL.Areas;

export default function TareasPersonal({ personal, onLogout, setVista }) {
  const [tareas, setTareas] = useState([]);
  const [soluciones, setSoluciones] = useState({});
  const [imagenAmpliada, setImagenAmpliada] = useState(null);
  const [filtro, setFiltro] = useState("pendientes");
  const [areas, setAreas] = useState([]);
  const [modal, setModal] = useState(null);
  const [nuevaArea, setNuevaArea] = useState("");
  const [editando, setEditando] = useState({});
  const [notificacionesActivas, setNotificacionesActivas] = useState(false);
  const [mostrarRegistro, setMostrarRegistro] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [usuarios, setUsuarios] = useState([]);
  const [mostrarUsuarios, setMostrarUsuarios] = useState(false);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState(null);
  const [editUsuario, setEditUsuario] = useState({});
  const [mostrarRic02, setMostrarRic02] = useState(null);
  const [valorRic02, setValorRic02] = useState("");
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [mostrarObservacion, setMostrarObservacion] = useState(false);
  const [observacion, setObservacion] = useState("");
  const [tareaObsId, setTareaObsId] = useState(null);
  const [tareaObservacionActual, setTareaObservacionActual] = useState("");
  const [mostrarGuardias, setMostrarGuardias] = useState(false);
  const [modalPedidoInterno, setModalPedidoInterno] = useState(false);
  const [descripcionInterna, setDescripcionInterna] = useState("");
  const [destinoInterno, setDestinoInterno] = useState("");
  const [prioridadInterna, setPrioridadInterna] = useState("Media");
  const [mostrarPanelControl, setMostrarPanelControl] = useState(false);
  const [mostrarFinalizar, setMostrarFinalizar] = useState(false);
  const [tareaSeleccionada, setTareaSeleccionada] = useState(null);
  const [estadoFinal, setEstadoFinal] = useState("Activo");
  const [estados, setEstados] = useState([]);
  const [estadoSeleccionado, setEstadoSeleccionado] = useState("");
  const [tareaFinalizar, setTareaFinalizar] = useState(null);
  const [actualizandoLista, setActualizandoLista] = useState(false);
  
  const cargarEquipoDesdeTarea = (tarea) => {
  localStorage.setItem("tareaActiva", JSON.stringify(tarea));
  setVista("equipos");
};

  function getFechaLocal() {
    const d = new Date();
    d.setSeconds(0, 0);
    const año = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, "0");
    const dia = String(d.getDate()).padStart(2, "0");
    const hora = String(d.getHours()).padStart(2, "0");
    const min = String(d.getMinutes()).padStart(2, "0");
    return `${año}-${mes}-${dia} ${hora}:${min}`;
  }

  function formatTimestamp(ts) {
    if (!ts) return "";
    if (/^\d{2}\/\d{2}\/\d{4}/.test(ts)) return ts;
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?$/.test(ts)) {
      const [fechaPart, horaPart] = ts.split(" ");
      const [year, month, day] = fechaPart.split("-").map(Number);
      const [hour, min, sec = "00"] = horaPart.split(":");
      return `${String(day).padStart(2,"0")}/${String(month).padStart(2,"0")}/${year}, ${String(hour).padStart(2,"0")}:${String(min).padStart(2,"0")}:${String(sec).padStart(2,"0")}`;
    }
    try {
      const d = new Date(ts);
      const opciones = {
        timeZone: "America/Argentina/Buenos_Aires",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      };
      const partes = new Intl.DateTimeFormat("es-AR", opciones).formatToParts(d);
      const get = (t) => (partes.find(p => p.type === t) || {}).value || "00";
      const dia = get("day"), mes = get("month"), año = get("year");
      const hora = get("hour"), min = get("minute"), seg = get("second");
      return `${dia}/${mes}/${año}, ${hora}:${min}:${seg}`;
    } catch {
      return String(ts);
    }
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding)
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  }

  async function registrarPush(userId) {
    if (!("serviceWorker" in navigator)) return;

    const registration = await navigator.serviceWorker.register("/sw.js");
    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      setNotificacionesActivas(false);
      return;
    }

    setNotificacionesActivas(true);

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(process.env.REACT_APP_VAPID_PUBLIC_KEY),
    });
    console.log("📬 Suscripción creada:", subscription);
    console.log("Enviando suscripción al backend:", { userId, subscription });

    await fetch(`${API_URL.Base}/suscribir`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId, subscription }),
    });

    toast.success("✅ Notificaciones activadas correctamente");
  }

  async function toggleNotificaciones(userId) {
    try {
      if (notificacionesActivas) {
        const registration = await navigator.serviceWorker.getRegistration();
        if (registration) {
          const subscription = await registration.pushManager.getSubscription();
          if (subscription) {
            await subscription.unsubscribe();
            await fetch(`${API_URL.Base}/desuscribir`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ userId }),
            });
          }
        }
        setNotificacionesActivas(false);
        toast.info("🔕 Notificaciones desactivadas");
      } else {
        await registrarPush(userId);
      }
    } catch (error) {
      console.error("Error al alternar notificaciones:", error);
      toast.error("❌ Error al alternar notificaciones");
    }
  }

  const fetchTareas = async () => {
    if (!personal?.area) return;

    try {
      setActualizandoLista(true);
      const res = await fetch(
  `${API_TAREAS}/${encodeURIComponent(personal.area)}?personal=${encodeURIComponent(personal.nombre)}`,
  {
    headers: {
      Authorization: `Bearer ${localStorage.getItem("personal_token") || ""}`
    }
  }
);
      if (!res.ok) throw new Error("Error HTTP " + res.status);
      const data = await res.json();
      setTareas(data);
    } catch (err) {
      console.error("Error al cargar tareas:", err);
      toast.error("Error al cargar tareas ❌");
    } finally {
      setActualizandoLista(false);
    }
  };

const guardarSolucion = async (id, textoSolucion) => {
  try {
    const fecha_comp = getFechaLocal();

    const solucion = `[${fecha_comp}] ${textoSolucion}`;

    const res = await fetch(
      `${API_URL.Ric01}/${id}/solucion`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          solucion,
          asignado: personal.nombre,
          fecha_comp,
        }),
      }
    );

    if (!res.ok) {
      throw new Error("Error HTTP " + res.status);
    }

    fetchTareas();
    toast.success("✅ Solución guardada");
  } catch (error) {
    console.error(error);
    toast.error("❌ Error guardando solución");
  }
};
  
  const guardarObservacion = async () => {
  try {
    const fecha = getFechaLocal();
    const nuevaLinea = `[${fecha}] ${observacion}`;
    const observacionFinal =
      (tareaObservacionActual || "").trim()
        ? `${tareaObservacionActual}\n${nuevaLinea}`
        : nuevaLinea;

    await fetch(`${API_TAREAS}/${tareaObsId}/observacion`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ observacion: observacionFinal }),
    });

    toast.success("Observación agregada");
    setMostrarObservacion(false);
    setObservacion("");
    fetchTareas();
  } catch (error) {
    console.error(error);
    toast.error("Error al guardar observación");
  }
};

  const fetchAreas = async () => {
    try {
      const res = await fetch(API_AREAS);
      if (!res.ok) throw new Error("Error HTTP " + res.status);
      const data = await res.json();
      setAreas(data);
    } catch (err) {
      console.error("Error al cargar áreas:", err);
    }
  };

 const fetchUsuarios = async () => {
  try {
    const res = await fetch(`${API_URL.Base}/usuarios`);
    if (!res.ok) throw new Error("Error al obtener usuarios");
    const data = await res.json();
    setUsuarios(data);
  } catch (err) {
    console.error("Error al cargar usuarios:", err);
    toast.error("❌ No se pudieron cargar los usuarios");
  }
};

  const verUsuariosFiltrados = () => {
  if (!usuarios.length) return;
  const area = personal.area?.trim().toUpperCase();
  if (area === "ADMIN") {
    setUsuarios(usuarios);
    setMostrarUsuarios(true);
    return;
  }
  const filtrados = usuarios.filter(
    (u) => u.area?.trim().toUpperCase() === area
  );
  setUsuarios(filtrados);
  setMostrarUsuarios(true);
};

  const verUsuarios = async () => {
  try {
    const res = await fetch(`${API_URL.Base}/usuarios`);
    if (!res.ok) throw new Error("Error al obtener usuarios");
    const data = await res.json();
    const area = personal.area?.trim().toUpperCase();
    const filtrados =
      area === "ADMIN"
        ? data
        : data.filter((u) => u.area?.trim().toUpperCase() === area);
    setUsuarios(filtrados);
    setMostrarUsuarios(true);
    console.log("Usuarios filtrados:", filtrados);
  } catch (err) {
    console.error("Error al cargar usuarios:", err);
    toast.error("❌ No se pudieron cargar los usuarios");
  }
};

  const handleCrearPedidoInterno = async () => {
  if (!descripcionInterna || !destinoInterno) {
    alert("Complete los campos");
    return;
  }

  try {
    const response = await fetch(`${API_URL.API}/ric01`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tarea: descripcionInterna,
        area: destinoInterno,
        origen: "interno",
        solicitado_por: personal?.nombre
      })
    });

    console.log("Status:", response.status);
    if (!response.ok) throw new Error("Error al guardar");
    setDescripcionInterna("");
    setDestinoInterno("");
    setModalPedidoInterno(false);
    alert("Pedido creado correctamente");
  } catch (error) {
    console.error(error);
    alert("Hubo un error al guardar");
  }
};

const finalizarTarea = async (id, estadoFinal) => {
  try {
    const res = await fetch(`${API_TAREAS}/finalizar/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ estado: estadoFinal })
    });
    if (!res.ok) throw new Error("Error");
    setMostrarFinalizar(false);
    setTareaFinalizar(null);
    fetchTareas();
  } catch (error) {
    console.error(error);
  }
};

const imprimirHistorial = (numeroSerie) => {
  if (!numeroSerie) return;
  window.open(
    `${API_URL.HistorialEquipo}/${encodeURIComponent(numeroSerie)}/historial/pdf`,
    "_blank",
    "noopener,noreferrer"
  );
};
  
  const handleSeleccionUsuario = (u) => {
  setEditUsuario({
    id: u.id,
    nombre: u.nombre,
    mail: u.mail,
    movil: u.movil,
    area: u.area || "",
  });
  setUsuarioSeleccionado(true);
};

  useEffect(() => {
    fetchTareas();
    fetchAreas();
  }, [personal]);

  useEffect(() => {
    const BACKEND_URL = "https://sky26.onrender.com";
    const mantenerActivo = () => {
      fetch(BACKEND_URL)
        .then(() => console.log("✅ Ping al backend exitoso"))
        .catch(() => console.warn("⚠️ Falló el ping al backend"));
    };

    if ("Notification" in window) {
      setNotificacionesActivas(Notification.permission === "granted");
    }

    mantenerActivo();
    const interval = setInterval(mantenerActivo, 8 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
  cargarEstados();
}, []);

const cargarEstados = async () => {
  try {
    const res = await fetch(`${API_URL.Estados}`);
    const data = await res.json();
    setEstados(data);
  } catch (err) {
    console.error(err);
  }
};

  useEffect(() => {
  fetch("/api/areas")
    .then(res => res.json())
    .then(data => setAreas(data))
    .catch(err => console.error("Error cargando áreas:", err));
}, []);

  useEffect(() => {
    if (!personal?.id) return;
    if (Notification.permission === "granted") {
      registrarPush(personal.id);
    } else if (Notification.permission === "default") {
      toast.info("🔔 Activa las notificaciones para recibir nuevas tareas");
    }
  }, [personal]);

  const handleSolucionChange = (id, value) => {
    setSoluciones((prev) => ({ ...prev, [id]: value }));
  };

  const marcarTareaCompletada = async (id, checked) => {
    if (!checked) return;
    try {
      const token = localStorage.getItem("personal_token");
      if (!token) throw new Error("Sesión del personal vencida. Ingresá nuevamente.");
      const res = await fetch(`${API_TAREAS}/${id}/completada`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
      setTareas((prev) => prev.map((item) => item.id === id ? data.tarea : item));
      toast.success(data.notificacion_enviada
        ? "Trabajo completado. Se notificó al usuario para que confirme."
        : "Trabajo completado. El usuario no tiene notificaciones push activas.");
    } catch (error) {
      console.error("Error marcando tarea como completada:", error);
      toast.error(error.message || "No se pudo completar la tarea");
    }
  };

  const handleCompletar = async (id) => {
    try {
      const fecha_comp = getFechaLocal();
      const textoSolucion = soluciones[id] || "";
      const solucion = `[${fecha_comp}] ${textoSolucion}`;
      const url = `${API_TAREAS}/${id}/solucion`;
      const token = localStorage.getItem("personal_token");
      if (!token) throw new Error("Sesión del personal vencida. Ingresá nuevamente.");
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ solucion, asignado: personal.nombre, fecha_comp }),
      });
      if (!res.ok) throw new Error("Error HTTP " + res.status);
      setTareas((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, solucion, asignado: personal.nombre, fecha_comp } : t
        )
      );
      toast.success("✅ Solución guardada");
    } catch (err) {
      console.error("Error al guardar solución", err);
      toast.error("❌ Error al guardar solución");
    }
  };

  const handleEditarSolucion = async (id) => {
  try {
    const textoNuevo = soluciones[id];
    if (!textoNuevo) {
      toast.warn("Escriba una nueva solución antes de guardar ✏️");
      return;
    }
    const tareaActual = tareas.find((t) => t.id === id);
    const solucionAnterior = tareaActual?.solucion || "";
    const fecha = getFechaLocal();
    const solucionFinal = solucionAnterior
      ? `${solucionAnterior}\n[${fecha}] ${textoNuevo}`
      : `[${fecha}] ${textoNuevo}`;
    const url = `${API_TAREAS}/${id}/solucion`;
    const token = localStorage.getItem("personal_token");
    if (!token) throw new Error("Sesión del personal vencida. Ingresá nuevamente.");
    const res = await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        solucion: solucionFinal,
        asignado: personal.nombre,
      }),
    });
    if (!res.ok) throw new Error("Error HTTP " + res.status);
    setTareas((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, solucion: solucionFinal } : t
      )
    );
    setSoluciones((prev) => ({ ...prev, [id]: "" }));
    setEditando(null);
    toast.success("📝 Historial de solución actualizado");
  } catch (err) {
    console.error("Error al editar solución", err);
    toast.error("❌ Error al actualizar solución");
  }
};

  const handleReasignar = async (id) => {
    try {
      if (!nuevaArea) {
        toast.warn("Seleccione una nueva área antes de confirmar");
        return;
      }
      const url = `${API_TAREAS}/${id}/reasignar`;
      const res = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nueva_area: nuevaArea, reasignado_por: personal.nombre }),
      });
      if (!res.ok) throw new Error("Error HTTP " + res.status);
      toast.success(`🔄 Tarea #${id} reasignada a ${nuevaArea}`);
      setModal(null);
      setNuevaArea("");
      fetchTareas();
    } catch (err) {
      console.error("Error al reasignar tarea:", err);
      toast.error("❌ Error al reasignar tarea");
    }
  };

  const guardarCambiosUsuario = async () => {
  try {
    const res = await fetch(`${API_URL.Base}/usuarios/${editUsuario.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editUsuario),
    });
    if (!res.ok) throw new Error("Error al actualizar usuario");
    toast.success("✅ Usuario actualizado correctamente");
    setUsuarioSeleccionado(null);
    fetchUsuarios();
  } catch (err) {
    console.error(err);
    toast.error("❌ Error al guardar cambios");
  }
};

const cambiarPassword = async (id) => {
  const nueva = prompt("Ingrese la nueva contraseña:");
  if (!nueva) return;
  try {
    const res = await fetch(`${API_URL.Base}/usuarios/${id}/password`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: nueva }),
    });
    if (!res.ok) throw new Error("Error al cambiar contraseña");
    toast.success("🔐 Contraseña actualizada");
  } catch (err) {
    console.error(err);
    toast.error("❌ Error al cambiar contraseña");
  }
};

  if (mostrarPanelControl) {
  return (
    <div className="p-4">
      <button
        onClick={() => setMostrarPanelControl(false)}
        className="mb-4 bg-gray-500 text-white px-3 py-1 rounded"
      >
        ⬅ Volver a tareas
      </button>
      <ResumenEstados />
    </div>
  );
}

if (mostrarGuardias) {
  return (
    <div className="p-4 max-w-2xl mx-auto">
      <button
        onClick={() => setMostrarGuardias(false)}
        className="mb-4 bg-gray-500 text-white px-3 py-1 rounded"
      >
        ⬅ Volver a tareas
      </button>
      <GuardiasServicios
        personalId={personal.id}
        personalNombre={personal.nombre}
        onConfirmar={() => setMostrarGuardias(false)}
      />
    </div>
  );
}

  if (mostrarRegistro) {
    return <RegistroUsuario onCancelar={() => setMostrarRegistro(false)} />;
  }

  const pendientes = tareas.filter((t) => !t.solucion && !t.fin);
  const enProceso = tareas.filter((t) => t.solucion && !t.fin);
const haceUnMes = new Date();
haceUnMes.setMonth(haceUnMes.getMonth() - 1);

const finalizadas = tareas.filter((t) => {
  if (!t.fin || !t.fecha_fin) return false;

  const fechaFin = new Date(t.fecha_fin);

  return (
    !Number.isNaN(fechaFin.getTime()) &&
    fechaFin >= haceUnMes
  );
});

let tareasFiltradas = [];
if (busqueda.trim()) {
  const texto = busqueda.toLowerCase();
  tareasFiltradas = tareas.filter((t) => {
    const valores = Object.values(t).join(" ").toLowerCase();
    return valores.includes(texto);
  });
} else {
  tareasFiltradas =
    filtro === "pendientes"
      ? pendientes
      : filtro === "enProceso"
      ? enProceso
      : finalizadas;
}

  const handleExportarPDF = async () => {
    const nombreLista =
      filtro === "pendientes"
        ? "Pendientes"
        : filtro === "enProceso"
        ? "En proceso"
        : "Finalizadas";

    if (tareasFiltradas.length === 0) {
      toast.info("No hay tareas para exportar 📭");
      return;
    }

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const fecha = new Date().toLocaleString();
    const img = new Image();
    img.src = "/logosmall_old.png";
    doc.addImage(img, "PNG", 10, 8, 20, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("IC-SkyApp", 35, 16);
    doc.setFontSize(12);
    doc.setTextColor(60, 60, 60);
    doc.text(`Informe de tareas ${nombreLista}`, 35, 23);
    doc.line(10, 30, 287, 30);
    const dataExportar = tareasFiltradas.map((t) => [
      t.id,
      t.tarea,
      t.usuario,
      t.servicio || "",
      t.subservicio || "",
      t.area || "",
      t.reasignado_a || "",
      t.reasignado_por || "",
      t.solucion || "",
    ]);
    autoTable(doc, {
      startY: 35,
      head: [["ID", "Tarea", "Usuario", "Servicio", "Subservicio", "Área", "Reasignada a", "Reasignada por", "Solución"]],
      body: dataExportar,
      styles: { fontSize: 8, cellPadding: 2 },
      headStyles: { fillColor: [0, 102, 204], textColor: 255 },
    });
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(9);
      doc.setTextColor(100);
      doc.text(`IC-SkyApp – Sistema de gestión de tareas`, 14, 200);
      doc.text(`Fecha: ${fecha}`, 230, 200);
      doc.text(`Página ${i} de ${pageCount}`, 140, 200);
    }
    doc.save(`Tareas_${nombreLista}_${new Date().toISOString().slice(0, 10)}.pdf`);
    toast.success(`✅ Exportado en PDF (${nombreLista})`);
  };

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <p className={`text-center mb-4 font-semibold ${notificacionesActivas ? "text-green-600" : "text-red-600"}`}>
        {notificacionesActivas ? "🔔 Notificaciones activadas" : "🔕 Notificaciones desactivadas"}
        <button
          onClick={() => toggleNotificaciones(personal.id)}
          className="bg-yellow-500 text-white px-3 py-1 rounded-xl text-sm"
        >
          {notificacionesActivas ? "🔕 Desactivar notificaciones" : "🔔 Activar notificaciones"}
        </button>
      </p>

      <img src="/logosmall_old.png" alt="Logo" className="mx-auto mb-4 w-12 h-auto" />
      <h1 className="text-2xl font-bold mb-4 text-center">
        📌 Registro de tareas de{" "}
        <span className="text-blue-700">{personal?.nombre || personal?.mail || "Personal"}</span>
      </h1>

      <div className="flex space-x-2 mb-4 justify-center">
        <button
          onClick={fetchTareas}
          disabled={actualizandoLista}
          className="bg-blue-400 disabled:bg-blue-300 text-white px-3 py-1 rounded-xl text-sm disabled:cursor-wait"
        >
          🔄 Actualizar lista
        </button>
        <div className="relative">
          <button
            onClick={() => setMenuAbierto((v) => !v)}
            className="bg-gray-700 text-white px-4 py-2 rounded-xl text-sm flex items-center gap-2"
          >
            ☰ Acciones
          </button>

          {menuAbierto && (
            <div className="absolute right-0 mt-2 w-56 bg-white border rounded-xl shadow-lg z-50">
              <button
                onClick={() => {
                  handleExportarPDF();
                  setMenuAbierto(false);
                }}
                className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              >
                📄 Exportar lista en PDF
              </button>

              <button
                onClick={() => {
                  setMostrarRegistro(true);
                  setMenuAbierto(false);
                }}
                className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              >
                ➕ Registrar usuario
              </button>

              <button
                onClick={() => {
                  verUsuarios();
                  setMenuAbierto(false);
                }}
                className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              >
                👥 Ver usuarios
              </button>

              <button
                onClick={() => {
                  setMenuAbierto(false);
                  setModalPedidoInterno(true);
                }}
                className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              >
                ➕ Pedido Interno
              </button>

              <button
                onClick={() => {
                  setMostrarPanelControl(true);
                  setMenuAbierto(false);
                }}
                className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              >
                📊 Panel de control
              </button>

              <button
                onClick={() => {
                  setMenuAbierto(false);
                  setVista("equipos");
                }}
                className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              >
                🏥 Equipos
              </button>

              <button
  onClick={() => {
    setMenuAbierto(false);
    setVista("stock");
  }}
  className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
>
  📦 Stock
</button>

              <button
                onClick={() => {
                  setMenuAbierto(false);
                  setVista("ric25");
                }}
                className="w-full text-left px-4 py-2 hover:bg-gray-100 text-sm"
              >
                🫁 Probar RIC25 · CITREX
              </button>

              <div className="border-t my-1" />

              <button
                onClick={() => {
                  setMenuAbierto(false);
                  onLogout();
                }}
                className="w-full text-left px-4 py-2 hover:bg-red-100 text-red-600 text-sm"
              >
                🚪 Cerrar sesión
              </button>
            </div>
          )}
        </div>
      </div>

      {mostrarUsuarios && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-4 rounded-xl w-80 shadow-lg">
            <h2 className="text-xl font-bold mb-3">Usuarios Registrados</h2>
            <ul className="max-h-60 overflow-y-auto">
              {usuarios.map((u) => (
                <li
                  key={u.id}
                  className="border-b py-2 cursor-pointer hover:bg-gray-100"
                  onClick={() => handleSeleccionUsuario(u)}
                >
                  <strong>{u.nombre}</strong>
                  <br />
                  <span className="text-gray-600 text-sm">{u.mail}</span>
                </li>
              ))}
            </ul>
            <button
              onClick={() => setMostrarUsuarios(false)}
              className="mt-3 bg-red-500 text-white px-3 py-1 rounded-xl w-full"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {modalPedidoInterno && (
        <div className="fixed inset-0 bg-black bg-opacity-40 flex justify-center items-center z-50">
          <div className="bg-white p-6 rounded w-96">
            <h2 className="text-lg font-bold mb-4">Nuevo Pedido Interno</h2>
            <select
              className="w-full border p-2 mb-3 rounded"
              value={destinoInterno}
              onChange={(e) => setDestinoInterno(e.target.value)}
            >
              <option value="">Seleccionar destino</option>
              {areas.map((a) => (
                <option key={a.id} value={a.area}>{a.area}</option>
              ))}
            </select>
            <textarea
              className="w-full border p-2 mb-3 rounded"
              placeholder="Describa el pedido..."
              value={descripcionInterna}
              onChange={(e) => setDescripcionInterna(e.target.value)}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setModalPedidoInterno(false)}
                className="px-3 py-1 bg-gray-400 text-white rounded"
              >
                Cancelar
              </button>
              <button
                onClick={handleCrearPedidoInterno}
                className="px-3 py-1 bg-green-600 text-white rounded"
              >
                Crear
              </button>
            </div>
          </div>
        </div>
      )}

      {usuarioSeleccionado && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl shadow-2xl w-96 animate-fadeIn">
            <h2 className="text-2xl font-bold mb-4 text-center text-blue-700">Editar Usuario</h2>
            <div className="space-y-3">
              <div>
                <label className="text-sm font-semibold">Nombre</label>
                <input
                  className="border w-full p-2 rounded-lg focus:ring-2 focus:ring-blue-500"
                  value={editUsuario.nombre}
                  onChange={(e) => setEditUsuario({ ...editUsuario, nombre: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-semibold">Email</label>
                <input
                  className="border w-full p-2 rounded-lg focus:ring-2 focus:ring-blue-500"
                  value={editUsuario.mail}
                  onChange={(e) => setEditUsuario({ ...editUsuario, mail: e.target.value })}
                />
              </div>
              <div>
                <label className="text-sm font-semibold">Área</label>
                <input
                  className="border w-full p-2 rounded-lg focus:ring-2 focus:ring-blue-500"
                  value={editUsuario.area}
                  onChange={(e) => setEditUsuario({ ...editUsuario, area: e.target.value })}
                />
              </div>
            </div>
            <div className="mt-5 space-y-2">
              <button
                onClick={() => cambiarPassword(editUsuario.id)}
                className="w-full py-2 rounded-lg bg-yellow-500 text-white font-semibold hover:bg-yellow-600"
              >
                Cambiar contraseña
              </button>
              <button
                onClick={guardarCambiosUsuario}
                className="w-full py-2 rounded-lg bg-green-600 text-white font-semibold hover:bg-green-700"
              >
                Guardar Cambios
              </button>
              <button
                onClick={() => setUsuarioSeleccionado(null)}
                className="w-full py-2 rounded-lg bg-red-500 text-white font-semibold hover:bg-red-600"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="relative my-3">
        <FaSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar en todas las columnas..."
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value.toLowerCase())}
          className="w-full pl-10 pr-3 py-2 border rounded focus:outline-none focus:ring-2 focus:ring-green-400"
        />
      </div>

      <div className="flex justify-center space-x-2 mb-4">
        <button
          onClick={() => setFiltro("pendientes")}
          className={`px-3 py-1 rounded-xl ${filtro === "pendientes" ? "bg-yellow-400 text-white" : "bg-gray-200 text-gray-700"}`}
        >
          🕓 Pendientes ({pendientes.length})
        </button>
        <button
          onClick={() => setFiltro("enProceso")}
          className={`px-3 py-1 rounded-xl ${filtro === "enProceso" ? "bg-blue-400 text-white" : "bg-gray-200 text-gray-700"}`}
        >
          🧩 En proceso ({enProceso.length})
        </button>
        <button
          onClick={() => setFiltro("finalizadas")}
          className={`px-3 py-1 rounded-xl ${filtro === "finalizadas" ? "bg-green-500 text-white" : "bg-gray-200 text-gray-700"}`}
        >
          ✅ Finalizadas ({finalizadas.length})
        </button>
      </div>

      {actualizandoLista ? (
        <div className="flex justify-center items-center py-8">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : (
        <ul className="space-y-3">
        {tareasFiltradas.length === 0 && (
          <p className="text-center text-gray-500 italic">No hay tareas en esta categoría.</p>
        )}

        {tareasFiltradas.map((t) => {
          const tieneObservacion = t.observacion && t.observacion.trim() !== "";
          return (
            <li key={t.id} className={`p-3 rounded-xl shadow bg-white ${
              t.ipa != null && Number.isFinite(Number(t.ipa))
                ? Number(t.ipa) >= 85 ? "border-2 border-red-500"
                : Number(t.ipa) >= 70 ? "border-2 border-orange-500"
                : Number(t.ipa) >= 45 ? "border-2 border-yellow-500"
                : "border-2 border-green-500"
                : ""
            }`}>
              <div className="flex items-start space-x-3">
                {t.imagen && (
                  <img
                    src={`data:image/jpeg;base64,${t.imagen}`}
                    alt="Foto de tarea"
                    className="w-14 h-14 rounded-lg object-cover cursor-pointer"
                    onClick={() => setImagenAmpliada(`data:image/jpeg;base64,${t.imagen}`)}
                  />
                )}

                <div className="flex-1">
                  <p className="font-semibold text-base">🆔 #{t.id}{t.ipa != null && Number.isFinite(Number(t.ipa)) && (
                    <span
                      className={`ml-2 inline-block rounded px-2 py-0.5 text-xs font-bold align-middle ${
                        Number(t.ipa) >= 85 ? "bg-red-100 text-red-700" :
                        Number(t.ipa) >= 70 ? "bg-orange-100 text-orange-700" :
                        Number(t.ipa) >= 45 ? "bg-yellow-100 text-yellow-800" :
                        "bg-green-100 text-green-700"
                      }`}
                      title="Índice de prioridad de atención (IPA)"
                    >
                      IPA {Number(t.ipa).toFixed(1)}
                    </span>
                  )} — 📝 {t.tarea}</p>
                  <p className="text-sm text-gray-700">👤 Usuario: <span className="font-medium">{t.usuario}</span></p>

                  {t.movil && (
                    <button
                      onClick={() => {
                        const mensaje = `Hola ${t.usuario}, soy ${personal.nombre} del Servicio de Ingeniería Clínica, te contacto respecto a tu pedido de tarea #${t.id}: '${t.tarea}'.`;
                        const numero = t.movil.replace(/\D/g, "");
                        const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
                        window.open(url, "_blank");
                      }}
                      className="mt-1 flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-2 py-1 rounded text-xs shadow-sm transition"
                    >
                      <FaWhatsapp size={14} />
                      Contactar usuario
                    </button>
                  )}

                  <p className="text-sm text-gray-700">🏢 Área: <span className="font-medium">{t.area || "—"}</span></p>
                  <p className="text-sm text-gray-700">🧰 Servicio: <span className="font-medium">{t.servicio || "—"}</span></p>
                  {t.subservicio && (
                    <p className="text-sm text-gray-700">🧩 Subservicio: <span className="font-medium">{t.subservicio}</span></p>
                  )}
                  {t.descripcion && <p className="text-sm text-green-600 mt-1">🔧 Equipo: {t.descripcion}</p>}
                  {t.marca_modelo && <p className="text-sm text-green-600 mt-1">🔧 Marca: {t.marca_modelo}</p>}
                  {t.numero_serie && <p className="text-sm text-green-600 mt-1">🔧 N/S: {t.numero_serie}</p>}

                  {!t.fin && (
                    <RepuestosRIC
                      personal={personal}
                      tarea={t}
                      areaStock={personal?.area}
                      etiqueta="🔩 Usar repuestos"
                      compacto
                      onRegistrado={fetchTareas}
                    />
                  )}

                  {t.numero_serie && !t.fin && (!t.diagnostico || t.diagnostico.trim() === "") && (
                    <button
                      onClick={() => cargarEquipoDesdeTarea(t)}
                      className="mt-2 bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded text-sm"
                    >
                      🔧 Iniciar / Continuar mantenimiento
                    </button>
                  )}

                  {t.numero_serie && (
                    <button
                      onClick={() => imprimirHistorial(t.numero_serie)}
                      className="mt-2 bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1 rounded text-sm"
                      title="Imprimir historial del equipo"
                    >
                      🖨 Imprimir RIC02
                    </button>
                  )}

                  {t.diagnostico && <p className="text-medium text-red-600 mt-1">🔧 Diagnóstico: {t.diagnostico}</p>}

                  {!t.fin && t.diagnostico && t.diagnostico.trim() !== "" && Array.isArray(t.soluciones_posibles) && t.soluciones_posibles.length > 0 && (
                    <select
                      value={t.solucion || ""}
                      onChange={(e) => guardarSolucion(t.id, e.target.value)}
                      className="w-full border rounded p-2 mt-2"
                    >
                      <option value="">Seleccionar solución</option>
                      {t.soluciones_posibles.map((s, i) => (
                        <option key={i} value={s}>{s}</option>
                      ))}
                    </select>
                  )}

                  {t.reasignado_a && (
                    <p className="text-sm text-purple-700 mt-1">
                      🔄 Reasignada a <strong>{t.reasignado_a}</strong> por <strong>{t.reasignado_por}</strong> (desde {t.area})
                    </p>
                  )}

                  {t.fecha && <p className="text-sm text-gray-600 mt-1">📅 Iniciado el {formatTimestamp(t.fecha)}</p>}
                   {Array.isArray(t.consumos) && t.consumos.length > 0 && (
  <div className="mt-2 bg-cyan-50 border border-cyan-200 rounded p-2">
    <p className="text-sm font-semibold mb-1 text-cyan-800">
      🔩 Repuestos utilizados
    </p>

    <ul className="text-sm space-y-1">
      {t.consumos.map((c) => (
        <li key={c.id} className="text-gray-700">
          <strong>
            {c.codigo ? `${c.codigo} · ` : ""}
            {c.descripcion}
          </strong>
          {" — "}
          {c.cantidad} {c.unidad || "unidad"}
          {c.personal_nombre && (
            <span className="text-gray-500">
              {" "}· Técnico: {c.personal_nombre}
            </span>
          )}
        </li>
      ))}
    </ul>
  </div>
)}

                  {t.solucion && (
                    <div className="mt-2 bg-gray-100 rounded p-2">
                      <p className="text-sm font-semibold mb-1">💡 Historial de solución</p>
                      <ul className="text-sm space-y-1 list-disc list-inside">
                        {t.solucion.split("\n").filter((l) => l.trim()).map((linea, idx) => (
                          <li key={idx} className="text-gray-700">{linea}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {t.fecha_comp && <p className="text-xs text-gray-500 mt-1">⏰ Solucionado el {formatTimestamp(t.fecha_comp)}</p>}

                  {t.observacion && (
                    <div className="mt-2 bg-blue-50 border border-blue-200 rounded p-2">
                      <p className="text-sm font-semibold mb-1 text-blue-700">📝 Procesos administrativos</p>
                      <ul className="text-sm space-y-1 list-disc list-inside">
                        {t.observacion.split("\n").filter((l) => l.trim()).map((linea, idx) => (
                          <li key={idx} className="text-gray-700">{linea}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {t.fecha_fin && <p className="text-xs text-gray-500 mt-1">⏰ Finalizado el {formatTimestamp(t.fecha_fin)}</p>}

                  {!t.fin && !!t.solucion && (
                    <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3">
                      <label className="flex items-center gap-2 font-semibold text-emerald-800">
                        <input
                          type="checkbox"
                          checked={!!t.completada}
                          disabled={!!t.completada}
                          onChange={(e) => marcarTareaCompletada(t.id, e.target.checked)}
                          className="h-5 w-5 accent-emerald-600"
                        />
                        Completada — solicitar confirmación al usuario
                      </label>
                      {t.completada && (
                        <p className="mt-1 text-sm text-amber-800">
                          ⏳ Esperando confirmación del usuario hasta {formatTimestamp(t.fecha_limite_confirmacion)}.
                        </p>
                      )}
                    </div>
                  )}
                  {t.motivo_rechazo && (
                    <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3">
                      <p className="font-semibold text-red-800">❌ Motivo del rechazo del usuario</p>
                      <p className="mt-1 text-sm text-red-700 whitespace-pre-wrap">{t.motivo_rechazo}</p>
                    </div>
                  )}

                  <div className="mt-3">
                    {filtro === "pendientes" && (
                      <>
                        <div className="flex gap-2 flex-wrap">
                          <button
                            onClick={() => setModal(t)}
                            className="px-3 py-1 bg-purple-500 text-white rounded text-sm"
                          >
                            🔄 Reasignar área
                          </button>

                          <button
                            onClick={() => {
                              localStorage.setItem("tareaActiva", JSON.stringify(t));
                              setVista("seleccionarEquipo");
                            }}
                            disabled={!!t.numero_serie}
                            className={`px-3 py-1 rounded text-sm text-white ${t.numero_serie ? "bg-gray-400 cursor-not-allowed" : "bg-blue-500"}`}
                          >
                            {t.numero_serie ? "✅ Equipo identificado" : "➕ Identificar equipo"}
                          </button>
                        </div>

                        <textarea
                          className="w-full p-2 border rounded mt-2"
                          placeholder="Escriba la solución..."
                          value={soluciones[t.id] || t.solucion || ""}
                          onChange={(e) => handleSolucionChange(t.id, e.target.value)}
                          disabled={!!t.solucion || tieneObservacion}
                        />

                        <div className="flex gap-2 mt-2">
                          <button
                            onClick={() => setMostrarRic02(t.id)}
                            className="bg-blue-500 text-white px-3 py-1 rounded"
                          >
                            Asociar a RIC02
                          </button>

                          <button
                            onClick={() => handleCompletar(t.id)}
                            className={`px-3 py-1 rounded text-white ${t.solucion ? "bg-gray-400 cursor-not-allowed" : "bg-green-500"}`}
                            disabled={!!t.solucion}
                          >
                            ✅ Completar
                          </button>
                        </div>

                        {mostrarRic02 === t.id && (
                          <div className="mt-2 flex items-center gap-2">
                            <input
                              type="number"
                              placeholder="Nº RIC02"
                              value={valorRic02}
                              onChange={(e) => setValorRic02(e.target.value)}
                              className="border p-1 rounded w-32"
                            />
                            <button
                              onClick={() => {
                                const textoRic02 = `Asociado a RIC02 Nº ${valorRic02}`;
                                handleSolucionChange(
                                  t.id,
                                  (soluciones[t.id] || t.solucion || "") +
                                    ((soluciones[t.id] || t.solucion) ? "\n" : "") +
                                    textoRic02
                                );
                                setValorRic02("");
                                setMostrarRic02(null);
                              }}
                              className="bg-green-600 text-white px-3 py-1 rounded"
                            >
                              OK
                            </button>
                          </div>
                        )}
                      </>
                    )}

                    {filtro === "enProceso" && !t.fin && (
                      <>
                        <button
                          onClick={() => {
                            localStorage.setItem("tareaActiva", JSON.stringify(t));
                            setVista("seleccionarEquipo");
                          }}
                          disabled={!!t.numero_serie}
                          className={`px-3 py-1 rounded text-sm text-white ${t.numero_serie ? "bg-gray-400 cursor-not-allowed" : "bg-blue-500"}`}
                        >
                          {t.numero_serie ? "✅ Equipo identificado" : "➕ Identificar equipo"}
                        </button>

                        {editando === t.id ? (
                          <>
                            <textarea
                              className="w-full p-2 border rounded mt-2"
                              placeholder="Agregar nueva entrada al historial..."
                              value={soluciones[t.id] || ""}
                              onChange={(e) => handleSolucionChange(t.id, e.target.value)}
                            />
                            <div className="flex gap-2 mt-2">
                              <button
                                onClick={() => setMostrarRic02(t.id)}
                                className="bg-blue-500 text-white px-3 py-1 rounded mt-2"
                              >
                                Asociar a RIC02
                              </button>

                              {mostrarRic02 === t.id && (
                                <div className="mt-2 flex items-center gap-2">
                                  <input
                                    type="number"
                                    placeholder="Nº RIC02"
                                    value={valorRic02}
                                    onChange={(e) => setValorRic02(e.target.value)}
                                    className="border p-1 rounded w-32"
                                  />
                                  <button
                                    onClick={() => {
                                      const textoRic02 = `Asociado a RIC02 Nº ${valorRic02}`;
                                      handleSolucionChange(
                                        t.id,
                                        (soluciones[t.id] ?? t.solucion ?? "") +
                                          ((soluciones[t.id] ?? t.solucion) ? "\n" : "") +
                                          textoRic02
                                      );
                                      setValorRic02("");
                                      setMostrarRic02(null);
                                    }}
                                    className="bg-green-600 text-white px-3 py-1 rounded"
                                  >
                                    OK
                                  </button>
                                </div>
                              )}

                              <button
                                onClick={() => handleEditarSolucion(t.id)}
                                className="px-3 py-1 rounded bg-blue-500 text-white text-sm"
                              >
                                💾 Guardar
                              </button>
                              <button
                                onClick={() => setEditando(null)}
                                className="px-3 py-1 rounded bg-gray-400 text-white text-sm"
                              >
                                ❌ Cancelar
                              </button>
                            </div>
                          </>
                        ) : (
                          <div className="flex gap-2 mt-2">
                            <button
                              onClick={() => {
                                setEditando(t.id);
                                setSoluciones((prev) => ({ ...prev, [t.id]: "" }));
                              }}
                              disabled={tieneObservacion}
                              className={`px-3 py-1 rounded text-white ${tieneObservacion ? "bg-gray-400 cursor-not-allowed" : "bg-yellow-500"}`}
                            >
                              ✏️ Editar solución o asociar a RIC02
                            </button>

                            <button
                              onClick={() => {
                                setTareaObsId(t.id);
                                setTareaObservacionActual(t.observacion || "");
                                setObservacion("");
                                setMostrarObservacion(true);
                              }}
                              className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1 rounded text-sm"
                            >
                              📝 Obs.
                            </button>

                            {t.solucion && t.usuario === personal.nombre && !t.fin && (
                              <button
                                onClick={() => {
                                  setTareaFinalizar(t);
                                  setEstadoSeleccionado("");
                                  setMostrarFinalizar(true);
                                }}
                                className="px-3 py-1 bg-green-600 text-white rounded text-sm"
                              >
                                ✅ Finalizar
                              </button>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
        </ul>
      )}

      {imagenAmpliada && (
        <div
          className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50"
          onClick={() => setImagenAmpliada(null)}
        >
          <img
            src={imagenAmpliada}
            alt="Ampliada"
            className="max-w-full max-h-full rounded-lg shadow-lg"
          />
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-xl shadow-xl w-80">
            <h2 className="text-lg font-bold mb-3">🔄 Reasignar tarea #{modal.id}</h2>
            <label className="block mb-2">Seleccionar nueva área:</label>
            <select className="border rounded p-2 w-full mb-4" value={nuevaArea} onChange={(e) => setNuevaArea(e.target.value)}>
              <option value="">Seleccione...</option>
              {areas.map((a) => (
                <option key={a.id} value={a.area}>{a.area}</option>
              ))}
            </select>
            <div className="flex justify-end space-x-2">
              <button onClick={() => setModal(null)} className="bg-gray-300 px-3 py-1 rounded">Cancelar</button>
              <button onClick={() => handleReasignar(modal.id)} className="bg-purple-600 text-white px-3 py-1 rounded">Confirmar</button>
            </div>
          </div>
        </div>
      )}

      {mostrarFinalizar && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white p-4 rounded-xl w-80">
            <h2 className="font-bold text-lg mb-3">Finalizar mantenimiento</h2>
            <label className="block mb-2">Estado final del equipo</label>
            <select
              value={estadoSeleccionado}
              onChange={(e) => setEstadoSeleccionado(e.target.value)}
              className="w-full border p-2 rounded mb-4"
            >
              <option value="">Seleccionar estado</option>
              {estados.map((est) => (
                <option key={est.id} value={est.estado}>{est.estado}</option>
              ))}
            </select>
            <div className="flex gap-2">
              <button
                onClick={() => setMostrarFinalizar(false)}
                className="flex-1 bg-gray-400 text-white p-2 rounded"
              >
                Cancelar
              </button>
              <button
                disabled={!estadoSeleccionado}
                onClick={() => finalizarTarea(tareaFinalizar.id, estadoSeleccionado)}
                className="flex-1 bg-green-600 text-white p-2 rounded"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {mostrarObservacion && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white p-4 rounded-lg w-full max-w-md">
            <h3 className="text-lg font-semibold mb-2">Observaciones</h3>
            <textarea
              value={observacion}
              onChange={(e) => setObservacion(e.target.value)}
              rows={5}
              className="w-full border rounded p-2 text-sm"
              placeholder="Escriba una observación..."
            />
            <div className="flex justify-end gap-2 mt-3">
              <button
                onClick={() => setMostrarObservacion(false)}
                className="px-3 py-1 text-sm bg-gray-300 rounded"
              >
                Cancelar
              </button>
              <button
                onClick={guardarObservacion}
                className="px-3 py-1 text-sm bg-blue-600 text-white rounded"
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer position="bottom-right" autoClose={2000} />
    </div>
  );
}
