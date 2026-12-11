import { fechaCalendario, mostrarFecha } from "./utils/fechas";
import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";


const fechaInstante = (valor) => {
  if (!valor) return null;
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor;
  const texto = String(valor).trim();
  const soloFecha = texto.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (soloFecha) return new Date(Number(soloFecha[1]), Number(soloFecha[2]) - 1, Number(soloFecha[3]));
  const fecha = new Date(texto);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
};

const categoriaEstado = (valor) => {
  const estado = String(valor || "").trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (estado === "activo") return "activo";
  if (estado === "activo restringido") return "activo_restringido";
  return "fuera_de_servicio";
};

const calcularDisponibilidadPeriodo = (historialOriginal, fechaAltaValor, inicioPeriodo, finPeriodo, estadoActual) => {
  const historial = [...(Array.isArray(historialOriginal) ? historialOriginal : [])]
    .map((registro) => ({ ...registro, instante: fechaInstante(registro.fecha) }))
    .filter((registro) => registro.instante)
    .sort((a, b) => a.instante - b.instante || Number(a.id || 0) - Number(b.id || 0));

  const fechaAlta = fechaInstante(fechaAltaValor);
  const inicio = fechaAlta && fechaAlta > inicioPeriodo ? fechaAlta : inicioPeriodo;
  const ahora = new Date();
  const fin = finPeriodo < ahora ? finPeriodo : ahora;
  const segundos = { activo: 0, activo_restringido: 0, fuera_de_servicio: 0 };
  if (fin <= inicio) return segundos;

  const sumar = (estado, desde, hasta) => {
    if (!estado || !desde || !hasta || hasta <= desde) return;
    const a = desde > inicio ? desde : inicio;
    const b = hasta < fin ? hasta : fin;
    if (b > a) segundos[categoriaEstado(estado)] += (b.getTime() - a.getTime()) / 1000;
  };

  if (historial.length === 0) {
    sumar(estadoActual, inicio, fin);
  } else {
    const primera = historial[0];
    if (fechaAlta && primera.instante > fechaAlta && primera.estado_anterior) {
      sumar(primera.estado_anterior, fechaAlta, primera.instante);
    }
    historial.forEach((registro, indice) => {
      const siguiente = historial[indice + 1];
      sumar(registro.estado_nuevo, registro.instante, siguiente?.instante || fin);
    });
  }

  return {
    activo: segundos.activo / 86400,
    activo_restringido: segundos.activo_restringido / 86400,
    fuera_de_servicio: segundos.fuera_de_servicio / 86400
  };
};

/**
 * Componente compacto y reutilizable para mostrar estadísticas de un equipo.
 * Acepta directamente el objeto devuelto por /api/estadisticas/equipo/:numero_serie.
 */
