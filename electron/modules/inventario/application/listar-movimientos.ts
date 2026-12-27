import type { MovimientoInventario } from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { ProductosRepository } from '../../productos/application/puertos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { InventarioRepository } from './puertos';

export interface ListarMovimientosDependencias {
  readonly productos: ProductosRepository;
  readonly inventario: InventarioRepository;
  readonly sesion: SesionStore;
}

/** Caso de uso: historial de movimientos de un producto, del más reciente al más antiguo (INV-03). */
export function crearListarMovimientos(dependencias: ListarMovimientosDependencias) {
  const { productos, inventario, sesion } = dependencias;

  return {
    ejecutar(productoId: number): readonly MovimientoInventario[] {
      exigirSesion(sesion);
      if (!productos.buscarPorId(productoId)) {
        throw new AplicacionError('REGLA_NEGOCIO', 'El producto no existe.');
      }
      return inventario.listarPorProducto(productoId);
    },
  };
}
