/** Reglas de respaldos (CFG-03, CFG-04, CFG-05). Sin dependencias de Node: se prueban sin disco. */

export const RESPALDOS_A_CONSERVAR = 30;
export const HORAS_ENTRE_RESPALDOS = 24;
/** Después de este tiempo sin respaldo exitoso se avisa al administrador. */
export const HORAS_ALERTA_ANTIGUO = 48;
export const CONFIRMACION_RESTAURAR = 'RESTAURAR';

/** Nombre de los archivos de respaldo: pos-AAAAMMDD-HHMMSS.db. Solo estos se listan y se borran. */
export const RE_NOMBRE_RESPALDO = /^pos-\d{8}-\d{6}\.db$/;

const dos = (n: number) => String(n).padStart(2, '0');

/** Nombre de un respaldo a partir de la hora local. */
export function nombreRespaldo(fecha: Date): string {
  const dia = `${fecha.getFullYear()}${dos(fecha.getMonth() + 1)}${dos(fecha.getDate())}`;
  const hora = `${dos(fecha.getHours())}${dos(fecha.getMinutes())}${dos(fecha.getSeconds())}`;
  return `pos-${dia}-${hora}.db`;
}

/** Archivos que sobran al conservar solo los `conservar` más recientes. Ignora cualquier otro archivo. */
export function archivosAEliminar(
  nombres: readonly string[],
  conservar: number = RESPALDOS_A_CONSERVAR,
): string[] {
  const respaldos = nombres
    .filter((n) => RE_NOMBRE_RESPALDO.test(n))
    .sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  return respaldos.slice(conservar);
}

/** ¿Toca hacer un respaldo automático? Sí si nunca hubo uno exitoso o el último tiene más de 24 horas. */
export function debeRespaldarAutomatico(ultimoExitoIso: string | null, ahora: Date): boolean {
  if (ultimoExitoIso === null) return true;
  return ahora.getTime() - Date.parse(ultimoExitoIso) >= HORAS_ENTRE_RESPALDOS * 3_600_000;
}

export type AlertaRespaldo = 'sin_respaldos' | 'ultimo_fallido' | 'antiguo';

/**
 * Alerta para el administrador (CFG-05): sin respaldos, último intento fallido o último éxito
 * demasiado antiguo. Devuelve null si todo está bien.
 */
export function evaluarAlerta(
  ultimoIntento: { readonly resultado: 'ok' | 'fallido' } | null,
  ultimoExitoIso: string | null,
  ahora: Date,
): AlertaRespaldo | null {
  if (ultimoIntento === null) return 'sin_respaldos';
  if (ultimoIntento.resultado === 'fallido') return 'ultimo_fallido';
  if (ultimoExitoIso === null) return 'antiguo';
  return ahora.getTime() - Date.parse(ultimoExitoIso) > HORAS_ALERTA_ANTIGUO * 3_600_000
    ? 'antiguo'
    : null;
}
