import type { Producto, RegistrarMovimientoInput } from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import { exigirAdministrador } from '../../comun/permisos';
import type { UnidadDeTrabajo } from '../../comun/puertos';
import type { ProductosRepository } from '../../productos/application/puertos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { InventarioRepository } from './puertos';

export interface RegistrarMovimientoDependencias {
  readonly productos: ProductosRepository;
  readonly inventario: InventarioRepository;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

/**
 * Caso de uso: registrar una entrada o un ajuste de existencias con su motivo (INV-02).
 * Todo ocurre en una transacción: el movimiento y la nueva existencia se guardan juntos.
 */
export function crearRegistrarMovimiento(dependencias: RegistrarMovimientoDependencias) {
  const { productos, inventario, sesion, unidad } = dependencias;

  return {
    ejecutar(entrada: RegistrarMovimientoInput): Producto {
      const administrador = exigirAdministrador(sesion);

      const producto = productos.buscarPorId(entrada.productoId);
      if (!producto) throw new AplicacionError('REGLA_NEGOCIO', 'El producto no existe.');
      if (!producto.activo)
        throw new AplicacionError('REGLA_NEGOCIO', 'El producto está desactivado.');

      if (entrada.tipo === 'entrada' && entrada.cantidad <= 0) {
        throw new AplicacionError('VALIDACION', 'La entrada debe ser mayor que cero.');
      }
      if (entrada.cantidad === 0) {
        throw new AplicacionError('VALIDACION', 'El ajuste no puede ser cero.');
      }

      const existenciaResultante = producto.existencia + entrada.cantidad;
      if (existenciaResultante < 0) {
        throw new AplicacionError(
          'REGLA_NEGOCIO',
          `La existencia no puede quedar negativa. Hay ${producto.existencia} ${producto.unidad} disponibles.`,
        );
      }

      const caducaEn = caducidadResultante(producto, entrada, existenciaResultante);

      return unidad.ejecutar(() => {
        inventario.insertarMovimiento({
          productoId: producto.id,
          tipo: entrada.tipo,
          cantidad: entrada.cantidad,
          existenciaResultante,
          motivo: entrada.motivo,
          caducaEn: entrada.tipo === 'entrada' ? entrada.caducaEn : null,
          usuarioId: administrador.id,
        });
        productos.fijarExistencia(producto.id, existenciaResultante, caducaEn);

        const actualizado = productos.buscarPorId(producto.id);
        if (!actualizado)
          throw new Error(`El producto ${producto.id} no se pudo leer después del movimiento.`);
        return actualizado;
      });
    },
  };
}

/**
 * Fecha de caducidad que queda en el producto. La alerta usa la fecha más próxima a vencer
 * (regla de caducidad): una entrada con fecha la adelanta si es anterior. Sin existencias no hay fecha.
 * Límite de la v1: no se llevan lotes, así que al bajar existencias la fecha no se recalcula.
 */
function caducidadResultante(
  producto: Producto,
  entrada: RegistrarMovimientoInput,
  existenciaResultante: number,
): string | null {
  if (existenciaResultante === 0) return null;

  if (entrada.tipo === 'entrada' && entrada.caducaEn) {
    const actual = producto.existencia > 0 ? producto.caducaEn : null;
    return actual && actual < entrada.caducaEn ? actual : entrada.caducaEn;
  }
  return producto.caducaEn;
}
