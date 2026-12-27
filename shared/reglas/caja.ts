/** Reglas de caja y turnos, compartidas por la interfaz y por Electron. */

/** Tolerancia de corte (CAJ-04): hasta $50 se acepta sin autorización. Vale en centavos. */
export const TOLERANCIA_CORTE_CENTAVOS = 5000;

/** Una diferencia mayor que la tolerancia, en cualquier sentido, requiere PIN de administrador. */
export function requiereAutorizacionCorte(diferenciaCentavos: number): boolean {
  return Math.abs(diferenciaCentavos) > TOLERANCIA_CORTE_CENTAVOS;
}

/**
 * Efectivo esperado en caja: fondo + ventas en efectivo + entradas − retiros − devoluciones en efectivo.
 * Las ventas incluyen las canceladas; sus importes salen como devoluciones.
 */
export function efectivoEsperado(parte: {
  readonly fondoCentavos: number;
  readonly ventasCentavos: number;
  readonly entradasCentavos: number;
  readonly retirosCentavos: number;
  readonly devolucionesCentavos: number;
}): number {
  return (
    parte.fondoCentavos +
    parte.ventasCentavos +
    parte.entradasCentavos -
    parte.retirosCentavos -
    parte.devolucionesCentavos
  );
}
