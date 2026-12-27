/** Reglas puras de cálculo. Todos los importes están en centavos. */

export interface LineaCobrable {
  readonly precioCentavos: number;
  readonly cantidad: number;
}

export function calcularTotal(lineas: readonly LineaCobrable[]): number {
  return lineas.reduce((suma, linea) => suma + linea.precioCentavos * linea.cantidad, 0);
}

/** Requiere que `recibidoCentavos >= totalCentavos`; la validación se hace en el servicio. */
export function calcularCambio(totalCentavos: number, recibidoCentavos: number): number {
  return recibidoCentavos - totalCentavos;
}
