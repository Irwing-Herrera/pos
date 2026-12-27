import type { ConfiguracionImpresora, DatosTienda } from '../../../../shared/types/pos-api';
import type { BaseDeDatos } from '../../../database/connection';
import type { ConfiguracionRepository } from '../application/puertos';

interface FilaImpresora {
  tipo: ConfiguracionImpresora['tipo'];
  destino: string;
  ancho_mm: 58 | 80;
  cajon_habilitado: number;
}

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

  const leerImpresora = db.prepare(
    `SELECT tipo, destino, ancho_mm, cajon_habilitado FROM configuracion_impresora WHERE id = 1`,
  );
  const guardarImpresora = db.prepare(`
    UPDATE configuracion_impresora
    SET tipo = @tipo, destino = @destino, ancho_mm = @anchoMm, cajon_habilitado = @cajon
    WHERE id = 1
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
    leerImpresora(): ConfiguracionImpresora {
      const fila = leerImpresora.get() as FilaImpresora;
      return {
        tipo: fila.tipo,
        destino: fila.destino,
        anchoMm: fila.ancho_mm,
        cajonHabilitado: fila.cajon_habilitado === 1,
      };
    },
    guardarImpresora(datos: ConfiguracionImpresora): void {
      guardarImpresora.run({
        tipo: datos.tipo,
        destino: datos.tipo === 'ninguna' ? '' : datos.destino.trim(),
        anchoMm: datos.anchoMm,
        cajon: datos.cajonHabilitado ? 1 : 0,
      });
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
