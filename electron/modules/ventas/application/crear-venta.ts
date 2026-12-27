import type { VentaCreada, VentaInput } from '../../../../shared/types/pos-api';
import { calcularCambio } from '../../../../shared/calc/totales';
import { sumarImportes } from '../../../../shared/reglas/venta';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { UnidadDeTrabajo } from '../../comun/puertos';
import type { TurnosRepository } from '../../caja/application/puertos';
import type { InventarioRepository } from '../../inventario/application/puertos';
import type { ProductosRepository } from '../../productos/application/puertos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { VentasRepository } from './puertos';
import { resolverLinea, type LineaResuelta } from './resolver-linea';

export interface CrearVentaDependencias {
  readonly ventas: VentasRepository;
  readonly productos: ProductosRepository;
  readonly inventario: InventarioRepository;
  readonly turnos: TurnosRepository;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

/**
 * Caso de uso: cobrar una venta en efectivo (COB-01, COB-02). Guarda la venta, su folio,
 * el pago y la baja de inventario en una sola transacción (RNF-04).
 */
export function crearCrearVenta(dependencias: CrearVentaDependencias) {
  const { ventas, productos, inventario, turnos, sesion, unidad } = dependencias;

  return {
    ejecutar(entrada: VentaInput): Omit<VentaCreada, 'impresion'> {
      const usuario = exigirSesion(sesion);
      const turno = turnos.abierto();
      if (!turno) throw new AplicacionError('REGLA_NEGOCIO', 'Abre un turno de caja para vender.');

      const resueltas = entrada.lineas.map((linea) => resolverLinea(productos, linea));
      verificarExistencias(resueltas);

      const totalCentavos = sumarImportes(resueltas.map((linea) => linea.importeCentavos));
      if (entrada.recibidoCentavos < totalCentavos) {
        throw new AplicacionError(
          'REGLA_NEGOCIO',
          'El importe recibido es menor al total de la venta.',
        );
      }
      const cambioCentavos = calcularCambio(totalCentavos, entrada.recibidoCentavos);

      return unidad.ejecutar(() => {
        const folio = ventas.siguienteFolio();
        const id = ventas.guardar({
          folio,
          turnoId: turno.id,
          usuarioId: usuario.id,
          totalCentavos,
          recibidoCentavos: entrada.recibidoCentavos,
          cambioCentavos,
          lineas: resueltas.map((linea) => ({
            productoId: linea.producto.id,
            nombre: linea.producto.nombre,
            unidad: linea.producto.unidad,
            cantidad: linea.cantidad,
            precioBaseCentavos: linea.producto.precioCentavos,
            importeCentavos: linea.importeCentavos,
            costoMicros: linea.producto.costoMicros,
          })),
        });

        for (const [productoId, cantidad] of cantidadesPorProducto(resueltas)) {
          const producto = productos.buscarPorId(productoId);
          if (!producto) throw new Error(`El producto ${productoId} desapareció durante la venta.`);
          const existenciaResultante = producto.existencia - cantidad;
          inventario.insertarMovimiento({
            productoId,
            tipo: 'venta',
            cantidad: -cantidad,
            existenciaResultante,
            motivo: `Venta folio ${folio}`,
            caducaEn: null,
            usuarioId: usuario.id,
          });
          productos.fijarExistencia(
            productoId,
            existenciaResultante,
            existenciaResultante === 0 ? null : producto.caducaEn,
          );
        }

        return {
          id,
          folio,
          totalCentavos,
          recibidoCentavos: entrada.recibidoCentavos,
          cambioCentavos,
        };
      });
    },
  };
}

/** Un producto puede aparecer en varias líneas: la existencia se revisa por su suma. */
function cantidadesPorProducto(lineas: readonly LineaResuelta[]): Map<number, number> {
  const mapa = new Map<number, number>();
  for (const linea of lineas) {
    mapa.set(linea.producto.id, (mapa.get(linea.producto.id) ?? 0) + linea.cantidad);
  }
  return mapa;
}

function verificarExistencias(lineas: readonly LineaResuelta[]): void {
  const nombres = new Map<number, LineaResuelta['producto']>();
  for (const linea of lineas) nombres.set(linea.producto.id, linea.producto);

  for (const [productoId, cantidad] of cantidadesPorProducto(lineas)) {
    const producto = nombres.get(productoId);
    if (producto && cantidad > producto.existencia) {
      throw new AplicacionError(
        'REGLA_NEGOCIO',
        `No hay existencia suficiente de ${producto.nombre}. Quedan ${producto.existencia} ${producto.unidad}.`,
      );
    }
  }
}
