import type { UsuariosRepository } from '../../usuarios/application/puertos';

/** La instalación está configurada cuando existe al menos un administrador. */
export function crearEstadoInstalacion(usuarios: UsuariosRepository) {
  return {
    ejecutar(): { readonly configurada: boolean } {
      return { configurada: usuarios.contarAdministradores() > 0 };
    },
  };
}
