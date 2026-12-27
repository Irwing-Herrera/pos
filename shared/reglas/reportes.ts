/** Máximo de días que cubre un reporte, para que las consultas sean rápidas en una base local. */
export const MAX_DIAS_REPORTE = 366;

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Dias entre dos fechas AAAA-MM-DD, contando ambos extremos. Usa UTC para no depender de la zona horaria. */
function diasEntre(desde: string, hasta: string): number {
  const a = Date.UTC(
    Number(desde.slice(0, 4)),
    Number(desde.slice(5, 7)) - 1,
    Number(desde.slice(8, 10)),
  );
  const b = Date.UTC(
    Number(hasta.slice(0, 4)),
    Number(hasta.slice(5, 7)) - 1,
    Number(hasta.slice(8, 10)),
  );
  return Math.round((b - a) / 86_400_000) + 1;
}

/** Devuelve el motivo por el que el periodo no sirve, o null si es válido. */
export function errorPeriodo(desde: string, hasta: string): string | null {
  if (!FORMATO_FECHA.test(desde) || !FORMATO_FECHA.test(hasta)) return 'Las fechas no son válidas.';
  if (desde > hasta) return 'La fecha inicial es posterior a la final.';
  if (diasEntre(desde, hasta) > MAX_DIAS_REPORTE)
    return `El reporte cubre como máximo ${MAX_DIAS_REPORTE} días.`;
  return null;
}
