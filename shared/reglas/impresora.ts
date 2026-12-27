export const TIPOS_IMPRESORA = ['ninguna', 'red', 'archivo'] as const;
export type TipoImpresora = (typeof TIPOS_IMPRESORA)[number];

export const PUERTO_IMPRESORA_RED = 9100;

export interface DestinoRed {
  readonly host: string;
  readonly puerto: number;
}

/** Acepta "192.168.1.50" (puerto 9100 por defecto) o "192.168.1.50:9100". Devuelve null si no es válido. */
export function parsearDestinoRed(destino: string): DestinoRed | null {
  const texto = destino.trim();
  const coincidencia = /^([A-Za-z0-9.-]+)(?::(\d{1,5}))?$/.exec(texto);
  if (!coincidencia) return null;
  const puerto = coincidencia[2] ? Number(coincidencia[2]) : PUERTO_IMPRESORA_RED;
  if (puerto < 1 || puerto > 65535) return null;
  return { host: coincidencia[1]!, puerto };
}
