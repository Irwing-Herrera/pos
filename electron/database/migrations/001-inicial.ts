export const inicial = `
CREATE TABLE usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('administrador', 'cajero')),
  pin_hash TEXT NOT NULL,
  activo INTEGER NOT NULL DEFAULT 1 CHECK (activo IN (0, 1))
);

CREATE TABLE ventas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  total_centavos INTEGER NOT NULL CHECK (total_centavos >= 0),
  recibido_centavos INTEGER NOT NULL CHECK (recibido_centavos >= 0),
  cambio_centavos INTEGER NOT NULL CHECK (cambio_centavos >= 0),
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE venta_lineas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  venta_id INTEGER NOT NULL REFERENCES ventas (id) ON DELETE CASCADE,
  nombre TEXT NOT NULL,
  precio_centavos INTEGER NOT NULL CHECK (precio_centavos >= 0),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0)
);
`;
