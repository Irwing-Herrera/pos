import { describe, expect, it } from 'vitest';
import { AplicacionError } from '../../electron/modules/comun/errores';
import { crearCrearVenta } from '../../electron/modules/ventas/application/crear-venta';
import { crearCancelarVenta } from '../../electron/modules/ventas/application/cancelar-venta';
import {
  crearListarVentas,
  crearObtenerVenta,
} from '../../electron/modules/ventas/application/consultar-ventas';
import type {
  LineaVentaRegistro,
  NuevaVentaRegistro,
  VentaCabecera,
  VentasRepository,
} from '../../electron/modules/ventas/application/puertos';
import type { ProductosRepository } from '../../electron/modules/productos/application/puertos';
import type {
  InventarioRepository,
  NuevoMovimientoRegistro,
} from '../../electron/modules/inventario/application/puertos';
import type {
  AutorizacionesRepository,
  TurnosRepository,
} from '../../electron/modules/caja/application/puertos';
import type {
  CredencialHasher,
  UsuarioRegistro,
  UsuariosRepository,
} from '../../electron/modules/usuarios/application/puertos';
import { crearSesionMemoria } from '../../electron/modules/sesion/infrastructure/sesion-memoria';
import type { SesionStore } from '../../electron/modules/sesion/application/puertos';
import type { Producto, Turno } from '../../shared/types/pos-api';
import { cantidadPorImporte, importePorCantidad, sumarImportes } from '../../shared/reglas/venta';

const unidad = { ejecutar: <T>(operacion: () => T): T => operacion() };

const usuarios: UsuarioRegistro[] = [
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
    nombre: 'Eva',
    usuario: 'eva',
    rol: 'cajero',
    activo: true,
    credencialHash: 'hash:333333',
  },
];
const usuariosRepo: UsuariosRepository = {
  contarAdministradores: () => 1,
  buscarPorId: (id) => usuarios.find((u) => u.id === id),
  listarActivos: () => usuarios,
  insertar: () => 0,
};
const hasher: CredencialHasher = {
  hash: async (c) => `hash:${c}`,
  verificar: async (c, h) => h === `hash:${c}`,
};

function producto(partial: Partial<Producto> & Pick<Producto, 'id' | 'nombre'>): Producto {
  return {
    codigo: `C${partial.id}`,
    codigoInterno: false,
    departamentoId: null,
    departamentoNombre: null,
    costoMicros: 20_000_000,
    precioCentavos: 4_000,
    unidad: 'g',
    existencia: 5_000,
    caducaEn: null,
    activo: true,
    ...partial,
  };
}

