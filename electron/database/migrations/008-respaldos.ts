export const respaldos = `
-- Carpeta de respaldos, fuera del disco principal (CFG-03). Una sola fila (id = 1).
CREATE TABLE configuracion_respaldos (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  carpeta TEXT NOT NULL DEFAULT ''
);
INSERT INTO configuracion_respaldos (id) VALUES (1);

-- Bitácora de respaldos y restauraciones (CFG-03, CFG-04, CFG-05). Fechas en ISO UTC.
CREATE TABLE respaldos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  creado_en TEXT NOT NULL,
  origen TEXT NOT NULL CHECK (origen IN ('automatico', 'manual', 'previo_restauracion', 'restauracion')),
  resultado TEXT NOT NULL CHECK (resultado IN ('ok', 'fallido')),
  archivo TEXT NOT NULL DEFAULT '',
  mensaje TEXT NOT NULL DEFAULT ''
);
CREATE INDEX respaldos_creado_en ON respaldos (creado_en);
`;
