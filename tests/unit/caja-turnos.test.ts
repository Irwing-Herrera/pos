import { describe, expect, it } from 'vitest';
import { AplicacionError } from '../../electron/modules/comun/errores';
import { crearAbrirTurno } from '../../electron/modules/caja/application/abrir-turno';
import { crearCerrarCorte } from '../../electron/modules/caja/application/cerrar-corte';
import { crearCortePrevio } from '../../electron/modules/caja/application/corte';
import { crearListarCortes } from '../../electron/modules/caja/application/listar-cortes';
import { crearRegistrarMovimientoCaja } from '../../electron/modules/caja/application/registrar-movimiento-caja';
import type {
  AutorizacionesRepository,
  MovimientosCajaRepository,
  NuevoMovimientoCaja,
  TurnoCierre,
  TurnosRepository,
} from '../../electron/modules/caja/application/puertos';
import type {
  CredencialHasher,
  UsuarioRegistro,
  UsuariosRepository,
} from '../../electron/modules/usuarios/application/puertos';
import type { SesionStore } from '../../electron/modules/sesion/application/puertos';
import { crearSesionMemoria } from '../../electron/modules/sesion/infrastructure/sesion-memoria';
import type {
  CorteResumen,
  MovimientoCaja,
  Turno,
  UsuarioSesion,
} from '../../shared/types/pos-api';
import { efectivoEsperado, requiereAutorizacionCorte } from '../../shared/reglas/caja';

/** Puertos falsos: prueban las reglas de caja sin SQLite ni scrypt. */
const usuariosBase: UsuarioRegistro[] = [
  {
    id: 1,
    nombre: 'Ana',
    usuario: 'ana',
    rol: 'administrador',
    activo: true,
    credencialHash: 'hash:111111',
  },
  {
    id: 2,
    nombre: 'Luis',
    usuario: 'luis',
    rol: 'cajero',
    activo: true,
    credencialHash: 'hash:222222',
  },
  {
    id: 3,
    nombre: 'Rosa',
    usuario: 'rosa',
    rol: 'administrador',
    activo: true,
    credencialHash: 'hash:333333',
  },
];

const usuarios: UsuariosRepository = {
  contarAdministradores: () => usuariosBase.filter((u) => u.rol === 'administrador').length,
  buscarPorId: (id) => usuariosBase.find((u) => u.id === id),
  listarActivos: () => usuariosBase.filter((u) => u.activo),
  insertar: () => 0,
};

const hasher: CredencialHasher = {
  hash: async (c) => `hash:${c}`,
  verificar: async (c, h) => h === `hash:${c}`,
};

const unidad = { ejecutar: <T>(operacion: () => T): T => operacion() };

function crearEntorno() {
  let turno: Turno | undefined;
  let siguienteTurno = 1;
  let ventas = 0;
  const movs: { tipo: 'entrada' | 'retiro'; importe: number }[] = [];
  const cierres: TurnoCierre[] = [];
  const llamadasCortes: { fecha: string; usuarioId: number | null }[] = [];
  const cortesFijos: CorteResumen[] = [];
  const movimientosGuardados: NuevoMovimientoCaja[] = [];
  const autorizaciones: Parameters<AutorizacionesRepository['registrar']>[0][] = [];

  const turnos: TurnosRepository = {
    abierto: () => turno,
    insertar: (usuarioId, fondoCentavos) => {
      const nombre = usuariosBase.find((u) => u.id === usuarioId)?.nombre ?? '';
      turno = {
        id: siguienteTurno++,
        usuarioId,
        usuarioNombre: nombre,
        abiertoEn: '2026-12-27 09:00:00',
        fondoCentavos,
      };
      return turno.id;
    },
    sumarVentas: () => ventas,
    sumarDevoluciones: () => 0,
    sumarMovimientos: (_id, tipo) =>
      movs.filter((m) => m.tipo === tipo).reduce((s, m) => s + m.importe, 0),
    cerrar: (cierre) => {
      cierres.push(cierre);
      turno = undefined;
    },
    listarCortes: (fecha, usuarioId) => {
      llamadasCortes.push({ fecha, usuarioId });
      return cortesFijos;
    },
  };

  const movimientos: MovimientosCajaRepository = {
    insertar: (nuevo) => {
      movimientosGuardados.push(nuevo);
      movs.push({ tipo: nuevo.tipo, importe: nuevo.importeCentavos });
      return movimientosGuardados.length;
    },
    buscarPorId: (id) => {
      const nuevo = movimientosGuardados[id - 1];
      if (!nuevo) return undefined;
      return {
        id,
        turnoId: nuevo.turnoId,
        tipo: nuevo.tipo,
        importeCentavos: nuevo.importeCentavos,
        motivo: nuevo.motivo,
        usuarioNombre: '',
        autorizadoPorNombre: null,
        creadoEn: '',
      } satisfies MovimientoCaja;
    },
    listarPorTurno: () => [],
  };

  const autorizacionesRepo: AutorizacionesRepository = {
    registrar: (a) => autorizaciones.push(a),
  };

  return {
    turnos,
    movimientos,
    autorizaciones: autorizacionesRepo,
    autorizacionesRegistradas: autorizaciones,
    cierres,
    llamadasCortes,
    cortesFijos,
    setVentas: (total: number) => (ventas = total),
    turnoActual: () => turno,
  };
}

