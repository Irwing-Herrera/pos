import Database from 'better-sqlite3';
import { migraciones } from '../../../database/migrations';
import type { InspeccionBase } from '../application/puertos';

/** Abre un respaldo en solo lectura y revisa que sea una base del POS utilizable. */
export const inspeccionBaseSqlite: InspeccionBase = {
  verificar(ruta) {
    let db: Database.Database | undefined;
    try {
      db = new Database(ruta, { readonly: true, fileMustExist: true });
      const integridad = db.pragma('integrity_check', { simple: true });
      if (integridad !== 'ok') return { valida: false, motivo: 'El respaldo está dañado.' };

      const version = Number(db.pragma('user_version', { simple: true }));
      if (version < 1 || version > migraciones.length) {
        return {
          valida: false,
          motivo: 'El respaldo es de una versión que esta aplicación no reconoce.',
        };
      }

      const tablas = new Set(
        (
          db.prepare(`SELECT name FROM sqlite_master WHERE type = 'table'`).all() as {
            name: string;
          }[]
        ).map((f) => f.name),
      );
      if (!tablas.has('ventas') || !tablas.has('usuarios')) {
        return { valida: false, motivo: 'El archivo no contiene la base del punto de venta.' };
      }
      return { valida: true, motivo: null };
    } catch {
      return { valida: false, motivo: 'No se pudo abrir el respaldo.' };
    } finally {
      db?.close();
    }
  },
};