export default function EstadisticasEquipo({ equipo, className = "" }) {
  const [mostrarDisponibilidad, setMostrarDisponibilidad] = useState(false);
  if (!equipo) return null;

  const correctivos = Number(
    equipo.mantenimientos?.correctivos ?? equipo.correctivos
  ) || 0;
  const preventivos = Number(
    equipo.mantenimientos?.preventivos ?? equipo.preventivos
  ) || 0;
  const totalMantenimientos = Number(
    equipo.mantenimientos?.total ?? equipo.total_mantenimientos
  ) || correctivos + preventivos;

  const diasFueraServicio = Number(
    equipo.dias_fuera_servicio ?? equipo.diasFueraServicio
  ) || 0;


  const fechaAltaDisponibilidad = equipo.equipo?.fecha_alta ?? equipo.fecha_alta ?? null;
  const historialEstados = equipo.historial_estados || [];
  const disponibilidadPeriodos = useMemo(() => {
    const ahora = new Date();
    const inicioAnio = new Date(ahora.getFullYear(), 0, 1);
    const finAnio = new Date(ahora.getFullYear() + 1, 0, 1);
    const inicioMes = new Date(ahora.getFullYear(), ahora.getMonth(), 1);
    const finMes = new Date(ahora.getFullYear(), ahora.getMonth() + 1, 1);
    const estadoActual = equipo.equipo?.estado ?? equipo.estado;
    const calcular = (inicio, fin) => calcularDisponibilidadPeriodo(
      historialEstados, fechaAltaDisponibilidad, inicio, fin, estadoActual
    );
    return [
      { clave: "historico", titulo: "Histórico total", rango: fechaAltaDisponibilidad ? \`Desde \${mostrarFecha(fechaAltaDisponibilidad)} hasta hoy\` : "Desde el alta del equipo", datos: calcular(fechaInstante(fechaAltaDisponibilidad) || inicioAnio, ahora) },
      { clave: "anio", titulo: \`Año calendario \${ahora.getFullYear()}\`, rango: \`01/01/\${ahora.getFullYear()} al 31/12/\${ahora.getFullYear()} · acumulado al día de hoy\`, datos: calcular(inicioAnio, finAnio) },
      { clave: "mes", titulo: "Mes calendario actual", rango: \`01/\${String(ahora.getMonth()+1).padStart(2,"0")}/\${ahora.getFullYear()} al último día del mes · acumulado al día de hoy\`, datos: calcular(inicioMes, finMes) }
    ];
  }, [historialEstados, fechaAltaDisponibilidad, equipo.equipo?.estado, equipo.estado]);

  const equiposSimilares = Number(
    equipo.equipos_similares ?? equipo.equiposSimilares
  ) || 0;

  const evolucionIngresos = Array.isArray(equipo.evolucion_ingresos)
    ? equipo.evolucion_ingresos
        .map((registro) => ({
          periodo: String(registro.periodo ?? ""),
          ingresos: Number(registro.ingresos) || 0,
        }))
        .filter((registro) => registro.periodo)
    : [];

  let tendencia = null;
  if (evolucionIngresos.length >= 2) {
    const primero = evolucionIngresos[0].ingresos;
    const ultimo = evolucionIngresos[evolucionIngresos.length - 1].ingresos;

    if (ultimo > primero) tendencia = "aumenta";
    else if (ultimo < primero) tendencia = "disminuye";
    else tendencia = "estable";
  }

  const tmfDias = equipo.tmf?.dias ?? null;
  const ipa = equipo.ipa ?? null;
  const fechaAlta = equipo.equipo?.fecha_alta ?? equipo.fecha_alta ?? null;
  const fechaAltaDate = fechaCalendario(fechaAlta);
  const tieneFechaAlta = Boolean(
    fechaAltaDate && !Number.isNaN(fechaAltaDate.getTime())
  );
  const tieneIngresosTmf = correctivos > 0;

  const fechaAltaFormateada = mostrarFecha(fechaAlta, "Sin datos");

  const diasTotalesDesdeAlta = tieneFechaAlta
    ? Math.max(
        0,
        Math.floor((Date.now() - fechaAltaDate.getTime()) / 86400000)
      )
    : null;

  const Item = ({ icon, value, label, title }) => (
    <div
      className="flex-1 min-w-0 rounded-lg bg-gray-50 border border-gray-100 px-2 py-2 text-center"
      title={title}
    >
      <div className="text-base leading-none font-bold text-gray-800">
        {icon} {value}
      </div>
      <div className="mt-1 text-[10px] leading-tight text-gray-500 truncate">
        {label}
      </div>
    </div>
  );

  return (
    <div className={`w-full ${className}`}>
      <div className="flex gap-1.5 overflow-hidden">
        <Item icon="🔧" value={correctivos} label="Correctivos" />
        <Item icon="🛠️" value={preventivos} label="Preventivos" />
        <Item icon="📋" value={totalMantenimientos} label="Total" />
        <button type="button" onClick={() => setMostrarDisponibilidad(true)} className="flex-1 min-w-0 rounded-lg bg-amber-50 border border-amber-200 px-2 py-2 text-center hover:bg-amber-100 hover:border-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400" title="Ver detalle de disponibilidad del equipo">
          <div className="text-base leading-none font-bold text-gray-800">⏱️ {diasFueraServicio}</div>
          <div className="mt-1 text-[10px] leading-tight text-gray-600 truncate">Días fuera · Ver detalle</div>
        </button>
        <Item icon="👥" value={equiposSimilares} label="Similares" />
      </div>

      <div className="mt-3 rounded-lg border border-gray-100 bg-white px-3 py-3">
        <div className="flex items-center justify-between gap-2 mb-2">
          <div>
            <div className="text-xs font-semibold text-gray-800">
              Evolución de ingresos a mantenimiento
            </div>
            <div className="text-[10px] text-gray-500">
              Cantidad de ingresos correctivos por año
            </div>
          </div>

          {tendencia === "aumenta" && (
            <span className="shrink-0 text-[11px] font-semibold text-green-600">
              📈 Aumenta
            </span>
          )}
          {tendencia === "disminuye" && (
            <span className="shrink-0 text-[11px] font-semibold text-red-600">
              📉 Disminuye
            </span>
          )}
          {tendencia === "estable" && (
            <span className="shrink-0 text-[11px] font-semibold text-gray-600">
              ➡️ Estable
            </span>
          )}
        </div>

        {evolucionIngresos.length > 0 ? (
          <div className="w-full h-48">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={evolucionIngresos}
                margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="periodo" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 10 }} />
                <Tooltip
                  formatter={(value) => [value, "Ingresos"]}
                  labelFormatter={(label) => `Año: ${label}`}
                />
                <Line
                  type="monotone"
                  dataKey="ingresos"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="rounded-md bg-gray-50 border border-gray-100 px-3 py-4 text-center text-[11px] text-gray-500">
            No hay ingresos correctivos registrados para este equipo.
          </div>
        )}

        {evolucionIngresos.length === 1 && (
          <div className="mt-1 text-center text-[10px] text-gray-400">
            Se necesita más de un período para determinar una tendencia.
          </div>
        )}
      </div>

      <div className="mt-2 rounded-lg border border-gray-100 bg-white px-3 py-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-lg bg-gray-50 border border-gray-100 px-3 py-3">
            <div className="text-xs font-semibold text-gray-800">
              Fecha de alta
            </div>
            <div className="mt-1 text-base font-bold text-gray-800">
              {fechaAltaFormateada}
            </div>
            <div className="mt-2 text-[10px] text-gray-500">
              Tiempo total desde el alta
            </div>
            <div className="text-sm font-semibold text-gray-700">
              {diasTotalesDesdeAlta != null
                ? `${diasTotalesDesdeAlta} días`
                : "Sin datos"}
            </div>
          </div>

          <div className="rounded-lg bg-gray-50 border border-gray-100 px-3 py-3">
            <div className="text-xs font-semibold text-gray-800">IPA</div>
            <div className="text-[10px] text-gray-500">
              Índice de prioridad de atención
            </div>
            <div className="mt-2 text-base font-bold text-gray-800">
              {ipa?.valor != null ? `${Number(ipa.valor).toFixed(1)} / 100` : "Sin clasificar"}
            </div>
            {ipa && (
              <div className="mt-1 text-[10px] leading-relaxed text-gray-500"
                title={`Riesgo clínico: ${ipa.factores.riesgo_clinico}/10 · Servicio: ${ipa.factores.servicio}/5 · Falta de respaldo: ${ipa.factores.falta_respaldo}/10`}>
                {ipa.respaldo_aplicable === false
                  ? "Respaldo no aplicable a este registro"
                  : `${ipa.respaldos} respaldo(s) activo(s) del mismo tipo y servicio`}
              </div>
            )}
            {ipa?.estimado && (
              <div className="mt-1 text-[10px] text-amber-700">
                Puntuación provisional; pendiente de validación clínica.
              </div>
            )}
            {!ipa && (
              <div className="mt-1 text-[10px] text-amber-700">
                Falta clasificar el tipo de equipo o el servicio.
              </div>
            )}
          </div>

          <div className="rounded-lg bg-gray-50 border border-gray-100 px-3 py-3">
            <div className="text-xs font-semibold text-gray-800">TMF</div>
            <div className="text-[10px] text-gray-500">
              Tiempo medio entre fallas
            </div>
            <div className="mt-2 text-base font-bold text-gray-800">
              {tmfDias != null ? `${Number(tmfDias).toFixed(1)} días` : "Sin datos"}
            </div>
          </div>
        </div>

        {tmfDias == null && (
          <div className="mt-2 rounded-md bg-amber-50 border border-amber-100 px-2.5 py-2 text-[10px] leading-relaxed text-amber-800">
            {!tieneFechaAlta
              ? "No se puede calcular el TMF: falta la fecha de alta del equipo."
              : !tieneIngresosTmf
                ? "No se puede calcular el TMF: no hay ingresos correctivos registrados."
                : "No se puede calcular el TMF: faltan datos necesarios para el cálculo."}
          </div>
        )}
      </div>
    </div>

      {mostrarDisponibilidad && (
        <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-3 sm:p-5" onClick={() => setMostrarDisponibilidad(false)}>
          <div className="bg-white w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl shadow-2xl p-4 sm:p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">Disponibilidad del equipo</h2>
                <p className="text-sm text-gray-600">{equipo.equipo?.descripcion || equipo.descripcion || "Equipo"} · Serie {equipo.equipo?.numero_serie || equipo.numero_serie || "—"}</p>
              </div>
              <button type="button" onClick={() => setMostrarDisponibilidad(false)} className="text-gray-500 hover:text-red-600 text-2xl font-bold leading-none" aria-label="Cerrar">×</button>
            </div>
            <div className="rounded-lg bg-blue-50 border border-blue-100 px-3 py-2 text-xs text-blue-900 mb-4">
              Los períodos se calculan a partir del historial de cambios de estado. El año y el mes actuales muestran el acumulado hasta hoy; no se cuentan días futuros. Se consideran fuera de servicio todos los estados distintos de Activo y Activo Restringido.
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {disponibilidadPeriodos.map((periodo) => {
                const d = periodo.datos;
                const chartData = [
                  { periodo: "Tiempo activo", activo: d.activo, activo_restringido: d.activo_restringido, fuera_de_servicio: 0 },
                  { periodo: "Fuera de servicio", activo: 0, activo_restringido: 0, fuera_de_servicio: d.fuera_de_servicio }
                ];
                const formato = (v) => \`\${Number(v || 0).toFixed(1)} días\`;
                return (
                  <section key={periodo.clave} className="border border-gray-200 rounded-xl p-3 min-w-0">
                    <h3 className="font-bold text-gray-900">{periodo.titulo}</h3>
                    <p className="text-[11px] text-gray-500 mb-2">{periodo.rango}</p>
                    <div className="grid grid-cols-3 gap-1 mb-2">
                      <div className="rounded-md bg-green-50 p-2 text-center"><div className="text-sm font-bold text-green-800">{formato(d.activo)}</div><div className="text-[10px] text-green-700">Activo</div></div>
                      <div className="rounded-md bg-yellow-50 p-2 text-center"><div className="text-sm font-bold text-yellow-800">{formato(d.activo_restringido)}</div><div className="text-[10px] text-yellow-700">Activo restringido</div></div>
                      <div className="rounded-md bg-red-50 p-2 text-center"><div className="text-sm font-bold text-red-800">{formato(d.fuera_de_servicio)}</div><div className="text-[10px] text-red-700">Fuera de servicio</div></div>
                    </div>
                    <div className="h-44 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} layout="vertical" margin={{ top: 5, right: 8, left: 2, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis type="number" tick={{ fontSize: 10 }} />
                          <YAxis type="category" dataKey="periodo" width={105} tick={{ fontSize: 10 }} />
                          <Tooltip formatter={(value) => [formato(value), "Duración"]} />
                          <Legend wrapperStyle={{ fontSize: 10 }} />
                          <Bar dataKey="activo" name="Activo" stackId="operativo" fill="#16a34a" />
                          <Bar dataKey="activo_restringido" name="Activo restringido" stackId="operativo" fill="#eab308" />
                          <Bar dataKey="fuera_de_servicio" name="Fuera de servicio" fill="#dc2626" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </section>
                );
              })}
            </div>
            <div className="flex justify-end mt-4">
              <button type="button" onClick={() => setMostrarDisponibilidad(false)} className="px-5 py-2 rounded-xl bg-gray-700 text-white hover:bg-gray-800">Cerrar</button>
            </div>
          </div>
        </div>
      )}
  );
}
