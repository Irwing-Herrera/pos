import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import { LONGITUD_PIN } from '../../../shared/reglas/credenciales';
import { LONGITUD_MAX_MOTIVO } from '../../../shared/reglas/producto';
import { comoResultado, validar } from '../comun/resultado';
import type { UnidadDeTrabajo } from '../comun/puertos';
import type { CredencialHasher, UsuariosRepository } from '../usuarios/application/puertos';
import type { SesionStore } from '../sesion/application/puertos';
import { crearAbrirTurno } from './application/abrir-turno';
import { crearCerrarCorte } from './application/cerrar-corte';
import { crearCortePrevio } from './application/corte';
import { crearListarCortes } from './application/listar-cortes';
import { crearRegistrarMovimientoCaja } from './application/registrar-movimiento-caja';
import { crearListarMovimientosTurno, crearTurnoActual } from './application/turno-actual';
import type {
  AutorizacionesRepository,
  MovimientosCajaRepository,
  TurnosRepository,
} from './application/puertos';

export interface CajaHandlerDependencias {
  readonly turnos: TurnosRepository;
  readonly movimientos: MovimientosCajaRepository;
  readonly autorizaciones: AutorizacionesRepository;
  readonly usuarios: UsuariosRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

const importeSchema = z
  .number()
  .int('El importe debe estar en centavos enteros.')
  .positive('El importe debe ser mayor que cero.')
  .max(100_000_000);
const pinSchema = z
  .string()
  .regex(new RegExp(`^\\d{${LONGITUD_PIN}}$`), `El PIN debe tener ${LONGITUD_PIN} dígitos.`)
  .nullable();
const fondoSchema = z
  .number()
  .int('El fondo debe estar en centavos enteros.')
  .nonnegative('El fondo no puede ser negativo.')
  .max(100_000_000);
const fechaSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha no es válida.');

const movimientoSchema = z.object({
  tipo: z.enum(['entrada', 'retiro']),
  importeCentavos: importeSchema,
  motivo: z.string().trim().min(1, 'Escribe el motivo del movimiento.').max(LONGITUD_MAX_MOTIVO),
  pinAdministrador: pinSchema,
});

const cierreSchema = z.object({
  contadoCentavos: z
    .number()
    .int('El importe debe estar en centavos enteros.')
    .nonnegative()
    .max(100_000_000),
  pinAdministrador: pinSchema,
});

/** Canales de caja: turno, movimientos de efectivo, corte y cortes del día. */
export function registrarCajaHandlers(dependencias: CajaHandlerDependencias): void {
  const { turnos, movimientos, autorizaciones, usuarios, hasher, sesion, unidad } = dependencias;
  const turnoActual = crearTurnoActual({ turnos, movimientos, sesion });
  const listarMovimientos = crearListarMovimientosTurno({ turnos, movimientos, sesion });
  const abrir = crearAbrirTurno({ turnos, sesion });
  const registrar = crearRegistrarMovimientoCaja({
    turnos,
    movimientos,
    autorizaciones,
    usuarios,
    hasher,
    sesion,
    unidad,
  });
  const corte = crearCortePrevio({ turnos, sesion });
  const cerrar = crearCerrarCorte({ turnos, autorizaciones, usuarios, hasher, sesion, unidad });
  const cortes = crearListarCortes({ turnos, sesion });

  ipcMain.handle(IPC.cajaTurnoActual, () => comoResultado(() => turnoActual.ejecutar()));
  ipcMain.handle(IPC.cajaAbrir, (_evento, entrada: unknown) =>
    comoResultado(() => abrir.ejecutar(validar(fondoSchema, entrada))),
  );
  ipcMain.handle(IPC.cajaMovimientos, () => comoResultado(() => listarMovimientos.ejecutar()));
  ipcMain.handle(IPC.cajaRegistrarMovimiento, (_evento, entrada: unknown) =>
    comoResultado(() => registrar.ejecutar(validar(movimientoSchema, entrada))),
  );
  ipcMain.handle(IPC.cajaCorte, () => comoResultado(() => corte.ejecutar()));
  ipcMain.handle(IPC.cajaCerrarCorte, (_evento, entrada: unknown) =>
    comoResultado(() => cerrar.ejecutar(validar(cierreSchema, entrada))),
  );
  ipcMain.handle(IPC.cajaCortes, (_evento, entrada: unknown) =>
    comoResultado(() => cortes.ejecutar(validar(fechaSchema, entrada))),
  );
}
