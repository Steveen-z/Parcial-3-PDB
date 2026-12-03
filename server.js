require("dotenv").config();
const express = require("express");
const path = require("path");
const { MongoClient } = require("mongodb");

const app = express();
const PORT = process.env.PORT || 3000;
const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "SistemaEnviosDB";

if (!MONGODB_URI) {
  console.error("Error: Falta definir MONGODB_URI en las variables de entorno.");
  process.exit(1);
}

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

let db;
let clientesCol;
let repartidoresCol;
let rutasCol;
let enviosCol;
let pagosCol;

async function connectDB() {
  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  db = client.db(DB_NAME);
  clientesCol = db.collection("clientes");
  repartidoresCol = db.collection("repartidores");
  rutasCol = db.collection("rutas");
  enviosCol = db.collection("envios");
  pagosCol = db.collection("pagos");
  console.log(`Conectado a MongoDB Atlas -> Base de datos: ${DB_NAME}`);
}


// CRUD 1: COLECCIÓN envios

app.get("/api/envios", async (_req, res) => {
  try {
    const items = await enviosCol.find().sort({ _id: 1 }).toArray();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/envios/:id", async (req, res) => {
  try {
    const item = await enviosCol.findOne({ _id: req.params.id });
    if (!item) return res.status(404).json({ error: "Envío no encontrado" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/envios", async (req, res) => {
  try {
    const {
      _id,
      codigoRastreo,
      clienteId,
      repartidorId,
      rutaId,
      estado,
      costo,
      peso,
      departamentoDestino,
      municipioDestino,
    } = req.body;

    if (!_id || !codigoRastreo || !clienteId || costo === undefined || !departamentoDestino) {
      return res.status(400).json({
        error: "Campos obligatorios: _id, codigoRastreo, clienteId, costo, departamentoDestino",
      });
    }

    const estadoLimpio = String(estado || "pendiente").toLowerCase().trim();
    const doc = {
      _id: String(_id).trim(),
      codigoRastreo: String(codigoRastreo).trim(),
      clienteId: String(clienteId).trim(),
      repartidorId: repartidorId ? String(repartidorId).trim() : null,
      rutaId: rutaId ? String(rutaId).trim() : null,
      estado: estadoLimpio,
      costo: Number(costo),
      peso: Number(peso || 1),
      departamentoDestino: String(departamentoDestino).trim(),
      municipioDestino: municipioDestino ? String(municipioDestino).trim() : "",
      fechaEnvio: new Date(),
      ...(estadoLimpio === "entregado" ? { fechaEntrega: new Date() } : {}),
    };

    await enviosCol.insertOne(doc);
    res.status(201).json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/envios/:id", async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates._id;
    if (updates.costo !== undefined) updates.costo = Number(updates.costo);
    if (updates.peso !== undefined) updates.peso = Number(updates.peso);
    if (updates.estado !== undefined) {
      updates.estado = String(updates.estado).toLowerCase().trim();
      if (updates.estado === "entregado" && !updates.fechaEntrega) {
        updates.fechaEntrega = new Date();
      }
    }

    const result = await enviosCol.findOneAndUpdate(
      { _id: req.params.id },
      { $set: updates },
      { returnDocument: "after" }
    );
    if (!result) return res.status(404).json({ error: "Envío no encontrado" });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/envios/:id", async (req, res) => {
  try {
    const result = await enviosCol.deleteOne({ _id: req.params.id });
    if (result.deletedCount === 0) return res.status(404).json({ error: "Envío no encontrado" });
    res.json({ eliminado: true, _id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// CRUD 2: COLECCION repartidores

app.get("/api/repartidores", async (_req, res) => {
  try {
    const items = await repartidoresCol.find().sort({ _id: 1 }).toArray();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/repartidores/:id", async (req, res) => {
  try {
    const item = await repartidoresCol.findOne({ _id: req.params.id });
    if (!item) return res.status(404).json({ error: "Repartidor no encontrado" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/repartidores", async (req, res) => {
  try {
    const { _id, nombre, activo } = req.body;
    if (!_id || !nombre) {
      return res.status(400).json({ error: "Campos obligatorios: _id, nombre" });
    }

    const doc = {
      _id: String(_id).trim(),
      nombre: String(nombre).trim(),
      activo: activo === undefined ? true : Boolean(activo),
    };

    await repartidoresCol.insertOne(doc);
    res.status(201).json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/repartidores/:id", async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates._id;
    if (updates.activo !== undefined) updates.activo = Boolean(updates.activo);

    const result = await repartidoresCol.findOneAndUpdate(
      { _id: req.params.id },
      { $set: updates },
      { returnDocument: "after" }
    );
    if (!result) return res.status(404).json({ error: "Repartidor no encontrado" });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/repartidores/:id", async (req, res) => {
  try {
    const result = await repartidoresCol.deleteOne({ _id: req.params.id });
    if (result.deletedCount === 0) return res.status(404).json({ error: "Repartidor no encontrado" });
    res.json({ eliminado: true, _id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// CRUD 3: COLECCIÓN pagos

app.get("/api/pagos", async (_req, res) => {
  try {
    const items = await pagosCol.find().sort({ _id: 1 }).toArray();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/pagos/:id", async (req, res) => {
  try {
    const item = await pagosCol.findOne({ _id: req.params.id });
    if (!item) return res.status(404).json({ error: "Pago no encontrado" });
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/pagos", async (req, res) => {
  try {
    const { _id, envioId, clienteId, monto, metodo, estado } = req.body;
    if (!_id || envioId === undefined || monto === undefined || !metodo) {
      return res.status(400).json({ error: "Campos obligatorios: _id, envioId, monto, metodo" });
    }

    const doc = {
      _id: String(_id).trim(),
      envioId: String(envioId).trim(),
      clienteId: clienteId ? String(clienteId).trim() : null,
      monto: Number(monto),
      metodo: String(metodo).trim(),
      estado: String(estado || "pendiente").toLowerCase().trim(),
    };

    await pagosCol.insertOne(doc);
    res.status(201).json(doc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.put("/api/pagos/:id", async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates._id;
    if (updates.monto !== undefined) updates.monto = Number(updates.monto);
    if (updates.estado !== undefined) updates.estado = String(updates.estado).toLowerCase().trim();

    const result = await pagosCol.findOneAndUpdate(
      { _id: req.params.id },
      { $set: updates },
      { returnDocument: "after" }
    );
    if (!result) return res.status(404).json({ error: "Pago no encontrado" });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete("/api/pagos/:id", async (req, res) => {
  try {
    const result = await pagosCol.deleteOne({ _id: req.params.id });
    if (result.deletedCount === 0) return res.status(404).json({ error: "Pago no encontrado" });
    res.json({ eliminado: true, _id: req.params.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// 5 ESTRUCTURAS DE BSQUEDA CON FILTROS


// 1. Envíos pendientes o en ruta, por departamentoDestino y costo
app.get("/api/busquedas/envios", async (req, res) => {
  try {
    const { estado, departamento, costoMin, costoMax } = req.query;
    const filter = {};

    if (estado && estado.trim() !== "") {
      filter.estado = estado.toLowerCase().trim();
    } else {
      filter.estado = { $in: ["pendiente", "en ruta"] };
    }

    if (departamento && departamento.trim() !== "") {
      filter.departamentoDestino = { $regex: new RegExp(departamento.trim(), "i") };
    }

    if ((costoMin !== undefined && costoMin !== "") || (costoMax !== undefined && costoMax !== "")) {
      filter.costo = {};
      if (costoMin !== undefined && costoMin !== "") filter.costo.$gte = Number(costoMin);
      if (costoMax !== undefined && costoMax !== "") filter.costo.$lte = Number(costoMax);
    }

    const resultados = await enviosCol.find(filter).sort({ costo: -1 }).toArray();
    res.json(resultados);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Repartidores disponibles (activo) por zonas asignadas (rutas)
app.get("/api/busquedas/repartidores-disponibles", async (req, res) => {
  try {
    const { activo, zona } = req.query;
    const activoBool = activo === undefined || activo === "" ? true : activo === "true" || activo === "1";

    const pipeline = [
      { $match: { activo: activoBool } },
      {
        $lookup: {
          from: "rutas",
          localField: "_id",
          foreignField: "repartidorId",
          as: "rutasAsignadas",
        },
      },
      {
        $addFields: {
          zonasCubiertas: {
            $setUnion: [
              {
                $reduce: {
                  input: "$rutasAsignadas.departamentosCubiertos",
                  initialValue: [],
                  in: { $concatArrays: ["$$value", { $ifNull: ["$$this", []] }] },
                },
              },
              {
                $reduce: {
                  input: "$rutasAsignadas.municipios",
                  initialValue: [],
                  in: { $concatArrays: ["$$value", { $ifNull: ["$$this", []] }] },
                },
              },
            ],
          },
        },
      },
    ];

    if (zona && zona.trim() !== "") {
      const regexZona = new RegExp(zona.trim(), "i");
      pipeline.push({
        $match: {
          $or: [
            { "rutasAsignadas.departamentosCubiertos": regexZona },
            { "rutasAsignadas.municipios": regexZona },
            { "rutasAsignadas.nombre": regexZona },
          ],
        },
      });
    }

    const resultados = await repartidoresCol.aggregate(pipeline).toArray();
    res.json(resultados);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 3. Pagos que requieren revisión estado pendiente/fallido u otro, monto y metodo
app.get("/api/busquedas/pagos-revision", async (req, res) => {
  try {
    const { estado, montoMin, montoMax, metodo } = req.query;
    const filter = {};

    if (estado && estado.trim() !== "") {
      filter.estado = estado.toLowerCase().trim();
    } else {
      filter.estado = { $in: ["pendiente", "fallido"] };
    }

    if (metodo && metodo.trim() !== "") {
      filter.metodo = { $regex: new RegExp(`^${metodo.trim()}$`, "i") };
    }

    if ((montoMin !== undefined && montoMin !== "") || (montoMax !== undefined && montoMax !== "")) {
      filter.monto = {};
      if (montoMin !== undefined && montoMin !== "") filter.monto.$gte = Number(montoMin);
      if (montoMax !== undefined && montoMax !== "") filter.monto.$lte = Number(montoMax);
    }

    const resultados = await pagosCol.find(filter).sort({ monto: -1 }).toArray();
    res.json(resultados);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 4 Clientes con mayor cantidad de envíos y costos acumulados
app.get("/api/busquedas/clientes-top", async (req, res) => {
  try {
    const minEnvios =
      req.query.minEnvios !== undefined && req.query.minEnvios !== "" ? Number(req.query.minEnvios) : 1;

    const pipeline = [
      {
        $group: {
          _id: "$clienteId",
          totalEnvios: { $sum: 1 },
          costoAcumulado: { $sum: "$costo" },
        },
      },
      { $match: { totalEnvios: { $gte: minEnvios } } },
      {
        $lookup: {
          from: "clientes",
          localField: "_id",
          foreignField: "_id",
          as: "clienteInfo",
        },
      },
      {
        $project: {
          clienteId: "$_id",
          nombre: { $arrayElemAt: ["$clienteInfo.nombre", 0] },
          telefono: { $arrayElemAt: ["$clienteInfo.telefono", 0] },
          totalEnvios: 1,
          costoAcumulado: { $round: ["$costoAcumulado", 2] },
        },
      },
      { $sort: { totalEnvios: -1, costoAcumulado: -1 } },
    ];

    const resultados = await enviosCol.aggregate(pipeline).toArray();
    res.json(resultados);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5 Repartidores con alto volumen de entregas 
app.get("/api/busquedas/repartidores-volumen", async (req, res) => {
  try {
    const minEntregas =
      req.query.minEntregas !== undefined && req.query.minEntregas !== "" ? Number(req.query.minEntregas) : 1;

    const pipeline = [
      { $match: { estado: "entregado" } },
      {
        $group: {
          _id: "$repartidorId",
          enviosEntregados: { $sum: 1 },
          montoEntregado: { $sum: "$costo" },
        },
      },
      { $match: { enviosEntregados: { $gte: minEntregas } } },
      {
        $lookup: {
          from: "repartidores",
          localField: "_id",
          foreignField: "_id",
          as: "repartidorInfo",
        },
      },
      {
        $project: {
          repartidorId: "$_id",
          nombre: { $arrayElemAt: ["$repartidorInfo.nombre", 0] },
          activo: { $arrayElemAt: ["$repartidorInfo.activo", 0] },
          enviosEntregados: 1,
          montoEntregado: { $round: ["$montoEntregado", 2] },
        },
      },
      { $sort: { enviosEntregados: -1 } },
    ];

    const resultados = await enviosCol.aggregate(pipeline).toArray();
    res.json(resultados);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

connectDB()
  .then(() => {
    app.listen(PORT, "0.0.0.0", () => {
      console.log(`Servidor corriendo en el puerto ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Error al conectar a MongoDB Atlas:", err);
    process.exit(1);
  });
