/** Reglas de productos e inventario, compartidas por la interfaz (formularios) y por Electron (validación). */

export const UNIDADES_MEDIDA = ['g', 'ml'] as const;

export const LONGITUD_MAX_CODIGO = 30;
export const LONGITUD_MAX_NOMBRE = 120;
export const LONGITUD_MAX_MOTIVO = 200;

/** Prefijo de los códigos internos que se asignan a productos sin código de barras (PRO-03). */
export const PREFIJO_CODIGO_INTERNO = 'INT-';

/** El costo se guarda en millonésimas de peso (entero) para conservar decimales sin error de punto flotante. */
export const MICROS_POR_PESO = 1_000_000;

export function pesosAMicros(pesos: number): number {
  return Math.round(pesos * MICROS_POR_PESO);
}

export function microsAPesos(micros: number): number {
  return micros / MICROS_POR_PESO;
}

const PATRON_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Fecha de caducidad en formato AAAA-MM-DD que existe en el calendario. */
export function fechaCaducidadValida(valor: string): boolean {
  if (!PATRON_FECHA.test(valor)) return false;
  const [anio, mes, dia] = valor.split('-').map(Number) as [number, number, number];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return (
    fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia
  );
}