function entorno(usuarioActivo: 1 | 2 | 3 = 2) {
  const productosMapa = new Map<number, Producto>([
    [1, producto({ id: 1, nombre: 'Frijol' })],
    [
      2,
      producto({ id: 2, nombre: 'Aceite', unidad: 'ml', precioCentavos: 6_000, existencia: 1_000 }),
    ],
    [3, producto({ id: 3, nombre: 'Sin precio', precioCentavos: 0 })],
    [4, producto({ id: 4, nombre: 'Inactivo', activo: false })],
  ]);
  const productos: ProductosRepository = {
    listar: () => [...productosMapa.values()],
    buscarPorId: (id) => productosMapa.get(id),
    buscarPorCodigo: () => undefined,
    insertar: () => 0,
    actualizar: () => undefined,
    cambiarActivo: () => undefined,
    fijarExistencia: (id, existencia, caducaEn) => {
      productosMapa.set(id, { ...productosMapa.get(id)!, existencia, caducaEn });
    },
  };

  let turno: Turno | undefined = {
    id: 10,
    usuarioId: 2,
    usuarioNombre: 'Luis',
    abiertoEn: '',
    fondoCentavos: 0,
  };
  const turnos: TurnosRepository = {
    abierto: () => turno,
    insertar: () => 0,
    sumarVentas: () => 0,
    sumarDevoluciones: () => 0,
    sumarMovimientos: () => 0,
    cerrar: () => undefined,
    listarCortes: () => [],
  };

  const movimientos: NuevoMovimientoRegistro[] = [];
  const inventario: InventarioRepository = {
    insertarMovimiento: (m) => {
      movimientos.push(m);
      return movimientos.length;
    },
    listarPorProducto: () => [],
  };

  const ventasMapa: { cabecera: VentaCabecera; lineas: LineaVentaRegistro[] }[] = [];
  let folioSiguiente = 1;
  const ventas: VentasRepository = {
    siguienteFolio: () => folioSiguiente,
    guardar: (nueva: NuevaVentaRegistro) => {
      const id = ventasMapa.length + 1;
      const usuario = usuarios.find((u) => u.id === nueva.usuarioId)!;
      ventasMapa.push({
        cabecera: {
          id,
          folio: nueva.folio,
          turnoId: nueva.turnoId,
          usuarioId: nueva.usuarioId,
          usuarioNombre: usuario.nombre,
          creadoEn: '2026-12-27 10:00:00',
          totalCentavos: nueva.totalCentavos,
          recibidoCentavos: nueva.recibidoCentavos,
          cambioCentavos: nueva.cambioCentavos,
          estado: 'abierta',
          motivoCancelacion: null,
        },
        lineas: [...nueva.lineas],
      });
      folioSiguiente++;
      return id;
    },
    listar: (filtro) =>
      ventasMapa
        .map((v) => v.cabecera)
        .filter(
          (v) =>
            (filtro.usuarioId === undefined || v.usuarioId === filtro.usuarioId) &&
            (filtro.folio === undefined || v.folio === filtro.folio),
        ),
    buscarPorId: (id) => ventasMapa.find((v) => v.cabecera.id === id)?.cabecera,
    lineas: (id) => ventasMapa.find((v) => v.cabecera.id === id)?.lineas ?? [],
    marcarCancelada: (id, cancelacion) => {
      const venta = ventasMapa.find((v) => v.cabecera.id === id)!;
      venta.cabecera = {
        ...venta.cabecera,
        estado: 'cancelada',
        motivoCancelacion: cancelacion.motivo,
      };
    },
  };

  const autorizaciones: Parameters<AutorizacionesRepository['registrar']>[0][] = [];
  const sesion: SesionStore = crearSesionMemoria();
  const usuario = usuarios.find((u) => u.id === usuarioActivo)!;
  sesion.iniciar({ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol });

  return {
    productos,
    productosMapa,
    inventario,
    movimientos,
    ventas,
    ventasMapa,
    autorizaciones: {
      registrar: (a: Parameters<AutorizacionesRepository['registrar']>[0]) =>
        autorizaciones.push(a),
    } as AutorizacionesRepository,
    autorizacionesRegistradas: autorizaciones,
    turnos,
    sesion,
    cerrarTurno: () => (turno = undefined),
    crear: () => crearCrearVenta({ ventas, productos, inventario, turnos, sesion, unidad }),
    cancelar: () =>
      crearCancelarVenta({
        ventas,
        turnos,
        productos,
        inventario,
        autorizaciones: { registrar: (a) => autorizaciones.push(a) },
        usuarios: usuariosRepo,
        hasher,
        sesion,
        unidad,
      }),
    listar: () => crearListarVentas({ ventas, turnos, sesion }),
    obtener: () => crearObtenerVenta({ ventas, turnos, sesion }),
  };
}

const error = (codigo: string) => expect.objectContaining({ codigo });

describe('precio a granel (VEN-04)', () => {
  it('calcula el importe por kilo y el importe inverso con redondeo a centavos', () => {
    // Frijol a $40 el kilo: 250 g son $10
    expect(importePorCantidad(4_000, 250)).toBe(1_000);
    // $10 a $40 el kilo son 250 g
    expect(cantidadPorImporte(4_000, 1_000)).toBe(250);
    expect(importePorCantidad(3_333, 1)).toBe(3);
    expect(sumarImportes([1_000, 250, 5])).toBe(1_255);
  });
});