function sesionCon(id: number): SesionStore {
  const sesion = crearSesionMemoria();
  const usuario = usuariosBase.find((u) => u.id === id)!;
  const sesionUsuario: UsuarioSesion = { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol };
  sesion.iniciar(sesionUsuario);
  return sesion;
}

const error = (codigo: string) => expect.objectContaining({ codigo });

describe('apertura de turno (CAJ-01)', () => {
  it('abre un turno con fondo inicial', () => {
    const e = crearEntorno();
    const turno = crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(50_000);
    expect(turno).toMatchObject({ usuarioId: 2, fondoCentavos: 50_000 });
  });

  it('no abre un segundo turno y pide el corte si el turno es de otro cajero', () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(0);

    expect(() => crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(1) }).ejecutar(0)).toThrow(
      /Haz su corte antes/,
    );
    expect(() => crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(0)).toThrow(
      /Ya tienes/,
    );
  });
});

describe('movimientos de efectivo (CAJ-02, USU-03)', () => {
  function registrador(e: ReturnType<typeof crearEntorno>, sesion: SesionStore) {
    return crearRegistrarMovimientoCaja({
      turnos: e.turnos,
      movimientos: e.movimientos,
      autorizaciones: e.autorizaciones,
      usuarios,
      hasher,
      sesion,
      unidad,
    });
  }

  it('un cajero registra entradas sin PIN', async () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(0);
    const movimiento = await registrador(e, sesionCon(2)).ejecutar({
      tipo: 'entrada',
      importeCentavos: 10_000,
      motivo: 'Cambio de monedas',
      pinAdministrador: null,
    });
    expect(movimiento.id).toBe(1);
    expect(e.autorizacionesRegistradas).toHaveLength(0);
  });

  it('un cajero no retira sin PIN de administrador', async () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(0);
    await expect(
      registrador(e, sesionCon(2)).ejecutar({
        tipo: 'retiro',
        importeCentavos: 100,
        motivo: 'Pago',
        pinAdministrador: null,
      }),
    ).rejects.toMatchObject({ codigo: 'SIN_PERMISO' });
  });

  it('rechaza un PIN de administrador incorrecto y uno de cajero', async () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(0);
    const caja = registrador(e, sesionCon(2));

    await expect(
      caja.ejecutar({
        tipo: 'retiro',
        importeCentavos: 100,
        motivo: 'Pago',
        pinAdministrador: '999999',
      }),
    ).rejects.toMatchObject({ codigo: 'SIN_PERMISO' });
    await expect(
      caja.ejecutar({
        tipo: 'retiro',
        importeCentavos: 100,
        motivo: 'Pago',
        pinAdministrador: '222222',
      }),
    ).rejects.toMatchObject({ codigo: 'SIN_PERMISO' });
  });

  it('el retiro con PIN de administrador queda autorizado y registrado', async () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(0);
    await registrador(e, sesionCon(2)).ejecutar({
      tipo: 'retiro',
      importeCentavos: 2_000,
      motivo: 'Pago a proveedor',
      pinAdministrador: '333333',
    });

    expect(e.autorizacionesRegistradas).toEqual([
      expect.objectContaining({ accion: 'retiro', administradorId: 3, solicitanteId: 2 }),
    ]);
  });

  it('el administrador retira sin PIN', async () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(1) }).ejecutar(0);
    const movimiento = await registrador(e, sesionCon(1)).ejecutar({
      tipo: 'retiro',
      importeCentavos: 500,
      motivo: 'Gasto',
      pinAdministrador: null,
    });
    expect(movimiento.importeCentavos).toBe(500);
  });

  it('no registra movimientos sin turno abierto ni importes en cero', async () => {
    const e = crearEntorno();
    await expect(
      registrador(e, sesionCon(1)).ejecutar({
        tipo: 'entrada',
        importeCentavos: 100,
        motivo: 'x',
        pinAdministrador: null,
      }),
    ).rejects.toMatchObject({ codigo: 'REGLA_NEGOCIO' });

    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(1) }).ejecutar(0);
    await expect(
      registrador(e, sesionCon(1)).ejecutar({
        tipo: 'entrada',
        importeCentavos: 0,
        motivo: 'x',
        pinAdministrador: null,
      }),
    ).rejects.toMatchObject({ codigo: 'VALIDACION' });
  });
});

