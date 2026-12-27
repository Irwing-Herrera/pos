import type { BaseDeDatos } from '../database/connection';
import { crearUnidadSqlite } from './comun/infrastructure/unidad-sqlite';
import { registrarConfiguracionHandlers } from './configuracion/configuracion.handler';
import { crearConfiguracionSqlite } from './configuracion/infrastructure/configuracion.sqlite';
import { registrarSesionHandlers } from './sesion/sesion.handler';
import { crearSesionMemoria } from './sesion/infrastructure/sesion-memoria';
import { registrarVentasHandlers } from './ventas/ventas.handler';
import { crearUsuariosSqlite } from './usuarios/infrastructure/usuarios.sqlite';
import { scryptHasher } from './usuarios/infrastructure/scrypt-hasher';

/**
 * Composición de dependencias (raíz de composición). Aquí se eligen las implementaciones concretas;
 * el resto del código solo conoce los puertos. Para cambiar un adaptador, se cambia solo esta función.
 */
export function registrarHandlers(db: BaseDeDatos): void {
  const sesion = crearSesionMemoria();
  const usuarios = crearUsuariosSqlite(db);
  const configuracion = crearConfiguracionSqlite(db);
  const unidad = crearUnidadSqlite(db);

  registrarSesionHandlers({ usuarios, hasher: scryptHasher, sesion });
  registrarConfiguracionHandlers({ usuarios, configuracion, hasher: scryptHasher, sesion, unidad });
  registrarVentasHandlers(db);
}
