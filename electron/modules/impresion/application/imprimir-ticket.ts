import type { EstadoImpresion, VentaDetalle } from '../../../../shared/types/pos-api';
import { lineasTicket } from '../../../../shared/reglas/ticket';
import { construirTrabajo } from '../../../hardware/escpos';
import type { EnviarImpresora } from '../../../hardware/impresora';
import { AplicacionError } from '../../comun/errores';
import type { ConfiguracionRepository } from '../../configuracion/application/puertos';

export interface ImprimirTicketDependencias {
  readonly configuracion: ConfiguracionRepository;
  readonly enviar: EnviarImpresora;
  /** Devuelve la venta solo si el usuario actual puede verla. Lanza AplicacionError si no. */
  readonly obtenerVenta: (id: number) => VentaDetalle;
}

export interface OpcionesImpresion {
  /** Reimpresión (EQU-04): marca el ticket y no pulsa el cajón. */
  readonly reimpresion: boolean;
  /** Venta en efectivo recién cobrada (EQU-03): pulsa el cajón si está habilitado. */
  readonly abrirCajon: boolean;
}

/**
 * Imprime el ticket de una venta. Nunca deshace la venta: si la impresora falla, devuelve
 * 'fallida' y la venta sigue guardada (RNF-08). Los errores de permisos sí se propagan.
 */
export function crearImprimirTicket(dependencias: ImprimirTicketDependencias) {
  const { configuracion, enviar, obtenerVenta } = dependencias;

  return {
    async ejecutar(ventaId: number, opciones: OpcionesImpresion): Promise<EstadoImpresion> {
      const config = configuracion.leerImpresora();
      if (config.tipo === 'ninguna') {
        return { estado: 'sin_impresora', mensaje: 'No hay impresora configurada.' };
      }

      const venta = obtenerVenta(ventaId);
      const tienda = configuracion.leerTienda();
      if (!tienda) throw new AplicacionError('REGLA_NEGOCIO', 'La tienda no está configurada.');

      try {
        const lineas = lineasTicket(
          {
            tienda,
            folio: venta.folio,
            creadoEn: venta.creadoEn,
            cajero: venta.usuarioNombre,
            lineas: venta.lineas,
            totalCentavos: venta.totalCentavos,
            recibidoCentavos: venta.recibidoCentavos,
            cambioCentavos: venta.cambioCentavos,
            cancelada: venta.estado === 'cancelada',
            reimpresion: opciones.reimpresion,
          },
          config.anchoMm,
        );
        const abrirCajon = opciones.abrirCajon && config.cajonHabilitado;
        await enviar(config, construirTrabajo(lineas, { abrirCajon, cortar: true }));
        return { estado: 'impresa', mensaje: null };
      } catch (error: unknown) {
        console.error('Fallo de impresión', error);
        return {
          estado: 'fallida',
          mensaje:
            'No se pudo imprimir el ticket. Revisa la impresora y reimprime desde el historial.',
        };
      }
    },
  };
}
