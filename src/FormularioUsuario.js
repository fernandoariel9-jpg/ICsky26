// src/FormularioUsuario.js
import React, { useEffect, useState } from "react";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import { motion, AnimatePresence } from "framer-motion";
import { API_URL } from "./config";
import QrReader from "react-qr-scanner";

const API_TAREAS = API_URL.Tareas;
const API_TAREAS_USUARIO = `${API_URL.Ric29}/tareas-usuario`;
const API_EQUIPO_PUBLICO = "https://sky26.onrender.com/equipos/publico";

export default function FormularioUsuario({ usuario, onLogout }) {
  const [tareas, setTareas] = useState([]);
  const [modalImagen, setModalImagen] = useState(null);
  const [nuevaTarea, setNuevaTarea] = useState("");
  const [nuevaImagen, setNuevaImagen] = useState(null);
  const [previewImagen, setPreviewImagen] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [modalQR, setModalQR] = useState(null);
  const [checklistUsuario, setChecklistUsuario] = useState({ limpieza_ok: "", integridad_ok: "", verificacion_funcional_ok: "", capacitacion_personal_ok: "", observaciones: "" });
  const [guardandoMantenimiento, setGuardandoMantenimiento] = useState(false);
  const [filtro, setFiltro] = useState("pendientes");
  const [rechazoTareaId, setRechazoTareaId] = useState(null);
  const [motivoRechazo, setMotivoRechazo] = useState("");
  const [guardandoConfirmacion, setGuardandoConfirmacion] = useState(false);
  const [pushActivo, setPushActivo] = useState(false);

  useEffect(() => {
    fetchTareas();
    window.addEventListener("online", enviarTareasPendientes);
    return () => window.removeEventListener("online", enviarTareasPendientes);
  }, []);

  const fetchTareas = async () => {
    setLoading(true);
    try {
      if (!usuario) return;

      const mailUsuario = typeof usuario === "object" ? String(usuario?.mail || "").trim() : "";
      const nombreUsuario = typeof usuario === "object" ? String(usuario?.nombre || "").trim() : String(usuario || "").trim();

      const url = mailUsuario
        ? `${API_TAREAS_USUARIO}?mail=${encodeURIComponent(mailUsuario)}`
        : `${API_TAREAS}?usuario=${encodeURIComponent(nombreUsuario)}`;

      const token = usuario?.token || localStorage.getItem("usuario_token");
      const res = await fetch(url, { cache: "no-store", headers: token ? { Authorization: `Bearer ${token}` } : {} });
      if (!res.ok) throw new Error("Error HTTP " + res.status);

      const data = await res.json();

      // El backend resuelve la identidad por mail y mantiene compatibilidad
      // con las tareas históricas que solo guardaban el nombre del usuario.
      setTareas((Array.isArray(data) ? data : []).sort((a, b) => new Date(b.fecha) - new Date(a.fecha)));
    } catch (err) {
      console.error(err);
      toast.error("Error al cargar tareas ❌");
    } finally {
      setLoading(false);
    }
  };

  const abrirModal = (img) => setModalImagen(img);
  const cerrarModal = () => setModalImagen(null);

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

  const handleFinalizar = async (id) => {
    try {
      const fecha_fin = getFechaLocal();
      const res = await fetch(`${API_TAREAS}/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fin: true, fecha_fin }),
      });
      if (!res.ok) throw new Error("Error HTTP " + res.status);

      setTareas((prev) => prev.map((t) => (t.id === id ? { ...t, fin: true } : t)));
      toast.success("✅ Tarea finalizada");
    } catch {
      toast.error("❌ No se pudo finalizar la tarea");
    }
  };


  function urlBase64ToUint8Array(base64String) {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const raw = window.atob(base64);
    return Uint8Array.from(raw, (char) => char.charCodeAt(0));
  }

  const activarNotificacionesUsuario = async () => {
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        toast.error("Este navegador no admite notificaciones push.");
        return;
      }
      const mail = typeof usuario === "object" ? String(usuario?.mail || "").trim() : "";
      if (!mail) {
        toast.error("El usuario debe tener un email registrado para recibir notificaciones.");
        return;
      }
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast.info("No se habilitaron las notificaciones.");
        return;
      }
      const registration = await navigator.serviceWorker.register("/sw.js");
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        const publicKey = process.env.REACT_APP_VAPID_PUBLIC_KEY;
        if (!publicKey) throw new Error("No está configurada la clave pública VAPID en el frontend.");
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }
      const token = usuario?.token || localStorage.getItem("usuario_token");
      if (!token) throw new Error("La sesión venció. Ingresá nuevamente.");
      const response = await fetch(`${API_URL.Base}/api/usuarios/push-subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ subscription }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
      setPushActivo(true);
      toast.success("Notificaciones activadas. Recibirás avisos de finalización.");
    } catch (error) {
      console.error("Error activando notificaciones del usuario:", error);
      toast.error(error.message || "No se pudieron activar las notificaciones.");
    }
  };

  const responderConfirmacion = async (id, respuesta) => {
    if (respuesta === "no" && !motivoRechazo.trim()) {
      toast.warn("Debe indicar el motivo del rechazo.");
      return;
    }
    setGuardandoConfirmacion(true);
    try {
      const mail = typeof usuario === "object" ? String(usuario?.mail || "").trim() : "";
      const nombre = typeof usuario === "object" ? String(usuario?.nombre || "").trim() : String(usuario || "").trim();
      const token = usuario?.token || localStorage.getItem("usuario_token");
      if (!token) throw new Error("La sesión venció. Ingresá nuevamente.");
      const response = await fetch(`${API_TAREAS}/${id}/confirmacion`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          respuesta,
          motivo: respuesta === "no" ? motivoRechazo.trim() : null,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || `HTTP ${response.status}`);
      setTareas((prev) => prev.map((t) => t.id === id ? payload.tarea : t));
      setRechazoTareaId(null);
      setMotivoRechazo("");
      toast.success(respuesta === "si"
        ? "Gracias. La tarea quedó finalizada."
        : "Rechazo registrado. El personal técnico recibió el motivo.");
      await fetchTareas();
    } catch (error) {
      console.error("Error enviando confirmación:", error);
      toast.error(error.message || "No se pudo registrar la respuesta.");
      await fetchTareas();
    } finally {
      setGuardandoConfirmacion(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tareaId = Number(params.get("confirmarTarea"));
    const respuestaPush = params.get("respuesta");
    if (!Number.isInteger(tareaId) || tareaId <= 0) return;
    setFiltro("enProceso");
    if (respuestaPush === "si") responderConfirmacion(tareaId, "si");
    else setRechazoTareaId(tareaId);
    params.delete("confirmarTarea");
    params.delete("respuesta");
    const query = params.toString();
    window.history.replaceState({}, "", window.location.pathname + (query ? "?" + query : ""));
  }, []);

  const handleImagenChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        const MAX_WIDTH = 500;
        const scale = Math.min(1, MAX_WIDTH / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.5);
        const base64Data = compressedDataUrl.split(",")[1];
        setNuevaImagen(base64Data);
        setPreviewImagen(compressedDataUrl);
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const quitarImagen = () => {
    setNuevaImagen(null);
    setPreviewImagen(null);
  };

  const handleCrearTarea = async (e) => {
    e.preventDefault();
    if (!nuevaTarea.trim()) return toast.error("Ingrese una descripción de tarea");
    if (!usuario) return toast.error("Usuario no disponible");

    const nombreUsuario = typeof usuario === "string" ? usuario : usuario.nombre || String(usuario);
    const mailUsuario = typeof usuario === "object" ? String(usuario?.mail || "").trim() : "";
    const areaValor = usuario?.area ?? null;
    const servicioValor = usuario?.servicio ?? null;
    const subservicioValor = usuario?.subservicio ?? null;
    const fecha = getFechaLocal();

    const bodyToSend = {
      usuario: nombreUsuario,
      usuario_nombre: nombreUsuario,
      usuario_mail: mailUsuario,
      solicitado_por: mailUsuario,
      tarea: nuevaTarea,
      area: areaValor,
      servicio: servicioValor,
      subservicio: subservicioValor,
      imagen: nuevaImagen,
      fin: false,
      fecha,
    };

    setLoading(true);
    try {
      if (!navigator.onLine) throw new Error("offline");

      const endpoint = mailUsuario ? API_TAREAS_USUARIO : API_TAREAS;
      const token = usuario?.token || localStorage.getItem("usuario_token");
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: \`Bearer \${token}\` } : {}) },
        body: JSON.stringify(bodyToSend),
      });

      const text = await res.text();
      let payload;
      try {
        payload = text ? JSON.parse(text) : null;
      } catch {
        payload = text;
      }

      if (!res.ok) {
        const serverMsg = payload && typeof payload === "object" && payload.error
          ? payload.error
          : typeof payload === "string"
            ? payload
            : `HTTP ${res.status}`;
        toast.error("❌ Error al crear tarea: " + serverMsg);
        return;
      }

      setTareas((prev) => [payload, ...prev]);
      setNuevaTarea("");
      setNuevaImagen(null);
      setPreviewImagen(null);
      toast.success("✅ Tarea creada");
    } catch (err) {
      let pendientes = JSON.parse(localStorage.getItem("tareasPendientes") || "[]");
      pendientes.push(bodyToSend);
      localStorage.setItem("tareasPendientes", JSON.stringify(pendientes));
      setNuevaTarea("");
      setNuevaImagen(null);
      setPreviewImagen(null);
      toast.info("⚠️ Sin conexión: tarea guardada localmente");
    } finally {
      setLoading(false);
    }
  };

  const enviarTareasPendientes = async () => {
    let pendientes = JSON.parse(localStorage.getItem("tareasPendientes") || "[]");
    if (!pendientes.length) return;

    for (const tarea of pendientes) {
      try {
        const endpoint = tarea.usuario_mail || tarea.solicitado_por ? API_TAREAS_USUARIO : API_TAREAS;
        const token = usuario?.token || localStorage.getItem("usuario_token");
        const res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...(token ? { Authorization: \`Bearer \${token}\` } : {}) },
          body: JSON.stringify(tarea),
        });
        if (!res.ok) throw new Error("Error HTTP " + res.status);
      } catch {
        toast.error("❌ No se pudieron enviar algunas tareas");
        return;
      }
    }

    localStorage.removeItem("tareasPendientes");
    toast.success("✅ Tareas pendientes enviadas");
    fetchTareas();
  };

  const handleScan = async (data) => {
    if (!data || modalQR) return;

    const contenido = String(data.text || data).trim();
    if (!contenido) return;

    try {
      const url = new URL(contenido);
      const match = url.pathname.match(/\/equipo\/([^/?#]+)/i);

      if (match?.[1]) {
        const numeroSerie = decodeURIComponent(match[1]);
        const res = await fetch(`${API_EQUIPO_PUBLICO}/${encodeURIComponent(numeroSerie)}`, { cache: "no-store" });
        const equipo = await res.json().catch(() => ({}));

        if (!res.ok) {
          throw new Error(equipo.error || "No se pudo consultar el equipo");
        }

        const tarea = `Solicitud automática de asistencia para: ${equipo.descripcion || "Equipo"} - ${equipo.marca_modelo || ""} - N/S ${equipo.numero_serie || numeroSerie} - ${equipo.servicio || ""}`;
        setShowQR(false);
        setModalQR({ equipo, tarea });
        return;
      }
    } catch (errorURL) {
      // Si no es una URL válida, seguimos intentando con el formato JSON anterior.
    }

    let qrData;
    try {
      qrData = JSON.parse(contenido);
    } catch {
      qrData = { info: contenido };
    }

    const tarea = `Solicitud automática de asistencia para: ${qrData.marca || qrData.marca_modelo || qrData.info || "Equipo"} - ${qrData.numeroSerie || qrData.numero_serie || ""} - ${qrData.servicio || ""}`;
    setShowQR(false);
    setModalQR({
      equipo: {
        descripcion: qrData.descripcion || "",
        marca_modelo: qrData.marca_modelo || qrData.marca || "",
        numero_serie: qrData.numeroSerie || qrData.numero_serie || "",
        servicio: qrData.servicio || "",
      },
      tarea,
    });
  };

  const seleccionarReportarFalla = () => {
    if (!modalQR?.tarea) return;
    setNuevaTarea(modalQR.tarea);
    setModalQR(null);
    toast.success("QR leído ✅ Pedido de asistencia preparado");
  };

  const seleccionarMantenimientoUsuario = () => {
    setChecklistUsuario({
      limpieza_ok: "",
      integridad_ok: "",
      verificacion_funcional_ok: "",
      capacitacion_personal_ok: "",
      observaciones: ""
    });
    setModalQR((actual) => actual ? { ...actual, modo: "mantenimiento" } : null);
  };

  const guardarMantenimientoUsuario = async (e) => {
    e.preventDefault();
    if (!modalQR?.equipo) return;

    const campos = [
      checklistUsuario.limpieza_ok,
      checklistUsuario.integridad_ok,
      checklistUsuario.verificacion_funcional_ok,
      checklistUsuario.capacitacion_personal_ok
    ];

    if (campos.some(valor => valor !== "true" && valor !== "false")) {
      toast.error("Debe completar todos los puntos del checklist.");
      return;
    }

    const hayNoConformidad = campos.some(valor => valor === "false");
    if (hayNoConformidad && !checklistUsuario.observaciones.trim()) {
      toast.error("Debe ingresar observaciones para los puntos no conformes.");
      return;
    }

    const mailUsuario = typeof usuario === "object" ? String(usuario?.mail || "").trim() : "";
    const nombreUsuario = typeof usuario === "object"
      ? String(usuario?.nombre || usuario?.mail || "").trim()
      : String(usuario || "").trim();

    const payload = {
      equipo_id: modalQR.equipo.id || null,
      numero_serie: modalQR.equipo.numero_serie || "",
      limpieza_ok: checklistUsuario.limpieza_ok === "true",
      integridad_ok: checklistUsuario.integridad_ok === "true",
      verificacion_funcional_ok: checklistUsuario.verificacion_funcional_ok === "true",
      capacitacion_personal_ok: checklistUsuario.capacitacion_personal_ok === "true",
      observaciones: checklistUsuario.observaciones.trim(),
      usuario_nombre: nombreUsuario,
      usuario_mail: mailUsuario
    };

    setGuardandoMantenimiento(true);
    try {
      const res = await fetch(`${API_URL.Base}/api/mantenimientos-usuario`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Error HTTP ${res.status}`);

      toast.success(data.genero_tarea ? "Mantenimiento registrado y tarea correctiva creada." : "Mantenimiento de usuario registrado correctamente.");
      setModalQR(null);
    } catch (error) {
      console.error("Error guardando mantenimiento de usuario:", error);
      toast.error(error.message || "No se pudo guardar el mantenimiento.");
    } finally {
      setGuardandoMantenimiento(false);
    }
  };

  const handleError = (err) => {
    console.error(err);
    toast.error("Error al leer QR ❌");
  };

  const pendientes = tareas.filter((t) => !t.solucion && !t.fin);
  const enProceso = tareas.filter((t) => t.solucion && !t.fin);
  const finalizadas = tareas.filter((t) => t.fin);

  const tareasFiltradas = filtro === "pendientes" ? pendientes : filtro === "enProceso" ? enProceso : finalizadas;

  return (
    <div className="p-4 max-w-2xl mx-auto">
      <img src="/logosmall_old.png" alt="Logo" className="mx-auto mb-4 w-12 h-auto" />
      <h1 className="text-2xl font-bold mb-4 text-center">
        📌 Pedidos de tareas de{" "}
        <span className="text-blue-700">{typeof usuario === "string" ? usuario : usuario?.nombre || usuario?.mail || "Usuario"}</span>
      </h1>

      <p className="flex space-x-2 mb-4 justify-center">
        <button onClick={fetchTareas} className="bg-blue-400 text-white px-3 py-1 rounded-xl text-sm">🔄 Actualizar lista</button>
        <button type="button" onClick={activarNotificacionesUsuario} className="bg-amber-500 text-white px-3 py-1 rounded-xl text-sm">{pushActivo ? "🔔 Notificaciones activas" : "🔔 Activar notificaciones"}</button>
        <button onClick={onLogout} className="bg-red-500 text-white px-3 py-1 rounded-xl text-sm">Cerrar sesión</button>
      </p>

      <p className="flex space-x-2 mb-4 justify-center">
        <button type="button" onClick={() => setShowQR(!showQR)} className="bg-purple-500 text-white px-3 py-1 rounded-xl my-2">
          {showQR ? "Cerrar lector QR" : "Solicitar asistencia mediante QR"}
        </button>
      </p>

      {showQR && (
        <div className="mt-4">
          <QrReader
            constraints={{ video: { facingMode: { exact: "environment" } } }}
            delay={300}
            style={{ width: "100%" }}
            onError={handleError}
            onScan={handleScan}
          />
        </div>
      )}

      <div className="flex justify-center space-x-2 mb-4">
        <button onClick={() => setFiltro("pendientes")} className={`px-3 py-1 rounded-xl ${filtro === "pendientes" ? "bg-yellow-400 text-white" : "bg-gray-200 text-gray-700"}`}>🕓 Pendientes ({pendientes.length})</button>
        <button onClick={() => setFiltro("enProceso")} className={`px-3 py-1 rounded-xl ${filtro === "enProceso" ? "bg-blue-400 text-white" : "bg-gray-200 text-gray-700"}`}>🧩 En proceso ({enProceso.length})</button>
        <button onClick={() => setFiltro("finalizadas")} className={`px-3 py-1 rounded-xl ${filtro === "finalizadas" ? "bg-green-500 text-white" : "bg-gray-200 text-gray-700"}`}>✅ Finalizadas ({finalizadas.length})</button>
      </div>

      <form onSubmit={handleCrearTarea} className="mb-6 bg-gray-50 p-4 rounded-xl shadow space-y-3">
        <textarea className="w-full p-2 border rounded" placeholder="Descripción de la nueva tarea..." value={nuevaTarea} onChange={(e) => setNuevaTarea(e.target.value)} required />
        <label className="bg-green-200 px-3 py-2 rounded cursor-pointer inline-block">
          Subir imagen
          <input type="file" accept="image/*" onChange={handleImagenChange} className="hidden" />
        </label>

        {previewImagen && (
          <div className="mt-2 relative inline-block">
            <img src={previewImagen} alt="preview" className="w-24 h-24 object-cover rounded shadow" />
            <button type="button" onClick={quitarImagen} className="absolute top-0 right-0 bg-red-600 text-white rounded-full px-1 text-xs">❌</button>
          </div>
        )}

        <button type="submit" className="bg-blue-500 text-white px-4 py-2 rounded-xl" disabled={loading}>{loading ? "Enviando..." : "Enviar pedido"}</button>
      </form>

      {loading ? (
        <div className="flex justify-center items-center py-8"><div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div></div>
      ) : (
        <ul className="space-y-3">
          {tareasFiltradas.length === 0 && <p className="text-center text-gray-500 italic">No hay tareas en esta categoría.</p>}

          {tareasFiltradas.map((t) => (
            <motion.li key={t.id} className="p-3 rounded-xl shadow bg-white" whileHover={{ scale: 1.02 }} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }}>
              <div className="flex items-center space-x-3">
                {t.imagen && (
                  <img src={`data:image/jpeg;base64,${t.imagen}`} alt="Foto" className="w-14 h-14 rounded-lg object-cover cursor-pointer" onClick={() => abrirModal(`data:image/jpeg;base64,${t.imagen}`)} />
                )}
                <div>
                  <p className="font-semibold">#{t.id} — {t.usuario}: {t.tarea}</p>
                  <p className="text-sm text-gray-700 mt-1">🏢 Área: <span className="font-medium">{t.area || "—"}</span></p>
                  <p className="text-sm text-gray-700">🧰 Servicio: <span className="font-medium">{t.servicio || "—"}</span></p>

                  {t.subservicio && <p className="text-sm text-gray-700">🧩 Subservicio: <span className="font-medium">{t.subservicio}</span></p>}
                  {t.descripcion && <p className="text-sm text-green-600 mt-1">🔧 Equipo: {t.descripcion}</p>}
                  {t.marca_modelo && <p className="text-sm text-green-600 mt-1">🔧 Equipo: {t.marca_modelo}</p>}
                  {t.numero_serie && <p className="text-sm text-green-600 mt-1">🔧 N/S: {t.numero_serie}</p>}
                  {t.asignado && <p className="text-sm text-gray-700 mt-1">👷‍♂️ Asignado a: <span className="font-semibold">{t.asignado}</span></p>}
                  {t.fecha && <p className="text-sm text-gray-600 mt-1">📅 Iniciado el {formatTimestamp(t.fecha)}</p>}

                  {t.solucion && (
                    <div className="mt-2 bg-gray-100 rounded p-2">
                      <p className="text-sm font-semibold mb-1">💡 Historial de solución</p>
                      <ul className="text-sm space-y-1 list-disc list-inside">
                        {t.solucion.split("\n").filter((l) => l.trim()).map((linea, idx) => <li key={idx} className="text-gray-700">{linea}</li>)}
                      </ul>
                    </div>
                  )}

                  {t.fecha_comp && <p className="text-xs text-gray-500 mt-1">⏰ Solucionado el {formatTimestamp(t.fecha_comp)}</p>}

                  {t.observacion && (
                    <div className="mt-2 bg-blue-50 border border-blue-200 rounded p-2">
                      <p className="text-sm font-semibold mb-1 text-blue-700">📝 Procesos administrativos</p>
                      <ul className="text-sm space-y-1 list-disc list-inside">
                        {t.observacion.split("\n").filter((l) => l.trim()).map((linea, idx) => <li key={idx} className="text-gray-700">{linea}</li>)}
                      </ul>
                    </div>
                  )}

                  {t.fecha_fin && <p className="text-xs text-gray-500 mt-1">⏰ Finalizado el {formatTimestamp(t.fecha_fin)}</p>}

                  {t.completada && !t.fin && (
                    <div className="mt-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
                      <p className="font-semibold text-amber-900">🛠️ El personal técnico informó que el trabajo está completado.</p>
                      <p className="mt-1 text-sm text-amber-800">¿Desea finalizar la tarea?</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={guardandoConfirmacion}
                          onClick={() => responderConfirmacion(t.id, "si")}
                          className="rounded-lg bg-green-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
                        >
                          Sí, finalizar
                        </button>
                        <button
                          type="button"
                          disabled={guardandoConfirmacion}
                          onClick={() => { setRechazoTareaId(t.id); setMotivoRechazo(""); }}
                          className="rounded-lg bg-red-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
                        >
                          No, todavía no
                        </button>
                      </div>
                      {rechazoTareaId === t.id && (
                        <div className="mt-3 rounded-lg border border-red-200 bg-white p-3">
                          <label className="block text-sm font-semibold text-gray-800">
                            Indique el motivo del rechazo (obligatorio)
                            <textarea
                              value={motivoRechazo}
                              onChange={(e) => setMotivoRechazo(e.target.value)}
                              rows={3}
                              maxLength={2000}
                              required
                              className="mt-1 w-full rounded-lg border border-gray-300 p-2"
                              placeholder="Explique qué problema persiste o qué trabajo falta realizar..."
                            />
                          </label>
                          <div className="mt-2 flex gap-2">
                            <button
                              type="button"
                              disabled={guardandoConfirmacion || !motivoRechazo.trim()}
                              onClick={() => responderConfirmacion(t.id, "no")}
                              className="rounded-lg bg-red-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50"
                            >
                              Enviar rechazo
                            </button>
                            <button
                              type="button"
                              onClick={() => { setRechazoTareaId(null); setMotivoRechazo(""); }}
                              className="rounded-lg bg-gray-200 px-3 py-2 text-sm text-gray-700"
                            >
                              Cancelar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  {t.motivo_rechazo && (
                    <div className="mt-2 rounded-lg border border-red-200 bg-red-50 p-3">
                      <p className="font-semibold text-red-800">📝 Motivo del rechazo informado</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-red-700">{t.motivo_rechazo}</p>
                    </div>
                  )}

                  <div className="mt-3 space-x-2">
                    {filtro === "pendientes" && (
                      <button
                        onClick={async () => {
                          const nuevaDescripcion = prompt("Editar tarea:", t.tarea);
                          if (!nuevaDescripcion || !nuevaDescripcion.trim()) return;

                          try {
                            const res = await fetch(`${API_TAREAS}/${t.id}/editar`, {
                              method: "PUT",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ tarea: nuevaDescripcion }),
                            });

                            if (!res.ok) throw new Error("Error HTTP " + res.status);
                            const tareaActualizada = await res.json();
                            setTareas((prev) => prev.map((task) => task.id === t.id ? tareaActualizada : task));
                            toast.success("✏️ Tarea actualizada correctamente");
                          } catch (err) {
                            console.error(err);
                            toast.error("❌ Error al actualizar la tarea");
                          }
                        }}
                        className="px-3 py-1 bg-blue-500 text-white rounded text-sm"
                      >
                        ✏️ Editar tarea
                      </button>
                    )}

                    {filtro === "enProceso" && !t.fin && !t.completada && (
                      <p className="text-xs text-gray-500">La finalización será solicitada por el personal técnico cuando complete el trabajo.</p>
                    )}
                  </div>
                </div>
              </div>
            </motion.li>
          ))}
        </ul>
      )}

      {modalQR && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
            {modalQR.modo === "mantenimiento" ? (
              <form onSubmit={guardarMantenimientoUsuario}>
                <div className="mb-3 flex items-center gap-2">
                  <span className="text-2xl">🧰</span>
                  <h2 className="text-xl font-bold text-gray-800">MANTENIMIENTO DE USUARIO</h2>
                </div>
                <div className="mb-4 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
                  <p><strong>Equipo:</strong> {modalQR.equipo?.descripcion || modalQR.equipo?.marca_modelo || "No informado"}</p>
                  <p><strong>N.º de serie:</strong> {modalQR.equipo?.numero_serie || "No informado"}</p>
                  <p><strong>Servicio:</strong> {modalQR.equipo?.servicio || "No informado"}</p>
                </div>

                <div className="max-h-[55vh] space-y-4 overflow-y-auto pr-1">
                  <div className="rounded-lg border p-3">
                    <p className="mb-2 font-semibold text-gray-800">1. Inspección visual</p>
                    {[
                      { key: "limpieza_ok", label: "1-A. Limpieza OK" },
                      { key: "integridad_ok", label: "1-B. Integridad OK" }
                    ].map(item => (
                      <label key={item.key} className="mb-3 block text-sm text-gray-700">
                        <span className="mb-1 block font-medium">{item.label}</span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            aria-pressed={checklistUsuario[item.key] === "true"}
                            onClick={() => setChecklistUsuario(prev => ({ ...prev, [item.key]: "true" }))}
                            className={`rounded-lg border px-3 py-3 font-semibold text-green-700 transition ${checklistUsuario[item.key] === "true" ? "border-green-600 bg-green-50 ring-2 ring-green-200" : "border-gray-300 bg-white hover:bg-green-50"}`}
                          >
                            Conforme
                          </button>
                          <button
                            type="button"
                            aria-pressed={checklistUsuario[item.key] === "false"}
                            onClick={() => setChecklistUsuario(prev => ({ ...prev, [item.key]: "false" }))}
                            className={`rounded-lg border px-3 py-3 font-semibold text-red-700 transition ${checklistUsuario[item.key] === "false" ? "border-red-600 bg-red-50 ring-2 ring-red-200" : "border-gray-300 bg-white hover:bg-red-50"}`}
                          >
                            No conforme
                          </button>
                        </div>
                      </label>
                    ))}
                  </div>

                  {[
                    { key: "verificacion_funcional_ok", label: "2. Verificación funcional" },
                    { key: "capacitacion_personal_ok", label: "3. Capacitación del personal" }
                  ].map(item => (
                    <label key={item.key} className="block rounded-lg border p-3 text-sm text-gray-700">
                      <span className="mb-2 block font-semibold">{item.label}</span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          aria-pressed={checklistUsuario[item.key] === "true"}
                          onClick={() => setChecklistUsuario(prev => ({ ...prev, [item.key]: "true" }))}
                          className={`rounded-lg border px-3 py-3 font-semibold text-green-700 transition ${checklistUsuario[item.key] === "true" ? "border-green-600 bg-green-50 ring-2 ring-green-200" : "border-gray-300 bg-white hover:bg-green-50"}`}
                        >
                          Conforme
                        </button>
                        <button
                          type="button"
                          aria-pressed={checklistUsuario[item.key] === "false"}
                          onClick={() => setChecklistUsuario(prev => ({ ...prev, [item.key]: "false" }))}
                          className={`rounded-lg border px-3 py-3 font-semibold text-red-700 transition ${checklistUsuario[item.key] === "false" ? "border-red-600 bg-red-50 ring-2 ring-red-200" : "border-gray-300 bg-white hover:bg-red-50"}`}
                        >
                          No conforme
                        </button>
                      </div>
                    </label>
                  ))}

                  {["limpieza_ok", "integridad_ok", "verificacion_funcional_ok", "capacitacion_personal_ok"].some(key => checklistUsuario[key] === "false") && (
                    <label className="block text-sm font-medium text-gray-700">
                      Observaciones (obligatorio si hay puntos no conformes)
                      <textarea
                        value={checklistUsuario.observaciones}
                        onChange={e => setChecklistUsuario(prev => ({ ...prev, observaciones: e.target.value }))}
                        rows={3}
                        required
                        className="mt-1 w-full rounded-lg border border-gray-300 p-2"
                        placeholder="Describa qué se encontró..."
                      />
                    </label>
                  )}
                </div>

                <div className="mt-5 flex justify-between gap-2">
                  <button type="button" onClick={() => setModalQR((actual) => actual ? { ...actual, modo: undefined } : null)} className="rounded-xl bg-gray-200 px-4 py-2 text-gray-700">
                    Volver
                  </button>
                  <button type="submit" disabled={guardandoMantenimiento} className="rounded-xl bg-emerald-600 px-4 py-2 font-semibold text-white disabled:opacity-60">
                    {guardandoMantenimiento ? "Guardando..." : "Guardar mantenimiento"}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <h2 className="mb-2 text-center text-xl font-bold text-gray-800">¿Qué desea realizar?</h2>
                <p className="mb-4 text-center text-sm text-gray-600">
                  {modalQR.equipo?.descripcion || modalQR.equipo?.marca_modelo || "Equipo identificado"}
                  {modalQR.equipo?.numero_serie ? ` · N/S ${modalQR.equipo.numero_serie}` : ""}
                </p>
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={seleccionarMantenimientoUsuario}
                    className="w-full rounded-xl bg-emerald-600 px-4 py-4 text-left font-bold text-white shadow hover:bg-emerald-700"
                  >
                    <span className="block">1. MANTENIMIENTO DE USUARIO</span>
                    <span className="mt-1 block text-sm font-normal text-emerald-50">Registrar el mantenimiento básico del equipo</span>
                  </button>
                  <button
                    type="button"
                    onClick={seleccionarReportarFalla}
                    className="w-full rounded-xl bg-blue-600 px-4 py-4 text-left font-bold text-white shadow hover:bg-blue-700"
                  >
                    <span className="block">2. REPORTAR FALLA</span>
                    <span className="mt-1 block text-sm font-normal text-blue-50">Continuar con el pedido de asistencia habitual</span>
                  </button>
                </div>
                <button type="button" onClick={() => setModalQR(null)} className="mt-4 w-full rounded-xl bg-gray-100 px-4 py-2 text-gray-700">
                  Cancelar
                </button>
              </>
            )}
          </div>
        </div>
      )}

      <AnimatePresence>
        {modalImagen && (
          <motion.div key="modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50" onClick={cerrarModal}>
            <motion.img src={modalImagen} alt="Ampliada" initial={{ scale: 0.8 }} animate={{ scale: 1 }} exit={{ scale: 0.8 }} className="max-w-full max-h-full rounded-xl shadow-lg" onClick={(e) => e.stopPropagation()} />
          </motion.div>
        )}
      </AnimatePresence>

      <ToastContainer position="bottom-right" autoClose={2000} />
    </div>
  );
}
