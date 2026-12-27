import type { BaseDeDatos } from '../../../database/connection';
import type { CopiaSqlite } from '../application/puertos';

/** Usa la API de backup de better-sqlite3 (la de SQLite), segura con la base abierta y en WAL. */
export function crearCopiaSqlite(db: BaseDeDatos): CopiaSqlite {
  return {
    async copiar(destino: string): Promise<void> {
      await db.backup(destino);
    },
  };
}
