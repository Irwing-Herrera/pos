export const impresora = `
-- Configuración de impresora térmica y cajón (CFG-02). Una sola fila (id = 1).
CREATE TABLE configuracion_impresora (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  tipo TEXT NOT NULL DEFAULT 'ninguna' CHECK (tipo IN ('ninguna', 'red', 'archivo')),
  destino TEXT NOT NULL DEFAULT '',
  ancho_mm INTEGER NOT NULL DEFAULT 80 CHECK (ancho_mm IN (58, 80)),
  cajon_habilitado INTEGER NOT NULL DEFAULT 0 CHECK (cajon_habilitado IN (0, 1)),
  CHECK (tipo = 'ninguna' OR destino <> '')
);
INSERT INTO configuracion_impresora (id) VALUES (1);
`;
