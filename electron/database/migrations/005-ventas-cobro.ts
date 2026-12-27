export const ventasCobro = `
-- Folio consecutivo sin huecos (VEN, regla de folios). Las ventas anteriores usan su id como folio.
ALTER TABLE ventas ADD COLUMN folio INTEGER;
UPDATE ventas SET folio = id WHERE folio IS NULL;
CREATE UNIQUE INDEX ventas_folio_unico ON ventas (folio);

ALTER TABLE ventas ADD COLUMN usuario_id INTEGER REFERENCES usuarios (id);
ALTER TABLE ventas ADD COLUMN estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'cancelada'));
ALTER TABLE ventas ADD COLUMN cancelada_en TEXT;
ALTER TABLE ventas ADD COLUMN cancelada_por_id INTEGER REFERENCES usuarios (id);
ALTER TABLE ventas ADD COLUMN motivo_cancelacion TEXT;
ALTER TABLE ventas ADD COLUMN autorizado_cancelacion_id INTEGER REFERENCES usuarios (id);

-- Cada línea conserva precio, costo e importe del momento de la venta.
ALTER TABLE venta_lineas ADD COLUMN producto_id INTEGER REFERENCES productos (id);
ALTER TABLE venta_lineas ADD COLUMN unidad TEXT CHECK (unidad IN ('g', 'ml'));
ALTER TABLE venta_lineas ADD COLUMN importe_centavos INTEGER NOT NULL DEFAULT 0 CHECK (importe_centavos >= 0);
ALTER TABLE venta_lineas ADD COLUMN costo_micros INTEGER NOT NULL DEFAULT 0 CHECK (costo_micros >= 0);
CREATE INDEX venta_lineas_venta ON venta_lineas (venta_id);

-- Devoluciones en efectivo del turno (cancelaciones de ventas del turno abierto).
ALTER TABLE turnos ADD COLUMN devoluciones_centavos INTEGER;

-- SQLite no cambia un CHECK: la tabla de autorizaciones se reconstruye para aceptar 'cancelacion'.
CREATE TABLE autorizaciones_nueva (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  accion TEXT NOT NULL CHECK (accion IN ('retiro', 'corte_diferencia', 'cancelacion')),
  administrador_id INTEGER NOT NULL REFERENCES usuarios (id),
  solicitante_id INTEGER NOT NULL REFERENCES usuarios (id),
  turno_id INTEGER NOT NULL REFERENCES turnos (id),
  movimiento_caja_id INTEGER REFERENCES movimientos_caja (id),
  creado_en TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);
INSERT INTO autorizaciones_nueva (id, accion, administrador_id, solicitante_id, turno_id, movimiento_caja_id, creado_en)
  SELECT id, accion, administrador_id, solicitante_id, turno_id, movimiento_caja_id, creado_en FROM autorizaciones;
DROP TABLE autorizaciones;
ALTER TABLE autorizaciones_nueva RENAME TO autorizaciones;
`;
