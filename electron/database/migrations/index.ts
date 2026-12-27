import { inicial } from './001-inicial';
import { usuariosConfiguracion } from './002-usuarios-configuracion';
import { productosInventario } from './003-productos-inventario';
import { cajaTurnos } from './004-caja-turnos';
import { ventasCobro } from './005-ventas-cobro';
import { impresora } from './006-impresora';
import { reportes } from './007-reportes';
import { respaldos } from './008-respaldos';

/**
 * Migraciones en orden. Nunca editar una existente: agregar una nueva al final.
 * Se guardan como TS (no .sql) para que viajen dentro del asar empaquetado.
 */
export const migraciones: readonly string[] = [inicial, usuariosConfiguracion, productosInventario, cajaTurnos, ventasCobro, impresora, reportes, respaldos];
