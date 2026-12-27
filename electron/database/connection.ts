import Database from 'better-sqlite3';

export type BaseDeDatos = Database.Database;

export function abrirBaseDeDatos(ruta: string): BaseDeDatos {
  const db = new Database(ruta);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  return db;
}
