import type { Producto } from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import { exigirAdministrador } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { ProductosRepository } from './puertos';

export interface CambiarActivoProductoDependencias {
  readonly productos: ProductosRepository;
  readonly sesion: SesionStore;
}

/** Caso de uso: desactivar o reactivar un producto. Nunca se borra (PRO-01). */
export function crearCambiarActivoProducto(dependencias: CambiarActivoProductoDependencias) {
  const { productos, sesion } = dependencias;

  return {
    ejecutar(id: number, activo: boolean): Producto {
      exigirAdministrador(sesion);
      if (!productos.buscarPorId(id))
        throw new AplicacionError('REGLA_NEGOCIO', 'El producto no existe.');

      productos.cambiarActivo(id, activo);
      const producto = productos.buscarPorId(id);
      if (!producto) throw new Error(`El producto ${id} no se pudo leer después de cambiarlo.`);
      return producto;
    },
  };
}
