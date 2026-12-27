import type { CrearInstalacionInput, UsuarioSesion } from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import type { UnidadDeTrabajo } from '../../comun/puertos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { CredencialHasher, UsuariosRepository } from '../../usuarios/application/puertos';
import type { ConfiguracionRepository } from './puertos';

export interface CrearInstalacionDependencias {
  readonly usuarios: UsuariosRepository;
  readonly configuracion: ConfiguracionRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

/**
 * Caso de uso: configuración inicial. Crea el primer administrador y los datos de la tienda
 * en una sola transacción, y deja la sesión abierta con ese administrador.
 */
export function crearCrearInstalacion(dependencias: CrearInstalacionDependencias) {
  const { usuarios, configuracion, hasher, sesion, unidad } = dependencias;

  return {
    async ejecutar(entrada: CrearInstalacionInput): Promise<UsuarioSesion> {
      // El hash es costoso y no toca la base: se calcula antes de la transacción.
      const credencialHash = await hasher.hash(entrada.administrador.credencial);

      const id = unidad.ejecutar(() => {
        if (usuarios.contarAdministradores() > 0) {
          throw new AplicacionError('REGLA_NEGOCIO', 'La instalación ya está configurada.');
        }
        const nuevoId = usuarios.insertar({
          nombre: entrada.administrador.nombre,
          usuario: entrada.administrador.usuario,
          rol: 'administrador',
          credencialHash,
        });
        configuracion.guardarTienda(entrada.tienda);
        return nuevoId;
      });

      const administrador: UsuarioSesion = { id, nombre: entrada.administrador.nombre, rol: 'administrador' };
      sesion.iniciar(administrador);
      return administrador;
    },
  };
}
