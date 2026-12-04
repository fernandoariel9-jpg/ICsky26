import { fechaISO } from "./utils/fechas";
import { useState, useEffect, useRef } from "react";
import { API_URL } from "./config";

export default function NuevoEquipo({ setVista }) {

  //====================================================
  // DATOS DEL EQUIPO
  //====================================================

  const [descripcion, setDescripcion] = useState("");
  const [marcaModelo, setMarcaModelo] = useState("");
  const [numeroSerie, setNumeroSerie] = useState("");

  const [estado, setEstado] = useState("Activo");
  const [periodo, setPeriodo] = useState("");
  const [periodoApUso, setPeriodoApUso] = useState("");
  const [fechaAlta, setFechaAlta] = useState("");

  const [imagen, setImagen] = useState(null);

  const [modoEdicion, setModoEdicion] = useState(false);
  const [equipoEditar, setEquipoEditar] = useState(null);

  //====================================================
  // UBICACIÓN
  //====================================================

  const [areas, setAreas] = useState([]);
  const [servicios, setServicios] = useState([]);

  const [area, setArea] = useState("");
  const [servicio, setServicio] = useState("");
  const [subServicio, setSubServicio] = useState("");
  const [encargado, setEncargado] = useState("");

  //====================================================
  // OTROS
  //====================================================

  const [guardando, setGuardando] = useState(false);

  const inputImagenRef = useRef(null);
  const inputCamaraRef = useRef(null);
  const inputGaleriaRef = useRef(null);
  
  //====================================================
  // CARGAR DATOS
  //====================================================

useEffect(() => {
  cargarDatos();

  const guardado = localStorage.getItem("equipoEditar");

  if (guardado) {
    try {
      const equipo = JSON.parse(guardado);

      console.log("Equipo a editar:", equipo);

      setEquipoEditar(equipo);
      setModoEdicion(true);

      setNumeroSerie(equipo.numero_serie || "");
      setDescripcion(equipo.descripcion || "");
      setMarcaModelo(equipo.marca_modelo || "");
      setEstado(equipo.estado || "Activo");
      setPeriodo(
        equipo.periodo === null || equipo.periodo === undefined
          ? ""
          : String(equipo.periodo)
      );
      setPeriodoApUso(
        equipo.periodo_ap_uso === null || equipo.periodo_ap_uso === undefined
          ? ""
          : String(equipo.periodo_ap_uso)
      );
      setFechaAlta(
        equipo.fecha_alta
          ? fechaISO(equipo.fecha_alta)
          : ""
      );
      setImagen(equipo.imagen || null);

    } catch (error) {
      console.error("Error leyendo equipo a editar:", error);
    }
  }
}, []);

useEffect(() => {
  if (!modoEdicion || !equipoEditar || servicios.length === 0 || areas.length === 0) {
    return;
  }

  const equipo = equipoEditar;

  const normalizar = (valor) =>
    String(valor || "")
      .trim()
      .toLowerCase();

  // Buscar el área real existente en la tabla de áreas
  const areaEncontrada = areas.find(
    a => normalizar(a.area) === normalizar(equipo.area)
  );

  const areaReal = areaEncontrada?.area || "";

  console.log("Área del equipo:", equipo.area);
  console.log("Área encontrada:", areaReal);

  setArea(areaReal);

  // Buscar el servicio real
  const servicioEncontrado = servicios.find(
    s =>
      normalizar(s.area) === normalizar(areaReal) &&
      normalizar(s.servicio) === normalizar(equipo.servicio)
  );

  const servicioReal = servicioEncontrado?.servicio || "";

  console.log("Servicio encontrado:", servicioReal);

  setServicio(servicioReal);

  // Buscar el subservicio real
  const subservicioEncontrado = servicios.find(
    s =>
      normalizar(s.area) === normalizar(areaReal) &&
      normalizar(s.servicio) === normalizar(servicioReal) &&
      normalizar(s.subservicio) === normalizar(equipo.sub_servicio)
  );

  const subservicioReal =
    subservicioEncontrado?.subservicio || "";

  console.log(
    "Subservicio encontrado:",
    subservicioReal
  );

  setSubServicio(subservicioReal);

  // Encargado
  setEncargado(
    equipo.encargado ||
    subservicioEncontrado?.encargado ||
    ""
  );

}, [
  modoEdicion,
  equipoEditar,
  servicios,
  areas
]);

  const cargarDatos = async () => {
    try {
      const [resAreas, resServicios] = await Promise.all([
        fetch(API_URL.Areas),
        fetch(API_URL.Servicios)
      ]);
      const datosAreas = await resAreas.json();
      const datosServicios = await resServicios.json();
      setAreas(datosAreas);
      setServicios(datosServicios);
    } catch (err) {
      console.error(err);
      alert("Error cargando áreas y servicios");
    }
  };

  //====================================================
  // GUARDAR EQUIPO
  //====================================================

  const guardarEquipo = async () => {

  if (!descripcion.trim()) {
    alert("Debe ingresar una descripción.");
    return;
  }

  if (!numeroSerie.trim()) {
    alert("Debe ingresar el número de serie.");
    return;
  }

  const periodoNumerico = periodo === "" ? null : Number(periodo);
  const periodoApUsoNumerico = periodoApUso === "" ? null : Number(periodoApUso);

  if (
    periodoNumerico !== null &&
    (!Number.isInteger(periodoNumerico) || periodoNumerico <= 0)
  ) {
    alert("El período debe ser una cantidad de días entera mayor que cero.");
    return;
  }

  if (
    periodoApUsoNumerico !== null &&
    (!Number.isInteger(periodoApUsoNumerico) || periodoApUsoNumerico <= 0)
  ) {
    alert("El período de aptitud de uso debe ser una cantidad de días entera mayor que cero.");
    return;
  }

  try {

    const datos = {
      numero_serie: numeroSerie,
      descripcion,
      marca_modelo: marcaModelo,
      servicio,
      sub_servicio: subServicio,
      encargado,
      area,
      periodo: periodoNumerico,
      periodo_ap_uso: periodoApUsoNumerico,
      ultimo_mant: equipoEditar?.ultimo_mant || null,
      fecha_alta: fechaAlta || null,
      fecha_baja: equipoEditar?.fecha_baja || null,
      estado,
      imagen
    };

    let res;

    // ==========================================
    // EDITAR EQUIPO
    // ==========================================

    if (modoEdicion && equipoEditar) {

      res = await fetch(
        `${API_URL.Equipos}/${equipoEditar.id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(datos)
        }
      );

    } else {

      // ==========================================
      // CREAR EQUIPO NUEVO
      // ==========================================

      res = await fetch(
        API_URL.Equipos,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(datos)
        }
      );

    }

    const data = await res.json();

    if (!res.ok) {
      throw new Error(
        data.error || "Error guardando equipo"
      );
    }

    // Eliminar información temporal de edición
if (modoEdicion && equipoEditar) {

  // Guardamos la serie para que Equipos
  // vuelva a cargar automáticamente el equipo
  localStorage.setItem(
    "equipoActualizado",
    equipoEditar.numero_serie
  );

  localStorage.removeItem("equipoEditar");

  alert("Equipo actualizado correctamente ✅");

} else {

  alert("Equipo creado correctamente ✅");

}

setVista("equipos");

  } catch (err) {

    console.error("Error guardando equipo:", err);

    alert(err.message);

  }

};

  //====================================================
  // TOMAR FOTO
  //====================================================

  const subirImagen = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const MAX = 800;
      let { width, height } = img;
      if (width > height) {
        if (width > MAX) {
          height *= MAX / width;
          width = MAX;
        }
      } else {
        if (height > MAX) {
          width *= MAX / height;
          height = MAX;
        }
      }

      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      setImagen(
        canvas.toDataURL(
          "image/jpeg",
          0.70
        )
      );
    };
  };

  return (
  <div className="max-w-xl mx-auto bg-white shadow rounded-xl p-6">

    <h1 className="text-2xl font-bold mb-6 text-center">
  {modoEdicion ? "Editar Equipo" : "Nuevo Equipo"}
</h1>

    <div className="space-y-4">

      {/* Descripción */}

      <div>
        <label className="block font-semibold mb-1">
          Descripción *
        </label>

        <input
          type="text"
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          className="w-full border rounded p-2"
        />
      </div>

      {/* Marca */}

      <div>
        <label className="block font-semibold mb-1">
          Marca / Modelo
        </label>

        <input
          type="text"
          value={marcaModelo}
          onChange={(e) => setMarcaModelo(e.target.value)}
          className="w-full border rounded p-2"
        />
      </div>

      {/* Serie */}

      <div>
        <label className="block font-semibold mb-1">
          Número de serie *
        </label>

        <input
          type="text"
          value={numeroSerie}
          onChange={(e) =>
            setNumeroSerie(
              e.target.value.toUpperCase()
            )
          }
          className="w-full border rounded p-2"
        />
      </div>

      {/* Área */}

      <div>

        <label className="block font-semibold mb-1">
          Área
        </label>

        <select
          value={area}
          onChange={(e) => {
            setArea(e.target.value);
            setServicio("");
            setSubServicio("");
            setEncargado("");
          }}
          className="w-full border rounded p-2"
        >

          <option value="">
            Seleccione un área
          </option>

         {areas.map((a, index) => (
  <option
    key={a.id || a.area || index}
    value={a.area}
  >
    {a.area}
  </option>
))}
        </select>
      </div>

      {/* Servicio */}

      <div>

        <label className="block font-semibold mb-1">
          Servicio
        </label>

        <select
          value={servicio}
          onChange={(e) => {
            setServicio(e.target.value);
            setSubServicio("");
            setEncargado("");
          }}
          className="w-full border rounded p-2"
        >

          <option value="">
            Seleccione un servicio
          </option>

          {[
  ...new Map(
    servicios
      .filter(
        s =>
          String(s.area || "").trim().toLowerCase() ===
          String(area || "").trim().toLowerCase()
      )
      .map(s => [s.servicio, s])
  ).values()
].map((s) => (

            <option
              key={s.servicio}
              value={s.servicio}
            >
              {s.servicio}
            </option>

          ))}
        </select>
      </div>

      {/* Subservicio */}

      <div>

        <label className="block font-semibold mb-1">
          Subservicio
        </label>

        <select
          value={subServicio}
          onChange={(e) => {

            const valor = e.target.value;

            setSubServicio(valor);

            const fila = servicios.find(
              s =>
                s.area === area &&
                s.servicio === servicio &&
                s.subservicio === valor
            );
            setEncargado(
              fila?.encargado || ""
            );
          }}
          className="w-full border rounded p-2"
        >

          <option value="">
            Seleccione un subservicio
          </option>
          
          {servicios
  .filter(
    s =>
      String(s.area || "").trim().toLowerCase() ===
        String(area || "").trim().toLowerCase() &&
      String(s.servicio || "").trim().toLowerCase() ===
        String(servicio || "").trim().toLowerCase()
  )
  .map((s) => (
              <option
                key={s.subservicio}
                value={s.subservicio}
              >
                {s.subservicio}
              </option>
            ))}
        </select>
      </div>

      {/* Encargado */}

      <div>
        <label className="block font-semibold mb-1">
          Encargado
        </label>

        <input
          value={encargado}
          readOnly
          className="w-full border rounded p-2 bg-gray-100"
        />
      </div>

      {/* Período de mantenimiento preventivo */}

      <div>
        <label className="block font-semibold mb-1">
          Período entre mantenimientos preventivos (días)
        </label>

        <input
          type="number"
          min="1"
          step="1"
          value={periodo}
          onChange={(e) => setPeriodo(e.target.value)}
          placeholder="Ej.: 180"
          className="w-full border rounded p-2"
        />

        <p className="text-xs text-gray-500 mt-1">
          Cantidad de días entre mantenimientos preventivos. Puede modificarse o dejarse vacío si no corresponde.
        </p>
      </div>

      {/* Período de aptitud de uso: se configura al editar cardiodesfibriladores */}
      {modoEdicion && String(descripcion || "").normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase().includes("cardiodesfibrilador") && (
        <div>
          <label className="block font-semibold mb-1">
            Período de aptitud de uso (días)
          </label>
          <input
            type="number"
            min="1"
            step="1"
            value={periodoApUso}
            onChange={(e) => setPeriodoApUso(e.target.value)}
            placeholder="Ej.: 365"
            className="w-full border rounded p-2"
          />
          <p className="text-xs text-gray-500 mt-1">
            Intervalo en días para repetir la evaluación de aptitud de uso. Puede dejarse vacío si todavía no está definido.
          </p>
        </div>
      )}

      {/* Fecha de alta */}

      <div>
        <label className="block font-semibold mb-1">
          Fecha de alta
        </label>

        <input
          type="date"
          value={fechaAlta}
          onChange={(e) => setFechaAlta(e.target.value)}
          className="w-full border rounded p-2"
        />

        <p className="text-xs text-gray-500 mt-1">
          Fecha de incorporación del equipo.
        </p>
      </div>

      {/* Estado */}

      <div>
        <label className="block font-semibold mb-1">
          Estado
        </label>

        <select
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
          className="w-full border rounded p-2"
        >
          <option>Activo</option>
          <option>Ingresado</option>
          <option>Fuera de servicio</option>
          <option>Reparación en fábrica</option>
          <option>Obsoleto</option>
          <option>De baja</option>
        </select>
      </div>

      {/* Imagen */}

       <div className="flex gap-2">
       <button
  onClick={() => inputCamaraRef.current.click()}
  className="w-full bg-blue-600 text-white rounded p-2 mt-2"
>
📷 Tomar fotografía
</button>

<button
  onClick={() => inputGaleriaRef.current.click()}
  className="w-full bg-gray-600 text-white rounded p-2 mt-2"
>
🖼 Elegir desde galería
</button>
       </div>

     {/* Cámara */}
<input
  ref={inputCamaraRef}
  type="file"
  accept="image/*"
  capture="environment"
  hidden
  onChange={subirImagen}
/>

{/* Galería */}
<input
  ref={inputGaleriaRef}
  type="file"
  accept="image/*"
  hidden
  onChange={subirImagen}
/>

      {imagen && (
        <img
          src={imagen}
          alt="Equipo"
          className="rounded-lg border shadow w-full"
        />
      )}
    </div>

    {/* Botones */}

    <div className="flex gap-3 mt-6">

      <button
  onClick={guardarEquipo}
  className="flex-1 bg-green-600 text-white rounded p-3"
>
  {modoEdicion ? "💾 Guardar cambios" : "💾 Guardar equipo"}
</button>

      <button
        onClick={() => setVista("equipos")}
        className="flex-1 bg-gray-500 text-white rounded p-3"
      >
        Cancelar
      </button>
      
    </div>
  </div>
);
}
