import type { ErrorApi, Resultado } from '../../../shared/types/pos-api';
import { z } from 'zod';
import { AplicacionError } from './errores';

/**
 * Traduce cualquier operación a Resultado. Nunca lanza: los errores de aplicación llegan con su
 * código; cualquier otro error se registra en el proceso principal y se oculta a la interfaz.
 */
export async function comoResultado<T>(operacion: () => T | Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, data: await operacion() };
  } catch (error: unknown) {
    if (error instanceof AplicacionError) {
      return { ok: false, error: { codigo: error.codigo, mensaje: error.message } satisfies ErrorApi };
    }
    console.error(error);
    return { ok: false, error: { codigo: 'ERROR_INTERNO', mensaje: 'No se pudo completar la operación.' } };
  }
}

/** Valida la entrada del renderer con Zod. Un dato inválido se reporta como VALIDACION. */
export function validar<T>(esquema: z.ZodType<T>, entrada: unknown): T {
  const parseado = esquema.safeParse(entrada);
  if (!parseado.success) {
    throw new AplicacionError('VALIDACION', parseado.error.issues[0]?.message ?? 'Datos inválidos.');
  }
  return parseado.data;
}
