import { inicial } from './001-inicial';

/**
 * Migraciones en orden. Nunca editar una existente: agregar una nueva al final.
 * Se guardan como TS (no .sql) para que viajen dentro del asar empaquetado.
 */
export const migraciones: readonly string[] = [inicial];
