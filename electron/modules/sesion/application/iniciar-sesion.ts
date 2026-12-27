import type { UsuarioSesion } from '../../../../shared/types/pos-api';
import type { CredencialHasher, UsuariosRepository } from '../../usuarios/application/puertos';
import { AplicacionError } from '../../comun/errores';
import type { SesionStore } from './puertos';

export interface IniciarSesionDependencias {
  readonly usuarios: UsuariosRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
}

/** Caso de uso: valida la credencial y abre la sesión. El mensaje no revela si falló el usuario o la credencial. */
export function crearIniciarSesion(dependencias: IniciarSesionDependencias) {
  const { usuarios, hasher, sesion } = dependencias;

  return {
    async ejecutar(usuarioId: number, credencial: string): Promise<UsuarioSesion> {
      const registro = usuarios.buscarPorId(usuarioId);
      const credencialCorrecta =
        registro?.activo === true && (await hasher.verificar(credencial, registro.credencialHash));

      if (!registro || !credencialCorrecta) {
        throw new AplicacionError('CREDENCIALES_INVALIDAS', 'La credencial no es correcta.');
      }

      const usuario: UsuarioSesion = { id: registro.id, nombre: registro.nombre, rol: registro.rol };
      sesion.iniciar(usuario);
      return usuario;
    },
  };
}