describe('cobro (COB-01, COB-02)', () => {
  it('cobra por cantidad y por importe, calcula el cambio y asigna folio', async () => {
    const e = entorno();
    const venta = e.crear().ejecutar({
      lineas: [
        { productoId: 1, cantidad: 250, importeCentavos: null },
        { productoId: 2, cantidad: null, importeCentavos: 3_000 },
      ],
      recibidoCentavos: 10_000,
    });

    expect(venta).toEqual({
      id: 1,
      folio: 1,
      totalCentavos: 4_000,
      recibidoCentavos: 10_000,
      cambioCentavos: 6_000,
    });
    expect(e.ventasMapa[0]!.lineas.map((l) => [l.cantidad, l.importeCentavos])).toEqual([
      [250, 1_000],
      [500, 3_000],
    ]);
  });

  it('el folio es consecutivo entre ventas', () => {
    const e = entorno();
    const cobrar = e.crear();
    const primera = cobrar.ejecutar({
      lineas: [{ productoId: 1, cantidad: 100, importeCentavos: null }],
      recibidoCentavos: 1_000,
    });
    const segunda = cobrar.ejecutar({
      lineas: [{ productoId: 1, cantidad: 100, importeCentavos: null }],
      recibidoCentavos: 1_000,
    });
    expect([primera.folio, segunda.folio]).toEqual([1, 2]);
  });

  it('no cierra con un pago menor al total', () => {
    const e = entorno();
    expect(() =>
      e.crear().ejecutar({
        lineas: [{ productoId: 1, cantidad: 1_000, importeCentavos: null }],
        recibidoCentavos: 3_999,
      }),
    ).toThrow(error('REGLA_NEGOCIO'));
  });

  it('descuenta existencias y registra el movimiento de venta', () => {
    const e = entorno();
    e.crear().ejecutar({
      lineas: [{ productoId: 1, cantidad: 1_000, importeCentavos: null }],
      recibidoCentavos: 4_000,
    });

    expect(e.productosMapa.get(1)!.existencia).toBe(4_000);
    expect(e.movimientos[0]).toMatchObject({
      tipo: 'venta',
      cantidad: -1_000,
      existenciaResultante: 4_000,
    });
  });

  it('un producto repetido se valida por su suma de existencias', () => {
    const e = entorno();
    e.productosMapa.set(2, { ...e.productosMapa.get(2)!, existencia: 500 });
    expect(() =>
      e.crear().ejecutar({
        lineas: [
          { productoId: 2, cantidad: 300, importeCentavos: null },
          { productoId: 2, cantidad: 300, importeCentavos: null },
        ],
        recibidoCentavos: 100_000,
      }),
    ).toThrow(/No hay existencia suficiente de Aceite/);
  });

  it('nunca deja existencias negativas', () => {
    const e = entorno();
    expect(() =>
      e.crear().ejecutar({
        lineas: [{ productoId: 2, cantidad: 1_001, importeCentavos: null }],
        recibidoCentavos: 100_000,
      }),
    ).toThrow(error('REGLA_NEGOCIO'));
    expect(e.ventasMapa).toHaveLength(0);
  });

  it('rechaza productos desactivados, sin precio, y líneas con cantidad e importe a la vez', () => {
    const e = entorno();
    const cobrar = e.crear();
    expect(() =>
      cobrar.ejecutar({
        lineas: [{ productoId: 4, cantidad: 100, importeCentavos: null }],
        recibidoCentavos: 999,
      }),
    ).toThrow(error('REGLA_NEGOCIO'));
    expect(() =>
      cobrar.ejecutar({
        lineas: [{ productoId: 3, cantidad: 100, importeCentavos: null }],
        recibidoCentavos: 999,
      }),
    ).toThrow(/no tiene precio/);
    expect(() =>
      cobrar.ejecutar({
        lineas: [{ productoId: 1, cantidad: 100, importeCentavos: 500 }],
        recibidoCentavos: 999,
      }),
    ).toThrow(error('VALIDACION'));
  });

  it('no cobra sin turno abierto', () => {
    const e = entorno();
    e.cerrarTurno();
    expect(() =>
      e.crear().ejecutar({
        lineas: [{ productoId: 1, cantidad: 100, importeCentavos: null }],
        recibidoCentavos: 999,
      }),
    ).toThrow(error('REGLA_NEGOCIO'));
  });
});

