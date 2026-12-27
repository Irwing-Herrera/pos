import type { Departamento } from '../../../../shared/types/pos-api';
import type { BaseDeDatos } from '../../../database/connection';
import type { DepartamentosRepository } from '../application/puertos';

/** Implementación SQLite de DepartamentosRepository. */
export function crearDepartamentosSqlite(db: BaseDeDatos): DepartamentosRepository {
  const listar = db.prepare(`SELECT id, nombre FROM departamentos ORDER BY nombre`);
  const existe = db.prepare(`SELECT 1 FROM departamentos WHERE id = ?`);
  const porNombre = db.prepare(
    `SELECT id, nombre FROM departamentos WHERE nombre = ? COLLATE NOCASE`,
  );
  const insertar = db.prepare(`INSERT INTO departamentos (nombre) VALUES (?)`);

  return {
    listar: () => listar.all() as Departamento[],
    existe: (id) => existe.get(id) !== undefined,
    buscarPorNombre: (nombre) => porNombre.get(nombre) as Departamento | undefined,
    insertar: (nombre) => Number(insertar.run(nombre).lastInsertRowid),
  };
}
