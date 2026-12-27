import type { BaseDeDatos } from '../../../database/connection';
import type { UnidadDeTrabajo } from '../puertos';

/** Adaptador: una transacción de SQLite. La operación debe ser síncrona (better-sqlite3). */
export function crearUnidadSqlite(db: BaseDeDatos): UnidadDeTrabajo {
  return {
    ejecutar: (operacion) => db.transaction(operacion)(),
  };
}
