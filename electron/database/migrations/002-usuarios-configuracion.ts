export const usuariosConfiguracion = `
ALTER TABLE usuarios ADD COLUMN usuario TEXT;
CREATE UNIQUE INDEX usuarios_usuario_unico ON usuarios (usuario);

CREATE TABLE configuracion_tienda (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nombre TEXT NOT NULL,
  direccion TEXT NOT NULL,
  telefono TEXT NOT NULL,
  mensaje_ticket TEXT NOT NULL
);
`;
