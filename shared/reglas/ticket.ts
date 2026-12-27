import type { DatosTienda, UnidadMedida } from '../types/pos-api';

/** Ancho de papel de la impresora térmica (EQU-02). Caracteres por línea en fuente normal. */
export const ANCHOS_TICKET_MM = [58, 80] as const;
export type AnchoTicketMm = (typeof ANCHOS_TICKET_MM)[number];
export const CARACTERES_POR_LINEA: Record<AnchoTicketMm, number> = { 58: 32, 80: 48 };

export interface LineaTicket {
  readonly nombre: string;
  readonly unidad: UnidadMedida;
  readonly cantidad: number;
  readonly precioBaseCentavos: number;
  readonly importeCentavos: number;
}

export interface DatosTicket {
  readonly tienda: DatosTienda;
  readonly folio: number;
  readonly creadoEn: string;
  readonly cajero: string;
  readonly lineas: readonly LineaTicket[];
  readonly totalCentavos: number;
  readonly recibidoCentavos: number;
  readonly cambioCentavos: number;
  readonly cancelada: boolean;
  readonly reimpresion: boolean;
}

/** Centavos enteros a texto con pesos: 123456 → "$1,234.56". */
export function pesosTexto(centavos: number): string {
  const signo = centavos < 0 ? '-' : '';
  const absoluto = Math.abs(centavos);
  const pesos = String(Math.floor(absoluto / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const resto = String(absoluto % 100).padStart(2, '0');
  return `${signo}$${pesos}.${resto}`;
}

/** Cantidad con su unidad base: 250 g, 1.5 L. Los gramos y mililitros se muestran tal cual. */
export function cantidadTexto(cantidad: number, unidad: UnidadMedida): string {
  return `${cantidad} ${unidad}`;
}

/** Quita acentos y caracteres fuera de ASCII: la mayoría de las térmicas imprime sin tabla de caracteres. */
export function aAscii(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ñ/g, 'n')
    .replace(/Ñ/g, 'N')
    .replace(/[^\x20-\x7e]/g, '?');
}

/** Parte un texto en líneas de como máximo `ancho` caracteres, cortando por palabras. */
export function ajustarLineas(texto: string, ancho: number): string[] {
  const palabras = aAscii(texto).trim().split(/\s+/).filter(Boolean);
  const lineas: string[] = [];
  let actual = '';
  for (const palabra of palabras) {
    const trozos =
      palabra.length > ancho
        ? (palabra.match(new RegExp(`.{1,${ancho}}`, 'g')) ?? [palabra])
        : [palabra];
    for (const trozo of trozos) {
      if (actual === '') actual = trozo;
      else if (`${actual} ${trozo}`.length <= ancho) actual = `${actual} ${trozo}`;
      else {
        lineas.push(actual);
        actual = trozo;
      }
    }
  }
  if (actual) lineas.push(actual);
  return lineas.length > 0 ? lineas : [''];
}

function centrar(texto: string, ancho: number): string {
  const relleno = Math.max(0, Math.floor((ancho - texto.length) / 2));
  return ' '.repeat(relleno) + texto;
}

/** Dos columnas: izquierda y derecha alineada, en una sola línea de `ancho` caracteres. */
function dosColumnas(izquierda: string, derecha: string, ancho: number): string {
  const espacio = Math.max(1, ancho - izquierda.length - derecha.length);
  return `${izquierda}${' '.repeat(espacio)}${derecha}`;
}

/** Arma las líneas del ticket (CFG-01, VEN-07). La parte de la tienda sale centrada; los montos, a la derecha. */
export function lineasTicket(datos: DatosTicket, anchoMm: AnchoTicketMm): string[] {
  const ancho = CARACTERES_POR_LINEA[anchoMm];
  const guion = '-'.repeat(ancho);
  const lineas: string[] = [];

  for (const parte of [
    datos.tienda.nombre,
    datos.tienda.direccion,
    `Tel. ${datos.tienda.telefono}`,
  ]) {
    for (const linea of ajustarLineas(parte, ancho)) lineas.push(centrar(linea, ancho));
  }
  lineas.push(guion);
  if (datos.cancelada) lineas.push(centrar('*** VENTA CANCELADA ***', ancho));
  if (datos.reimpresion) lineas.push(centrar('REIMPRESION', ancho));
  lineas.push(`Folio: ${datos.folio}`);
  lineas.push(`Fecha: ${aAscii(datos.creadoEn)}`);
  lineas.push(`Cajero: ${aAscii(datos.cajero)}`);
  lineas.push(guion);

  for (const linea of datos.lineas) {
    for (const parte of ajustarLineas(linea.nombre, ancho)) lineas.push(parte);
    const detalle = `  ${cantidadTexto(linea.cantidad, linea.unidad)} x ${pesosTexto(linea.precioBaseCentavos)}/${linea.unidad === 'g' ? 'kg' : 'L'}`;
    lineas.push(dosColumnas(detalle, pesosTexto(linea.importeCentavos), ancho));
  }

  lineas.push(guion);
  lineas.push(dosColumnas('TOTAL', pesosTexto(datos.totalCentavos), ancho));
  lineas.push(dosColumnas('Recibido', pesosTexto(datos.recibidoCentavos), ancho));
  lineas.push(dosColumnas('Cambio', pesosTexto(datos.cambioCentavos), ancho));
  lineas.push(guion);
  for (const linea of ajustarLineas(datos.tienda.mensajeTicket, ancho))
    lineas.push(centrar(linea, ancho));
  lineas.push('');
  return lineas;
}
