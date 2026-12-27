export const cajaTurnos = `
CREATE TABLE turnos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios (id),
  fondo_centavos INTEGER NOT NULL CHECK (fondo_centavos >= 0),
  abierto_en TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
  -- Vale 1 mientras el turno está abierto y es NULL al cerrarlo. UNIQUE impide dos turnos abiertos (CAJ-01).
  abierto_unico INTEGER UNIQUE CHECK (abierto_unico = 1),
  cerrado_en TEXT,
  cerrado_por_id INTEGER REFERENCES usuarios (id),
  ventas_centavos INTEGER,
  entradas_centavos INTEGER,
  retiros_centavos INTEGER,
  esperado_centavos INTEGER,
  contado_centavos INTEGER,
  diferencia_centavos INTEGER,
  autorizado_por_id INTEGER REFERENCES usuarios (id),
  CHECK ((abierto_unico IS NULL) = (cerrado_en IS NOT NULL))
);

CREATE TABLE movimientos_caja (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  turno_id INTEGER NOT NULL REFERENCES turnos (id),
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'retiro')),
  importe_centavos INTEGER NOT NULL CHECK (importe_centavos > 0),
  motivo TEXT NOT NULL CHECK (length(trim(motivo)) > 0),
  usuario_id INTEGER NOT NULL REFERENCES usuarios (id),
  autorizado_por_id INTEGER REFERENCES usuarios (id),
  creado_en TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE INDEX movimientos_caja_turno ON movimientos_caja (turno_id, id);

/** Bitácora de autorizaciones con PIN de administrador (USU-03): quién autorizó, qué y cuándo. */
CREATE TABLE autorizaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  accion TEXT NOT NULL CHECK (accion IN ('retiro', 'corte_diferencia')),
  administrador_id INTEGER NOT NULL REFERENCES usuarios (id),
  solicitante_id INTEGER NOT NULL REFERENCES usuarios (id),
  turno_id INTEGER NOT NULL REFERENCES turnos (id),
  movimiento_caja_id INTEGER REFERENCES movimientos_caja (id),
  creado_en TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
);

ALTER TABLE ventas ADD COLUMN turno_id INTEGER REFERENCES turnos (id);
CREATE INDEX ventas_turno ON ventas (turno_id);
`;
