import React, { useMemo, useState } from "react";

const txt = (v) => String(v ?? "").trim();
const norm = (v) => txt(v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const fechaDia = (v) => {
  if (!v) return "";
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : new Date(d.getTime() - d.getTimezoneOffset()*60000).toISOString().slice(0,10);
};
const estadoDe = (t) => {
  if (norm(t.estado).includes("cancel")) return "Cancelada";
  if (t.fin || t.fecha_fin) return "Finalizada";
  if (txt(t.solucion) || t.fecha_comp) return "En proceso";
  return "Pendiente";
};
// Deduplica también diferencias de mayúsculas, acentos y espacios sobrantes.
// Conserva una etiqueta legible para mostrar en cada selector.
const opciones = (arr) => {
  const unicas = new Map();
  arr.map(txt).filter(Boolean).forEach((valor) => {
    const clave = norm(valor);
    if (clave && !unicas.has(clave)) unicas.set(clave, valor);
  });
  return [...unicas.values()].sort((a,b)=>a.localeCompare(b,"es",{sensitivity:"base"}));
};

export default function ConsultaTareas({ tareas = [], loading = false, onActualizar, onVolver }) {
  const [f, setF] = useState({area:"",servicio:"",tecnico:"",solicitante:"",estado:"",tipo:"",desde:"",hasta:"",serie:"",texto:""});
  const [pagina,setPagina] = useState(1);
  const porPagina = 50;
  const set = (k,v) => { setF(p=>({...p,[k]:v})); setPagina(1); };
  const listas = useMemo(()=>({
    areas: opciones(tareas.map(t=>t.reasignado_a||t.area||"Sin área")),
    servicios: opciones(tareas.map(t=>t.servicio||"Sin servicio")),
    tecnicos: opciones(tareas.map(t=>t.asignado||"No asignado")),
    solicitantes: opciones(tareas.map(t=>t.solicitado_por||t.usuario||"Sin solicitante")),
    tipos: opciones(tareas.map(t=>t.tipo_mantenimiento||"Sin tipo"))
  }),[tareas]);

  const filtradas = useMemo(()=>tareas.filter(t=>{
    const area=t.reasignado_a||t.area||"Sin área";
    const tecnico=t.asignado||"No asignado";
    const solicitante=t.solicitado_por||t.usuario||"Sin solicitante";
    const fecha=fechaDia(t.fecha);
    const busqueda=norm([t.id,t.tarea,t.usuario,t.solicitado_por,t.area,t.reasignado_a,t.servicio,t.subservicio,t.sub_servicio,t.asignado,t.diagnostico,t.solucion,t.observacion,t.numero_serie,t.marca_modelo].join(" "));
    return (!f.area||norm(area)===norm(f.area))
      &&(!f.servicio||norm(t.servicio||"Sin servicio")===norm(f.servicio))
      &&(!f.tecnico||norm(tecnico)===norm(f.tecnico))
      &&(!f.solicitante||norm(solicitante)===norm(f.solicitante))
      &&(!f.estado||estadoDe(t)===f.estado)
      &&(!f.tipo||norm(t.tipo_mantenimiento||"Sin tipo")===norm(f.tipo))
      &&(!f.desde||(fecha&&fecha>=f.desde))
      &&(!f.hasta||(fecha&&fecha<=f.hasta))
      &&(!f.serie||norm(t.numero_serie).includes(norm(f.serie)))
      &&(!f.texto||busqueda.includes(norm(f.texto)));
  }).sort((a,b)=>new Date(b.fecha||0)-new Date(a.fecha||0)),[tareas,f]);

  const totalPaginas=Math.max(1,Math.ceil(filtradas.length/porPagina));
  const visibles=filtradas.slice((pagina-1)*porPagina,pagina*porPagina);
  const limpiar=()=>{setF({area:"",servicio:"",tecnico:"",solicitante:"",estado:"",tipo:"",desde:"",hasta:"",serie:"",texto:""});setPagina(1);};

  const exportar=()=>{
    const cols=[["ID","id"],["Fecha","fecha"],["Área","area"],["Área destino","reasignado_a"],["Servicio","servicio"],["Subservicio","sub"],["Solicitante","solicitado_por"],["Usuario","usuario"],["Técnico","asignado"],["Tipo","tipo_mantenimiento"],["Estado","_estado"],["Tarea","tarea"],["Diagnóstico","diagnostico"],["Solución","solucion"],["Observaciones","observacion"],["Nº serie","numero_serie"],["Equipo","descripcion"],["Marca/modelo","marca_modelo"],["Fecha solución","fecha_comp"],["Fecha finalización","fecha_fin"]];
    const esc=v=>String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
    const cell=v=>`<Cell><Data ss:Type="String">${esc(v)}</Data></Cell>`;
    const rows=filtradas.map(t=>cols.map(([,k])=>cell(k==="_estado"?estadoDe(t):k==="sub"?(t.subservicio||t.sub_servicio):t[k])).join(""));
    const xml=`<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="Tareas"><Table>
<Row>${cols.map(([h])=>cell(h)).join("")}</Row>${rows.map(r=>`<Row>${r}</Row>`).join("")}
</Table></Worksheet></Workbook>`;
    const blob=new Blob(["\uFEFF",xml],{type:"application/vnd.ms-excel;charset=utf-8"});
    const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`consulta_tareas_${new Date().toISOString().slice(0,10)}.xls`;document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
  };
  const select=(label,key,values)=><label className="block text-sm font-semibold text-gray-700">{label}<select value={f[key]} onChange={e=>set(key,e.target.value)} className="mt-1 w-full border rounded-lg p-2 bg-white font-normal"><option value="">Todas</option>{values.map(v=><option key={v}>{v}</option>)}</select></label>;

  return <div className="p-4 max-w-7xl mx-auto">
    <div className="flex flex-wrap justify-between items-center gap-3 mb-5"><div><h1 className="text-2xl font-bold text-gray-800">📚 Consulta y exportación de tareas</h1><p className="text-sm text-gray-600">Todas las áreas · {tareas.length.toLocaleString("es-AR")} registros disponibles</p></div><button onClick={onVolver} className="bg-gray-500 text-white px-4 py-2 rounded-xl">← Volver al panel</button></div>
    <section className="bg-white rounded-2xl shadow p-4 mb-5">
      <div className="flex justify-between items-center mb-3"><h2 className="font-bold text-lg">Filtros combinables</h2><button onClick={limpiar} className="text-sm text-blue-700 underline">Limpiar filtros</button></div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {select("Área","area",listas.areas)}{select("Servicio","servicio",listas.servicios)}{select("Técnico","tecnico",listas.tecnicos)}{select("Solicitante","solicitante",listas.solicitantes)}{select("Estado","estado",["Pendiente","En proceso","Finalizada","Cancelada"])}{select("Tipo de mantenimiento","tipo",listas.tipos)}
        <label className="text-sm font-semibold">Fecha desde<input type="date" value={f.desde} onChange={e=>set("desde",e.target.value)} className="mt-1 w-full border rounded-lg p-2 font-normal"/></label>
        <label className="text-sm font-semibold">Fecha hasta<input type="date" value={f.hasta} onChange={e=>set("hasta",e.target.value)} className="mt-1 w-full border rounded-lg p-2 font-normal"/></label>
        <label className="text-sm font-semibold">Número de serie<input value={f.serie} onChange={e=>set("serie",e.target.value)} placeholder="Buscar serie..." className="mt-1 w-full border rounded-lg p-2 font-normal"/></label>
        <label className="text-sm font-semibold sm:col-span-2 lg:col-span-3">Búsqueda general<input value={f.texto} onChange={e=>set("texto",e.target.value)} placeholder="ID, tarea, diagnóstico, solución, observaciones, equipo..." className="mt-1 w-full border rounded-lg p-2 font-normal"/></label>
      </div>
    </section>
    <section className="bg-white rounded-2xl shadow p-4">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-4"><div><p className="text-2xl font-bold">{filtradas.length.toLocaleString("es-AR")}</p><p className="text-sm text-gray-600">Tareas coincidentes</p></div><div className="flex gap-2"><button onClick={onActualizar} disabled={loading} className="bg-blue-600 text-white px-3 py-2 rounded-xl disabled:opacity-50">{loading?"Actualizando...":"↻ Actualizar"}</button><button onClick={exportar} disabled={!filtradas.length} className="bg-green-700 text-white px-3 py-2 rounded-xl font-semibold disabled:bg-gray-300">⬇ Exportar XLS ({filtradas.length})</button></div></div>
      <div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="bg-gray-100"><tr>{["ID / Fecha","Área","Servicio","Solicitante","Técnico","Estado","Tarea / Equipo"].map(x=><th key={x} className="text-left p-3 whitespace-nowrap">{x}</th>)}</tr></thead><tbody>
        {visibles.map(t=><tr key={t.id} className="border-b hover:bg-gray-50"><td className="p-3 whitespace-nowrap"><strong>#{t.id}</strong><br/><span className="text-xs text-gray-500">{t.fecha||"—"}</span></td><td className="p-3">{t.reasignado_a||t.area||"—"}</td><td className="p-3">{t.servicio||"—"}<br/><span className="text-xs text-gray-500">{t.subservicio||t.sub_servicio||""}</span></td><td className="p-3">{t.solicitado_por||t.usuario||"—"}</td><td className="p-3">{t.asignado||"No asignado"}</td><td className="p-3"><span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-semibold">{estadoDe(t)}</span></td><td className="p-3 min-w-64"><p className="font-medium">{t.tarea||"—"}</p><p className="text-xs text-gray-500">{t.numero_serie||""} {t.descripcion||""}</p></td></tr>)}
        {!visibles.length&&<tr><td colSpan="7" className="p-8 text-center text-gray-500">{loading?"Cargando tareas...":"No hay tareas coincidentes."}</td></tr>}
      </tbody></table></div>
      <div className="flex flex-wrap justify-between items-center gap-2 mt-4 text-sm"><span>Mostrando {filtradas.length?(pagina-1)*porPagina+1:0}–{Math.min(pagina*porPagina,filtradas.length)} de {filtradas.length}</span><div className="flex gap-2 items-center"><button disabled={pagina<=1} onClick={()=>setPagina(p=>Math.max(1,p-1))} className="border rounded-lg px-3 py-1 disabled:opacity-40">Anterior</button><span>Página {pagina} de {totalPaginas}</span><button disabled={pagina>=totalPaginas} onClick={()=>setPagina(p=>Math.min(totalPaginas,p+1))} className="border rounded-lg px-3 py-1 disabled:opacity-40">Siguiente</button></div></div>
    </section>
  </div>;
}
