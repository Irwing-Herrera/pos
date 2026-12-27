import type { Producto } from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { ProductosRepository } from './puertos';

export interface ObtenerProductoDependencias {
  readonly productos: ProductosRepository;
  readonly sesion: SesionStore;
}

export function crearObtenerProducto(dependencias: ObtenerProductoDependencias) {
  const { productos, sesion } = dependencias;

  return {
    ejecutar(id: number): Producto {
      exigirSesion(sesion);
      const producto = productos.buscarPorId(id);
      if (!producto) throw new AplicacionError('REGLA_NEGOCIO', 'El producto no existe.');
      return producto;
    },
  };
}
