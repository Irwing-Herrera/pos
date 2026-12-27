import type { BaseDeDatos } from './connection';
import { migraciones } from './migrations';

/** Aplica las migraciones pendientes en orden, usando PRAGMA user_version como contador. */
export function migrar(db: BaseDeDatos): void {
  const versionActual = Number(db.pragma('user_version', { simple: true }));

  migraciones.forEach((sql, indice) => {
    const version = indice + 1;
    if (version <= versionActual) return;

    db.transaction(() => {
      db.exec(sql);
      db.pragma(`user_version = ${version}`);
    })();
  });
}
