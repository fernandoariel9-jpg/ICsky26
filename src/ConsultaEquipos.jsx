import { useEffect, useMemo, useState } from "react";
import { API_URL } from "./config";

const texto = (v) => String(v ?? "").trim();
const normalizar = (v) => texto(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const fechaISO = (v) => {
  if (!v) return "";
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const opciones = (arr) => {
  const unicas = new Map();
  arr.map(texto).filter(Boolean).forEach((v) => {
    const k = normalizar(v);
    if (k && !unicas.has(k)) unicas.set(k, v);
  });
  return [...unicas.values()].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
};
const valorSubservicio = (e) => e.sub_servicio ?? e.subservicio ?? "";
const valorPeriodo = (e) => e.periodo_mantenimiento ?? e.periodo_preventivo ?? e.periodo_mant ?? "";

export default function ConsultaEquipos({ onVolver }) {
  const [equipos, setEquipos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const [pagina, setPagina] = useState(1);
  const porPagina = 50;
  const [f, setF] = useState({
    area: "", servicio: "", subservicio: "", estado: "", marca: "",
    descripcion: "", serie: "", altaDesde: "", altaHasta: "", texto: ""
  });

  const actualizar = (campo, valor) => {
    setF((p) => ({ ...p, [campo]: valor }));
    setPagina(1);
  };

  const cargarEquipos = async () => {
    setCargando(true);
    setError("");
    try {
      const res = await fetch(API_URL.Equipos);
      if (!res.ok) throw new Error(`Error HTTP ${res.status}`);
      const data = await res.json();
      const lista = Array.isArray(data) ? data : Array.isArray(data.equipos) ? data.equipos : [];
      setEquipos(lista);
    } catch (e) {
      console.error("Error cargando consulta global de equipos:", e);
      setError(e.message || "No se pudieron cargar los equipos.");
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargarEquipos(); }, []);

  const listas = useMemo(() => ({
    areas: opciones(equipos.map((e) => e.area || "Sin área")),
    servicios: opciones(equipos.map((e) => e.servicio || "Sin servicio")),
    subservicios: opciones(equipos.map((e) => valorSubservicio(e) || "Sin subservicio")),
    estados: opciones(equipos.map((e) => e.estado || "Sin estado")),
    marcas: opciones(equipos.map((e) => e.marca_modelo || "Sin marca/modelo")),
    descripciones: opciones(equipos.map((e) => e.descripcion || "Sin descripción"))
  }), [equipos]);

  const filtrados = useMemo(() => equipos.filter((e) => {
    const area = e.area || "Sin área";
    const servicio = e.servicio || "Sin servicio";
    const sub = valorSubservicio(e) || "Sin subservicio";
    const estado = e.estado || "Sin estado";
    const marca = e.marca_modelo || "Sin marca/modelo";
    const descripcion = e.descripcion || "Sin descripción";
    const alta = fechaISO(e.fecha_alta);
    const busqueda = normalizar([
      e.id, e.numero_serie, e.descripcion, e.marca_modelo, e.area, e.servicio,
      valorSubservicio(e), e.estado, e.fecha_alta, e.ultimo_mant,
      valorPeriodo(e), e.tipo, e.modelo, e.fabricante
    ].join(" "));
    return (!f.area || normalizar(area) === normalizar(f.area))
      && (!f.servicio || normalizar(servicio) === normalizar(f.servicio))
      && (!f.subservicio || normalizar(sub) === normalizar(f.subservicio))
      && (!f.estado || normalizar(estado) === normalizar(f.estado))
      && (!f.marca || normalizar(marca).includes(normalizar(f.marca)))
      && (!f.descripcion || normalizar(descripcion).includes(normalizar(f.descripcion)))
      && (!f.serie || normalizar(e.numero_serie).includes(normalizar(f.serie)))
      && (!f.altaDesde || (alta && alta >= f.altaDesde))
      && (!f.altaHasta || (alta && alta <= f.altaHasta))
      && (!f.texto || busqueda.includes(normalizar(f.texto)));
  }).sort((a, b) =>
    String(a.area || "").localeCompare(String(b.area || ""), "es", { sensitivity: "base" }) ||
    String(a.servicio || "").localeCompare(String(b.servicio || ""), "es", { sensitivity: "base" }) ||
    String(a.descripcion || "").localeCompare(String(b.descripcion || ""), "es", { sensitivity: "base" })
  ), [equipos, f]);

  const totalPaginas = Math.max(1, Math.ceil(filtrados.length / porPagina));
  const visibles = filtrados.slice((pagina - 1) * porPagina, pagina * porPagina);

  const limpiar = () => {
    setF({ area: "", servicio: "", subservicio: "", estado: "", marca: "", descripcion: "", serie: "", altaDesde: "", altaHasta: "", texto: "" });
    setPagina(1);
  };

  const exportar = () => {
    const columnas = [
      ["ID", "id"], ["Descripción", "descripcion"], ["Marca / Modelo", "marca_modelo"],
      ["Número de serie", "numero_serie"], ["Área", "area"], ["Servicio", "servicio"],
      ["Subservicio", "sub"], ["Estado", "estado"], ["Fecha de alta", "fecha_alta"],
      ["Último mantenimiento", "ultimo_mant"], ["Período de mantenimiento", "periodo"]
    ];
    const escapar = (v) => String(v ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
    const celda = (v) => `<Cell><Data ss:Type="String">${escapar(v)}</Data></Cell>`;
    const filas = filtrados.map((e) => columnas.map(([, k]) => celda(
      k === "sub" ? valorSubservicio(e) : k === "periodo" ? valorPeriodo(e) : e[k]
    )).join(""));
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Equipos"><Table>
<Row>${columnas.map(([h]) => celda(h)).join("")}</Row>${filas.map((r) => `<Row>${r}</Row>`).join("")}
</Table></Worksheet></Workbook>`;
    const blob = new Blob(["\\uFEFF", xml], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `consulta_equipos_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const selector = (label, campo, values) => (
    <label className="block text-sm font-semibold text-gray-700">{label}
      <select value={f[campo]} onChange={(e) => actualizar(campo, e.target.value)} className="mt-1 w-full border rounded-lg p-2 bg-white font-normal">
        <option value="">Todos</option>{values.map((v) => <option key={v} value={v}>{v}</option>)}
      </select>
    </label>
  );
  const campoTexto = (label, campo, placeholder) => (
    <label className="block text-sm font-semibold text-gray-700">{label}
      <input value={f[campo]} onChange={(e) => actualizar(campo, e.target.value)} placeholder={placeholder} className="mt-1 w-full border rounded-lg p-2 font-normal" />
    </label>
  );

  return <div className="p-4 max-w-7xl mx-auto">
    <div className="flex flex-wrap justify-between items-center gap-3 mb-5">
      <div><h1 className="text-2xl font-bold text-gray-800">🏥 Consulta y exportación de equipos</h1><p className="text-sm text-gray-600">Inventario completo · Incluye todos los estados · {equipos.length.toLocaleString("es-AR")} equipos registrados</p></div>
      <button onClick={onVolver} className="bg-gray-600 hover:bg-gray-700 text-white px-4 py-2 rounded-xl">← Volver al panel</button>
    </div>
    <section className="bg-white rounded-2xl shadow p-4 mb-5">
      <div className="flex justify-between items-center mb-3"><h2 className="font-bold text-lg">Filtros combinables</h2><button onClick={limpiar} className="text-sm text-blue-700 underline">Limpiar filtros</button></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {selector("Área", "area", listas.areas)}
        {selector("Servicio", "servicio", listas.servicios)}
        {selector("Subservicio", "subservicio", listas.subservicios)}
        {selector("Estado", "estado", listas.estados)}
        {campoTexto("Marca / Modelo", "marca", "Buscar marca o modelo...")}
        {campoTexto("Descripción", "descripcion", "Buscar descripción...")}
        {campoTexto("Número de serie", "serie", "Buscar número de serie...")}
        <label className="text-sm font-semibold">Fecha de alta desde<input type="date" value={f.altaDesde} onChange={(e) => actualizar("altaDesde", e.target.value)} className="mt-1 w-full border rounded-lg p-2 font-normal" /></label>
        <label className="text-sm font-semibold">Fecha de alta hasta<input type="date" value={f.altaHasta} onChange={(e) => actualizar("altaHasta", e.target.value)} className="mt-1 w-full border rounded-lg p-2 font-normal" /></label>
        <label className="text-sm font-semibold sm:col-span-2 lg:col-span-2">Búsqueda general<input value={f.texto} onChange={(e) => actualizar("texto", e.target.value)} placeholder="ID, equipo, marca/modelo, serie, área, servicio, estado..." className="mt-1 w-full border rounded-lg p-2 font-normal" /></label>
      </div>
    </section>
    <section className="bg-white rounded-2xl shadow p-4">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
        <div><p className="text-2xl font-bold">{filtrados.length.toLocaleString("es-AR")}</p><p className="text-sm text-gray-600">Equipos coincidentes</p></div>
        <div className="flex gap-2"><button onClick={cargarEquipos} disabled={cargando} className="bg-blue-600 text-white px-3 py-2 rounded-xl disabled:opacity-50">{cargando ? "Actualizando..." : "↻ Actualizar"}</button><button onClick={exportar} disabled={!filtrados.length || cargando} className="bg-green-700 text-white px-3 py-2 rounded-xl font-semibold disabled:bg-gray-300">⬇ Exportar XLS ({filtrados.length})</button></div>
      </div>
      {cargando && <p className="text-gray-500 py-6 text-center">Consultando inventario completo...</p>}
      {!cargando && error && <div className="text-red-600 py-4">{error}<button onClick={cargarEquipos} className="ml-3 underline">Reintentar</button></div>}
      {!cargando && !error && <div className="overflow-x-auto"><table className="min-w-full text-sm">
        <thead className="bg-gray-100"><tr>{["ID","Descripción","Marca / Modelo","Nº serie","Área","Servicio / Subservicio","Estado","Fecha alta","Último mant."].map((h) => <th key={h} className="text-left p-3 whitespace-nowrap">{h}</th>)}</tr></thead>
        <tbody>
          {visibles.map((e) => <tr key={e.id ?? e.numero_serie} className="border-b hover:bg-gray-50">
            <td className="p-3 whitespace-nowrap">#{e.id ?? "—"}</td><td className="p-3 min-w-52">{e.descripcion || "—"}</td><td className="p-3 min-w-40">{e.marca_modelo || "—"}</td><td className="p-3 whitespace-nowrap">{e.numero_serie || "—"}</td><td className="p-3 whitespace-nowrap">{e.area || "—"}</td><td className="p-3">{e.servicio || "—"}<br/><span className="text-xs text-gray-500">{valorSubservicio(e)}</span></td><td className="p-3 whitespace-nowrap">{e.estado || "Sin estado"}</td><td className="p-3 whitespace-nowrap">{e.fecha_alta || "—"}</td><td className="p-3 whitespace-nowrap">{e.ultimo_mant || "—"}</td>
          </tr>)}
          {!visibles.length && <tr><td colSpan="9" className="p-8 text-center text-gray-500">No hay equipos coincidentes con los filtros.</td></tr>}
        </tbody>
      </table></div>}
      {!cargando && !error && <div className="flex flex-wrap justify-between items-center gap-2 mt-4 text-sm"><span>Mostrando {filtrados.length ? (pagina - 1) * porPagina + 1 : 0}–{Math.min(pagina * porPagina, filtrados.length)} de {filtrados.length}</span><div className="flex gap-2 items-center"><button disabled={pagina <= 1} onClick={() => setPagina((p) => Math.max(1, p - 1))} className="border rounded-lg px-3 py-1 disabled:opacity-40">Anterior</button><span>Página {pagina} de {totalPaginas}</span><button disabled={pagina >= totalPaginas} onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))} className="border rounded-lg px-3 py-1 disabled:opacity-40">Siguiente</button></div></div>}
    </section>
  </div>;
}
