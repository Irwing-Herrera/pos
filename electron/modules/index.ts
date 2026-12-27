import type { BaseDeDatos } from '../database/connection';
import { registrarVentasHandlers } from './ventas/ventas.handler';

/** Registro central de todos los handlers IPC. Agregar aquí cada módulo nuevo. */
export function registrarHandlers(db: BaseDeDatos): void {
  registrarVentasHandlers(db);
}
