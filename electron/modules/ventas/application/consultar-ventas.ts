import type {
  FiltroVentas,
  VentaDetalle,
  VentaLinea,
  VentaResumen,
} from '../../../../shared/types/pos-api';
import { AplicacionError } from '../../comun/errores';
import { exigirSesion } from '../../comun/permisos';
import type { TurnosRepository } from '../../caja/application/puertos';
import type { SesionStore } from '../../sesion/application/puertos';
import type { VentaCabecera, VentasRepository } from './puertos';

export interface ConsultarVentasDependencias {
  readonly ventas: VentasRepository;
  readonly turnos: TurnosRepository;
  readonly sesion: SesionStore;
}

const LIMITE_LISTADO_SIN_FILTRO = 200;

/** Una venta solo se puede cancelar si está abierta y es del turno abierto (VEN-06). */
function esCancelable(venta: VentaCabecera, turnoAbiertoId: number | undefined): boolean {
  return venta.estado === 'abierta' && venta.turnoId === turnoAbiertoId;
}

function aResumen(venta: VentaCabecera, turnoAbiertoId: number | undefined): VentaResumen {
  return {
    id: venta.id,
    folio: venta.folio,
    creadoEn: venta.creadoEn,
    usuarioNombre: venta.usuarioNombre,
    totalCentavos: venta.totalCentavos,
    estado: venta.estado,
    cancelable: esCancelable(venta, turnoAbiertoId),
    motivoCancelacion: venta.motivoCancelacion,
  };
}

/** Historial de ventas (VEN, pantalla de historial). El cajero ve solo sus ventas. */
export function crearListarVentas(dependencias: ConsultarVentasDependencias) {
  const { ventas, turnos, sesion } = dependencias;

  return {
    ejecutar(filtro: FiltroVentas): readonly VentaResumen[] {
      const usuario = exigirSesion(sesion);
      const turnoAbiertoId = turnos.abierto()?.id;
      const encontradas = ventas.listar({
        folio: filtro.folio,
        fecha: filtro.fecha,
        usuarioId: usuario.rol === 'cajero' ? usuario.id : undefined,
      });
      const limite = filtro.folio === undefined && filtro.fecha === undefined;
      return (limite ? encontradas.slice(0, LIMITE_LISTADO_SIN_FILTRO) : encontradas).map((venta) =>
        aResumen(venta, turnoAbiertoId),
      );
    },
  };
}

/** Detalle de una venta con sus líneas. Un cajero no ve ventas de otros usuarios. */
export function crearObtenerVenta(dependencias: ConsultarVentasDependencias) {
  const { ventas, turnos, sesion } = dependencias;

  return {
    ejecutar(id: number): VentaDetalle {
      const usuario = exigirSesion(sesion);
      const venta = ventas.buscarPorId(id);
      if (!venta || (usuario.rol === 'cajero' && venta.usuarioId !== usuario.id)) {
        throw new AplicacionError('REGLA_NEGOCIO', 'La venta no existe.');
      }

      const lineas: readonly VentaLinea[] = ventas.lineas(id).map((linea) => ({
        nombre: linea.nombre,
        unidad: linea.unidad,
        cantidad: linea.cantidad,
        precioBaseCentavos: linea.precioBaseCentavos,
        importeCentavos: linea.importeCentavos,
      }));

      return {
        ...aResumen(venta, turnos.abierto()?.id),
        recibidoCentavos: venta.recibidoCentavos,
        cambioCentavos: venta.cambioCentavos,
        lineas,
      };
    },
  };
}
