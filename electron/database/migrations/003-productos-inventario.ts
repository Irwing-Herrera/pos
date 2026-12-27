export const productosInventario = `
CREATE TABLE departamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(trim(nombre)) > 0)
);

CREATE TABLE productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT NOT NULL UNIQUE,
  codigo_interno INTEGER NOT NULL DEFAULT 0 CHECK (codigo_interno IN (0, 1)),
  nombre TEXT NOT NULL CHECK (length(trim(nombre)) > 0),
  departamento_id INTEGER REFERENCES departamentos (id),
  costo_micros INTEGER NOT NULL CHECK (costo_micros >= 0),
  precio_centavos INTEGER NOT NULL CHECK (precio_centavos >= 0),
  unidad TEXT NOT NULL CHECK (unidad IN ('g', 'ml')),
  existencia INTEGER NOT NULL DEFAULT 0 CHECK (existencia >= 0),
  caduca_en TEXT,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1)),
  creado_en TEXT NOT NULL DEFAULT (datetime('now')),
  actualizado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX productos_nombre ON productos (nombre);

CREATE TABLE movimientos_inventario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos (id),
  tipo TEXT NOT NULL CHECK (tipo IN ('alta', 'entrada', 'ajuste', 'venta', 'cancelacion')),
  cantidad INTEGER NOT NULL CHECK (cantidad <> 0),
  existencia_resultante INTEGER NOT NULL CHECK (existencia_resultante >= 0),
  motivo TEXT NOT NULL CHECK (length(trim(motivo)) > 0),
  caduca_en TEXT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios (id),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX movimientos_producto ON movimientos_inventario (producto_id, id);
`;
