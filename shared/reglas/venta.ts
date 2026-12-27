/** Reglas de venta y cobro, compartidas por la interfaz y por Electron. Importes en centavos enteros. */

/** Los productos a granel se venden por kilo o por litro: su precio es por 1000 g o 1000 ml. */
export const BASE_GRANEL = 1000;

/** Cantidad que se agrega al escanear un código: un kilo o un litro. El cajero la ajusta con F4. */
export const CANTIDAD_AL_ESCANEAR = 1000;

/** Límite de una línea, en gramos o mililitros. */
export const CANTIDAD_MAXIMA = 100_000_000;

export const LONGITUD_MIN_MOTIVO_CANCELACION = 3;

/** Importe de una cantidad a granel: precio por kilo o litro × gramos o mililitros, redondeado a centavos. */
export function importePorCantidad(precioBaseCentavos: number, cantidad: number): number {
  return Math.round((precioBaseCentavos * cantidad) / BASE_GRANEL);
}

/** Cantidad que corresponde a un importe a un precio por kilo o litro. Requiere precio mayor que cero. */
export function cantidadPorImporte(precioBaseCentavos: number, importeCentavos: number): number {
  return Math.round((importeCentavos * BASE_GRANEL) / precioBaseCentavos);
}

export function sumarImportes(importes: readonly number[]): number {
  return importes.reduce((suma, importe) => suma + importe, 0);
}
