import type { UnidadMedida } from '../../../shared/types/pos-api';
import { MICROS_POR_PESO } from '../../../shared/reglas/producto';

const PESOS = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const COSTO = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
  maximumFractionDigits: 6,
});
const CANTIDAD = new Intl.NumberFormat('es-MX');

/** Importe en centavos enteros a pesos para mostrar. */
export function formatoPesos(centavos: number): string {
  return PESOS.format(centavos / 100);
}

/** Costo en millonésimas de peso a pesos para mostrar, con los decimales necesarios. */
export function formatoCosto(micros: number): string {
  return COSTO.format(micros / MICROS_POR_PESO);
}

/** Existencia con su unidad, por ejemplo «1,500 g». */
export function formatoCantidad(valor: number, unidad: UnidadMedida): string {
  return `${CANTIDAD.format(valor)} ${unidad}`;
}

/** Fecha AAAA-MM-DD a DD/MM/AAAA. Sin fecha regresa un guion. */
export function formatoFecha(iso: string | null): string {
  if (!iso) return '—';
  const [anio, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${anio}`;
}

/** Nombres de unidad para formularios y encabezados. */
export const ETIQUETA_UNIDAD: Readonly<Record<UnidadMedida, string>> = {
  g: 'Gramos (g)',
  ml: 'Mililitros (ml)',
};
