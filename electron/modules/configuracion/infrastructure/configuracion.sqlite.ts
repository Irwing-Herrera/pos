import type { DatosTienda } from '../../../../shared/types/pos-api';
import type { BaseDeDatos } from '../../../database/connection';
import type { ConfiguracionRepository } from '../application/puertos';

interface FilaTienda {
  nombre: string;
  direccion: string;
  telefono: string;
  mensaje_ticket: string;
}

/** Implementación SQLite de ConfiguracionRepository. La tienda es una sola fila (id = 1). */
export function crearConfiguracionSqlite(db: BaseDeDatos): ConfiguracionRepository {
  const leer = db.prepare(
    `SELECT nombre, direccion, telefono, mensaje_ticket FROM configuracion_tienda WHERE id = 1`,
  );
  const guardar = db.prepare(`
    INSERT INTO configuracion_tienda (id, nombre, direccion, telefono, mensaje_ticket)
    VALUES (1, @nombre, @direccion, @telefono, @mensajeTicket)
    ON CONFLICT (id) DO UPDATE SET
      nombre = excluded.nombre,
      direccion = excluded.direccion,
      telefono = excluded.telefono,
      mensaje_ticket = excluded.mensaje_ticket
  `);

  return {
    leerTienda(): DatosTienda | undefined {
      const fila = leer.get() as FilaTienda | undefined;
      return fila && {
        nombre: fila.nombre,
        direccion: fila.direccion,
        telefono: fila.telefono,
        mensajeTicket: fila.mensaje_ticket,
      };
    },
    guardarTienda(datos: DatosTienda): void {
      guardar.run({
        nombre: datos.nombre,
        direccion: datos.direccion,
        telefono: datos.telefono,
        mensajeTicket: datos.mensajeTicket,
      });
    },
  };
}
