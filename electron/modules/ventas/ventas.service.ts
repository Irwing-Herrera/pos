import { calcularCambio, calcularTotal } from '../../../shared/calc/totales';
import type { VentaCreada, VentaInput } from '../../../shared/types/pos-api';
import type { VentasRepository } from './ventas.repository';

/** Error de regla de negocio: se muestra al usuario tal cual. */
export class VentaRechazadaError extends Error {}

export function crearVentasService(repo: VentasRepository) {
  return {
    crear(input: VentaInput, turnoId: number): VentaCreada {
      const totalCentavos = calcularTotal(input.lineas);
      if (input.recibidoCentavos < totalCentavos) {
        throw new VentaRechazadaError('El importe recibido es menor al total de la venta.');
      }

      const cambioCentavos = calcularCambio(totalCentavos, input.recibidoCentavos);
      const id = repo.guardar({
        turnoId,
        totalCentavos,
        recibidoCentavos: input.recibidoCentavos,
        cambioCentavos,
        lineas: input.lineas,
      });

      return { id, totalCentavos, cambioCentavos };
    },
  };
}
