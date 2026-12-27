import type { BaseDeDatos } from '../database/connection';
import { crearUnidadSqlite } from './comun/infrastructure/unidad-sqlite';
import { registrarConfiguracionHandlers } from './configuracion/configuracion.handler';
import { crearConfiguracionSqlite } from './configuracion/infrastructure/configuracion.sqlite';
import { registrarSesionHandlers } from './sesion/sesion.handler';
import { crearSesionMemoria } from './sesion/infrastructure/sesion-memoria';
import { registrarVentasHandlers } from './ventas/ventas.handler';
import { registrarImpresionHandlers } from './impresion/impresion.handler';
import { registrarReportesHandlers } from './reportes/reportes.handler';
import { crearReportesSqlite } from './reportes/infrastructure/reportes.sqlite';
import { crearImprimirTicket } from './impresion/application/imprimir-ticket';
import { crearObtenerVenta } from './ventas/application/consultar-ventas';
import { enviarAImpresora } from '../hardware/transporte';
import { crearVentasSqlite } from './ventas/infrastructure/ventas.sqlite';
import { crearTurnosSqlite, crearMovimientosCajaSqlite, crearAutorizacionesSqlite } from './caja/infrastructure/caja.sqlite';
import { registrarCajaHandlers } from './caja/caja.handler';
import { crearProductosSqlite } from './productos/infrastructure/productos.sqlite';
import { crearDepartamentosSqlite } from './productos/infrastructure/departamentos.sqlite';
import { registrarProductosHandlers } from './productos/productos.handler';
import { crearInventarioSqlite } from './inventario/infrastructure/inventario.sqlite';
import { registrarInventarioHandlers } from './inventario/inventario.handler';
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
  const productos = crearProductosSqlite(db);
  const departamentos = crearDepartamentosSqlite(db);
  const inventario = crearInventarioSqlite(db);
  const turnos = crearTurnosSqlite(db);
  const movimientosCaja = crearMovimientosCajaSqlite(db);
  const autorizaciones = crearAutorizacionesSqlite(db);

  registrarSesionHandlers({ usuarios, hasher: scryptHasher, sesion });
  registrarConfiguracionHandlers({ usuarios, configuracion, hasher: scryptHasher, sesion, unidad });
  registrarProductosHandlers({ productos, departamentos, inventario, sesion, unidad });
  registrarInventarioHandlers({ productos, inventario, sesion, unidad });
  registrarCajaHandlers({
    turnos,
    movimientos: movimientosCaja,
    autorizaciones,
    usuarios,
    hasher: scryptHasher,
    sesion,
    unidad,
  });
  const ventas = crearVentasSqlite(db);
  const imprimirTicket = crearImprimirTicket({
    configuracion,
    enviar: enviarAImpresora,
    obtenerVenta: (id) => crearObtenerVenta({ ventas, turnos, sesion }).ejecutar(id),
  });
  registrarImpresionHandlers({ configuracion, enviar: enviarAImpresora, sesion });
  registrarReportesHandlers({ reportes: crearReportesSqlite(db), sesion });
  registrarVentasHandlers({
    ventas,
    imprimirVenta: (id, opciones) => imprimirTicket.ejecutar(id, opciones),
    productos,
    inventario,
    turnos,
    autorizaciones,
    usuarios,
    hasher: scryptHasher,
    sesion,
    unidad,
  });
}