describe('corte de turno (CAJ-03, CAJ-04)', () => {
  it('el efectivo esperado es fondo + ventas + entradas − retiros', () => {
    expect(
      efectivoEsperado({
        fondoCentavos: 50_000,
        ventasCentavos: 120_000,
        entradasCentavos: 10_000,
        retirosCentavos: 25_000,
        devolucionesCentavos: 0,
      }),
    ).toBe(155_000);
  });

  it('la vista previa calcula el esperado del turno abierto', () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(50_000);
    e.setVentas(120_000);

    const previo = crearCortePrevio({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar();
    expect(previo.esperadoCentavos).toBe(170_000);
  });

  it('la tolerancia es de $50: el límite se acepta y un centavo más requiere autorización', () => {
    expect(requiereAutorizacionCorte(5_000)).toBe(false);
    expect(requiereAutorizacionCorte(-5_000)).toBe(false);
    expect(requiereAutorizacionCorte(5_001)).toBe(true);
    expect(requiereAutorizacionCorte(-5_001)).toBe(true);
  });

  async function cerrar(
    e: ReturnType<typeof crearEntorno>,
    sesion: SesionStore,
    contado: number,
    pin: string | null,
  ) {
    return crearCerrarCorte({
      turnos: e.turnos,
      autorizaciones: e.autorizaciones,
      usuarios,
      hasher,
      sesion,
      unidad,
    }).ejecutar({ contadoCentavos: contado, pinAdministrador: pin });
  }

  it('un cajero cierra sin PIN si la diferencia está dentro de la tolerancia', async () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(50_000);
    e.setVentas(100_000);

    const cierre = await cerrar(e, sesionCon(2), 150_000 + 5_000, null);
    expect(cierre).toMatchObject({
      esperadoCentavos: 150_000,
      diferenciaCentavos: 5_000,
      autorizadoPorNombre: null,
    });
    expect(e.turnoActual()).toBeUndefined();
  });

  it('un cajero no cierra con diferencia mayor a $50 sin PIN de administrador', async () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(50_000);
    await expect(cerrar(e, sesionCon(2), 44_999, null)).rejects.toMatchObject({
      codigo: 'SIN_PERMISO',
    });
    expect(e.turnoActual()).toBeDefined();
  });

  it('con PIN de administrador el faltante se cierra y queda autorizado', async () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar(50_000);
    const cierre = await cerrar(e, sesionCon(2), 40_000, '111111');

    expect(cierre).toMatchObject({ diferenciaCentavos: -10_000, autorizadoPorNombre: 'Ana' });
    expect(e.autorizacionesRegistradas).toEqual([
      expect.objectContaining({ accion: 'corte_diferencia', administradorId: 1, solicitanteId: 2 }),
    ]);
  });

  it('un administrador cierra una diferencia grande y se registra como autorizador', async () => {
    const e = crearEntorno();
    crearAbrirTurno({ turnos: e.turnos, sesion: sesionCon(1) }).ejecutar(50_000);
    const cierre = await cerrar(e, sesionCon(1), 90_000, null);
    expect(cierre).toMatchObject({ diferenciaCentavos: 40_000, autorizadoPorNombre: 'Ana' });
  });

  it('no cierra sin turno abierto', async () => {
    const e = crearEntorno();
    await expect(cerrar(e, sesionCon(1), 0, null)).rejects.toMatchObject({
      codigo: 'REGLA_NEGOCIO',
    });
  });
});

describe('cortes del día (CAJ-05)', () => {
  it('el administrador consulta todos los cortes de la fecha', () => {
    const e = crearEntorno();
    crearListarCortes({ turnos: e.turnos, sesion: sesionCon(1) }).ejecutar('2026-12-27');
    expect(e.llamadasCortes).toEqual([{ fecha: '2026-12-27', usuarioId: null }]);
  });

  it('el cajero solo consulta los cortes de sus turnos', () => {
    const e = crearEntorno();
    crearListarCortes({ turnos: e.turnos, sesion: sesionCon(2) }).ejecutar('2026-12-27');
    expect(e.llamadasCortes).toEqual([{ fecha: '2026-12-27', usuarioId: 2 }]);
  });

  it('rechaza una fecha mal formada', () => {
    const e = crearEntorno();
    expect(() =>
      crearListarCortes({ turnos: e.turnos, sesion: sesionCon(1) }).ejecutar('27/12/2026'),
    ).toThrow(AplicacionError);
  });
});
