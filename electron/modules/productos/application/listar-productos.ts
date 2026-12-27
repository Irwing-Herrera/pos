import type { FiltroProductos, Producto } from '../../../../shared/types/pos-api';
import { exigirSesion } from '../../comun/permisos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { ProductosRepository } from './puertos';

export interface ListarProductosDependencias {
  readonly productos: ProductosRepository;
  readonly sesion: SesionStore;
}

/** Caso de uso: buscar productos por nombre o código. Cualquier sesión puede consultar. */
export function crearListarProductos(dependencias: ListarProductosDependencias) {
  const { productos, sesion } = dependencias;

  return {
    ejecutar(filtro: FiltroProductos): readonly Producto[] {
      exigirSesion(sesion);
      return productos.listar(filtro);
    },
  };
}