describe('cancelación (VEN-06)', () => {
  function vendido(e: ReturnType<typeof entorno>) {
    return e.crear().ejecutar({
      lineas: [{ productoId: 1, cantidad: 1_000, importeCentavos: null }],
      recibidoCentavos: 10_000,
    });
  }

  it('el cajero cancela con PIN de administrador: marca la venta, regresa existencias y registra la autorización', async () => {
    const e = entorno(2);
    const venta = vendido(e);

    const cancelada = await e
      .cancelar()
      .ejecutar({ id: venta.id, motivo: 'Cliente se arrepintió', pinAdministrador: '111111' });

    expect(cancelada).toMatchObject({
      estado: 'cancelada',
      cancelable: false,
      motivoCancelacion: 'Cliente se arrepintió',
    });
    expect(e.productosMapa.get(1)!.existencia).toBe(5_000);
    expect(e.movimientos.at(-1)).toMatchObject({ tipo: 'cancelacion', cantidad: 1_000 });
    expect(e.autorizacionesRegistradas).toEqual([
      expect.objectContaining({ accion: 'cancelacion', administradorId: 1, solicitanteId: 2 }),
    ]);
  });

  it('el cajero no cancela sin PIN ni con PIN de cajero', async () => {
    const e = entorno(2);
    const venta = vendido(e);
    await expect(
      e.cancelar().ejecutar({ id: venta.id, motivo: 'Error', pinAdministrador: null }),
    ).rejects.toMatchObject({ codigo: 'SIN_PERMISO' });
    await expect(
      e.cancelar().ejecutar({ id: venta.id, motivo: 'Error', pinAdministrador: '333333' }),
    ).rejects.toMatchObject({ codigo: 'SIN_PERMISO' });
    expect(e.ventasMapa[0]!.cabecera.estado).toBe('abierta');
  });

  it('el administrador cancela sin PIN y se autoriza a sí mismo', async () => {
    const e = entorno(1);
    const venta = vendido(e);
    await e
      .cancelar()
      .ejecutar({ id: venta.id, motivo: 'Cobro duplicado', pinAdministrador: null });
    expect(e.autorizacionesRegistradas[0]).toMatchObject({ administradorId: 1, solicitanteId: 1 });
  });

  it('no cancela ventas de turnos cerrados ni ya canceladas, y exige motivo', async () => {
    const e = entorno(1);
    const venta = vendido(e);
    await expect(
      e.cancelar().ejecutar({ id: venta.id, motivo: 'a', pinAdministrador: null }),
    ).rejects.toMatchObject({ codigo: 'VALIDACION' });

    await e
      .cancelar()
      .ejecutar({ id: venta.id, motivo: 'Error de captura', pinAdministrador: null });
    await expect(
      e.cancelar().ejecutar({ id: venta.id, motivo: 'Otra vez', pinAdministrador: null }),
    ).rejects.toMatchObject({ codigo: 'REGLA_NEGOCIO' });

    const otra = vendido(e);
    e.cerrarTurno();
    await expect(
      e.cancelar().ejecutar({ id: otra.id, motivo: 'Turno cerrado', pinAdministrador: null }),
    ).rejects.toMatchObject({ codigo: 'REGLA_NEGOCIO' });
  });

  it('un cajero no puede cancelar ventas de otro cajero', async () => {
    const admin = entorno(1);
    const venta = vendido(admin);
    // Otro cajero (Eva) intenta cancelar la venta de Luis en el mismo turno
    admin.sesion.iniciar({ id: 3, nombre: 'Eva', rol: 'cajero' });
    await expect(
      admin.cancelar().ejecutar({ id: venta.id, motivo: 'Mía', pinAdministrador: '111111' }),
    ).rejects.toMatchObject({
      codigo: 'REGLA_NEGOCIO',
    });
  });
});

describe('historial y visibilidad (VEN-05 y permisos del cajero)', () => {
  it('el cajero solo ve sus ventas; el administrador, todas', () => {
    const e = entorno(2);
    e.crear().ejecutar({
      lineas: [{ productoId: 1, cantidad: 100, importeCentavos: null }],
      recibidoCentavos: 999,
    });
    e.sesion.iniciar({ id: 3, nombre: 'Eva', rol: 'cajero' });
    e.crear().ejecutar({
      lineas: [{ productoId: 1, cantidad: 100, importeCentavos: null }],
      recibidoCentavos: 999,
    });

    // Eva (cajera) solo ve su venta
    expect(e.listar().ejecutar({})).toHaveLength(1);
    e.sesion.iniciar({ id: 1, nombre: 'Ana', rol: 'administrador' });
    expect(e.listar().ejecutar({})).toHaveLength(2);
  });

  it('marca como cancelable solo las ventas abiertas del turno abierto', async () => {
    const e = entorno(1);
    const venta = e.crear().ejecutar({
      lineas: [{ productoId: 1, cantidad: 100, importeCentavos: null }],
      recibidoCentavos: 999,
    });
    expect(e.listar().ejecutar({})[0]!.cancelable).toBe(true);
    await e.cancelar().ejecutar({ id: venta.id, motivo: 'Error', pinAdministrador: null });
    expect(e.listar().ejecutar({})[0]!.cancelable).toBe(false);
  });

  it('un cajero no abre el detalle de una venta ajena', () => {
    const e = entorno(2);
    const venta = e.crear().ejecutar({
      lineas: [{ productoId: 1, cantidad: 100, importeCentavos: null }],
      recibidoCentavos: 999,
    });
    e.sesion.iniciar({ id: 3, nombre: 'Eva', rol: 'cajero' });
    expect(() => e.obtener().ejecutar(venta.id)).toThrow(error('REGLA_NEGOCIO'));
  });
});
