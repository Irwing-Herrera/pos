import type { Rol } from '../../../../shared/types/pos-api';
import type { BaseDeDatos } from '../../../database/connection';
import type { NuevoUsuario, UsuarioRegistro, UsuariosRepository } from '../application/puertos';

interface FilaUsuario {
  id: number;
  nombre: string;
  usuario: string | null;
  rol: Rol;
  activo: number;
  pin_hash: string;
}

function aRegistro(fila: FilaUsuario): UsuarioRegistro {
  return {
    id: fila.id,
    nombre: fila.nombre,
    usuario: fila.usuario ?? '',
    rol: fila.rol,
    activo: fila.activo === 1,
    credencialHash: fila.pin_hash,
  };
}

/** Implementación SQLite del puerto UsuariosRepository. Único lugar con SQL de usuarios. */
export function crearUsuariosSqlite(db: BaseDeDatos): UsuariosRepository {
  const contarAdministradores = db.prepare(
    `SELECT COUNT(*) AS total FROM usuarios WHERE rol = 'administrador' AND activo = 1`,
  );
  const buscarPorId = db.prepare(`SELECT * FROM usuarios WHERE id = ?`);
  const listarActivos = db.prepare(`SELECT * FROM usuarios WHERE activo = 1 ORDER BY nombre`);
  const insertar = db.prepare(`
    INSERT INTO usuarios (nombre, usuario, rol, pin_hash)
    VALUES (@nombre, @usuario, @rol, @credencialHash)
  `);

  return {
    contarAdministradores: () => (contarAdministradores.get() as { total: number }).total,
    buscarPorId: (id) => {
      const fila = buscarPorId.get(id) as FilaUsuario | undefined;
      return fila && aRegistro(fila);
    },
    listarActivos: () => (listarActivos.all() as FilaUsuario[]).map(aRegistro),
    insertar: (nuevo: NuevoUsuario) => Number(insertar.run({ ...nuevo }).lastInsertRowid),
  };
}
