import { basename } from 'node:path';
import type { BaseDeDatos } from '../database/connection';
import { debeRespaldarAutomatico } from '../../shared/reglas/respaldos';
import { crearRespaldar } from './respaldos/application/respaldar';
import { crearRespaldosAdmin } from './respaldos/application/respaldos-admin';
import { archivosRespaldoLocal } from './respaldos/infrastructure/archivos-respaldo';
import { crearCopiaSqlite } from './respaldos/infrastructure/copia-sqlite';
import { inspeccionBaseSqlite } from './respaldos/infrastructure/inspeccion-base';
import {
  marcadorRestauracionLocal,
  type RestauracionAplicada,
} from './respaldos/infrastructure/restauracion-arranque';
import { crearRespaldosSqlite } from './respaldos/infrastructure/respaldos.sqlite';
import { registrarRespaldosHandlers } from './respaldos/respaldos.handler';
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
import {
  crearTurnosSqlite,
  crearMovimientosCajaSqlite,
  crearAutorizacionesSqlite,
} from './caja/infrastructure/caja.sqlite';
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
/** Datos del entorno de escritorio que la composición necesita (no se importan aquí desde Electron). */
export interface EntornoApp {
  /** Carpeta de datos de la app: aquí vive la base y el marcador de restauración. */
  readonly dirDatos: string;
  readonly rutaBase: string;
  readonly reiniciar: () => void;
}

/** Operaciones que main.ts llama fuera de las peticiones de la interfaz. */
export interface OperacionesApp {
  /** Respaldo automático: solo si toca según la regla de 24 horas. Nunca lanza. */
  respaldoAutomatico(): Promise<void>;
  registrarRestauracion(info: RestauracionAplicada): void;
}

export function registrarHandlers(db: BaseDeDatos, entorno: EntornoApp): OperacionesApp {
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

  const respaldosRepo = crearRespaldosSqlite(db);
  const respaldar = crearRespaldar({
    repositorio: respaldosRepo,
    copia: crearCopiaSqlite(db),
    archivos: archivosRespaldoLocal,
    reloj: () => new Date(),
  });
  const admin = crearRespaldosAdmin({
    repositorio: respaldosRepo,
    archivos: archivosRespaldoLocal,
    inspeccion: inspeccionBaseSqlite,
    marcador: marcadorRestauracionLocal(entorno.dirDatos),
    respaldar,
    rutaBase: entorno.rutaBase,
    usuarios,
    hasher: scryptHasher,
    sesion,
    reloj: () => new Date(),
  });
  registrarRespaldosHandlers({ admin, reiniciar: entorno.reiniciar });

  return {
    async respaldoAutomatico() {
      const carpeta = respaldosRepo.leerCarpeta();
      if (carpeta === '' || !debeRespaldarAutomatico(respaldosRepo.ultimoExitoIso(), new Date()))
        return;
      try {
        await respaldar.ejecutar('automatico');
      } catch (error: unknown) {
        console.error('Respaldo automático fallido', error);
      }
    },
    registrarRestauracion(info) {
      respaldosRepo.registrar({
        creadoEn: new Date().toISOString(),
        origen: 'restauracion',
        resultado: 'ok',
        archivo: basename(info.archivo),
        mensaje: `Restaurado por ${info.solicitadoPor}. Respaldo del ${info.solicitadoEn}.`,
      });
    },
  };
}
