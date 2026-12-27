import type { Producto } from '../../../../shared/types/pos-api';
import {
  CANTIDAD_MAXIMA,
  cantidadPorImporte,
  importePorCantidad,
} from '../../../../shared/reglas/venta';
import { AplicacionError } from '../../comun/errores';
import type { ProductosRepository } from '../../productos/application/puertos';

export interface LineaResuelta {
  readonly producto: Producto;
  readonly cantidad: number;
  readonly importeCentavos: number;
}

/**
 * Convierte una línea de la interfaz en cantidad e importe, con el precio vigente del producto.
 * La interfaz nunca fija el precio: aquí se consulta en el momento de cobrar.
 */
export function resolverLinea(
  productos: ProductosRepository,
  linea: {
    readonly productoId: number;
    readonly cantidad: number | null;
    readonly importeCentavos: number | null;
  },
): LineaResuelta {
  if ((linea.cantidad === null) === (linea.importeCentavos === null)) {
    throw new AplicacionError(
      'VALIDACION',
      'Cada línea necesita una cantidad o un importe, no ambos.',
    );
  }

  const producto = productos.buscarPorId(linea.productoId);
  if (!producto)
    throw new AplicacionError('REGLA_NEGOCIO', 'Un producto de la venta ya no existe.');
  if (!producto.activo)
    throw new AplicacionError('REGLA_NEGOCIO', `${producto.nombre} está desactivado.`);
  if (producto.precioCentavos <= 0) {
    throw new AplicacionError('REGLA_NEGOCIO', `${producto.nombre} no tiene precio de venta.`);
  }

  if (linea.cantidad !== null) {
    if (
      !Number.isInteger(linea.cantidad) ||
      linea.cantidad <= 0 ||
      linea.cantidad > CANTIDAD_MAXIMA
    ) {
      throw new AplicacionError(
        'VALIDACION',
        'La cantidad debe ser un número entero mayor que cero.',
      );
    }
    return {
      producto,
      cantidad: linea.cantidad,
      importeCentavos: importePorCantidad(producto.precioCentavos, linea.cantidad),
    };
  }

  const importe = linea.importeCentavos ?? 0;
  if (!Number.isInteger(importe) || importe <= 0) {
    throw new AplicacionError('VALIDACION', 'El importe debe ser mayor que cero.');
  }
  const cantidad = cantidadPorImporte(producto.precioCentavos, importe);
  if (cantidad <= 0)
    throw new AplicacionError('VALIDACION', 'El importe es demasiado pequeño para este producto.');
  return { producto, cantidad, importeCentavos: importe };
}
