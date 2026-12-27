import { describe, expect, it } from 'vitest';
import { AplicacionError } from '../../electron/modules/comun/errores';
import { crearActualizarProducto } from '../../electron/modules/productos/application/actualizar-producto';
import { crearCambiarActivoProducto } from '../../electron/modules/productos/application/cambiar-activo-producto';
import { crearCrearProducto } from '../../electron/modules/productos/application/crear-producto';
import {
  crearCrearDepartamento,
  crearListarDepartamentos,
} from '../../electron/modules/productos/application/departamentos';
import { crearListarProductos } from '../../electron/modules/productos/application/listar-productos';
import type {
  DepartamentosRepository,
  NuevoProductoRegistro,
  ProductosRepository,
} from '../../electron/modules/productos/application/puertos';
import { crearRegistrarMovimiento } from '../../electron/modules/inventario/application/registrar-movimiento';
import { crearListarMovimientos } from '../../electron/modules/inventario/application/listar-movimientos';
import type {
  InventarioRepository,
  NuevoMovimientoRegistro,
} from '../../electron/modules/inventario/application/puertos';
import { crearSesionMemoria } from '../../electron/modules/sesion/infrastructure/sesion-memoria';
import type { SesionStore } from '../../electron/modules/sesion/application/puertos';
import type { MovimientoInventario, Producto } from '../../shared/types/pos-api';
import { fechaCaducidadValida, microsAPesos, pesosAMicros } from '../../shared/reglas/producto';

/** Puertos falsos en memoria: prueban las reglas sin SQLite ni Electron. */
function crearProductosFalsos(): ProductosRepository {
  const filas: Producto[] = [];
  let siguiente = 1;
  const departamentoDe = (id: number | null) =>
    id === null ? null : id === 1 ? 'Abarrotes' : null;

  const porId = (id: number) => filas.find((p) => p.id === id);
  const reemplazar = (id: number, cambios: Partial<Producto>) => {
    const indice = filas.findIndex((p) => p.id === id);
    filas[indice] = { ...filas[indice]!, ...cambios };
  };

  return {
    listar: (filtro) =>
      filas.filter(
        (p) =>
          (filtro.incluirInactivos || p.activo) &&
          (!filtro.texto ||
            p.nombre.toLowerCase().includes(filtro.texto.toLowerCase()) ||
            p.codigo === filtro.texto),
      ),
    buscarPorId: porId,
    buscarPorCodigo: (codigo) => filas.find((p) => p.codigo === codigo),
    insertar: (nuevo: NuevoProductoRegistro) => {
      const id = siguiente++;
      const codigoInterno = nuevo.codigo === null;
      filas.push({
        id,
        codigo: nuevo.codigo ?? `INT-${id}`,
        codigoInterno,
        nombre: nuevo.nombre,
        departamentoId: nuevo.departamentoId,
        departamentoNombre: departamentoDe(nuevo.departamentoId),
        costoMicros: nuevo.costoMicros,
        precioCentavos: nuevo.precioCentavos,
        unidad: nuevo.unidad,
        existencia: nuevo.existencia,
        caducaEn: nuevo.caducaEn,
        activo: true,
      });
      return id;
    },
    actualizar: (id, cambios) =>
      reemplazar(id, { ...cambios, departamentoNombre: departamentoDe(cambios.departamentoId) }),
    cambiarActivo: (id, activo) => reemplazar(id, { activo }),
    fijarExistencia: (id, existencia, caducaEn) => reemplazar(id, { existencia, caducaEn }),
  };
}

function crearDepartamentosFalsos(): DepartamentosRepository {
  const filas = [{ id: 1, nombre: 'Abarrotes' }];
  return {
    listar: () => filas,
    existe: (id) => filas.some((d) => d.id === id),
    buscarPorNombre: (nombre) => filas.find((d) => d.nombre.toLowerCase() === nombre.toLowerCase()),
    insertar: (nombre) => {
      filas.push({ id: filas.length + 1, nombre });
      return filas.length;
    },
  };
}

function crearInventarioFalso(): InventarioRepository & { movimientos: MovimientoInventario[] } {
  const movimientos: MovimientoInventario[] = [];
  return {
    movimientos,
    insertarMovimiento: (nuevo: NuevoMovimientoRegistro) => {
      movimientos.push({
        id: movimientos.length + 1,
        productoId: nuevo.productoId,
        tipo: nuevo.tipo,
        cantidad: nuevo.cantidad,
        existenciaResultante: nuevo.existenciaResultante,
        motivo: nuevo.motivo,
        caducaEn: nuevo.caducaEn,
        usuarioNombre: 'Ernesto',
        creadoEn: '2026-12-27 10:00:00',
      });
      return movimientos.length;
    },
    listarPorProducto: (productoId) =>
      movimientos.filter((m) => m.productoId === productoId).reverse(),
  };
}

const unidadDirecta = { ejecutar: <T>(operacion: () => T): T => operacion() };

function sesionCon(rol: 'administrador' | 'cajero'): SesionStore {
  const sesion = crearSesionMemoria();
  sesion.iniciar({ id: rol === 'administrador' ? 1 : 2, nombre: 'Ernesto', rol });
  return sesion;
}

function entornoAdmin() {
  const productos = crearProductosFalsos();
  const departamentos = crearDepartamentosFalsos();
  const inventario = crearInventarioFalso();
  const sesion = sesionCon('administrador');
  const crear = crearCrearProducto({
    productos,
    departamentos,
    inventario,
    sesion,
    unidad: unidadDirecta,
  });
  const actualizar = crearActualizarProducto({ productos, departamentos, sesion });
  const registrar = crearRegistrarMovimiento({
    productos,
    inventario,
    sesion,
    unidad: unidadDirecta,
  });
  return { productos, departamentos, inventario, sesion, crear, actualizar, registrar };
}

const datosBase = {
  codigo: '7501000000011',
  nombre: 'Frijol negro',
  departamentoId: 1,
  costo: 32.5,
  precioCentavos: 4500,
  unidad: 'g' as const,
  caducaEn: null,
};

const error = (codigo: string) => expect.objectContaining({ codigo }) as unknown as AplicacionError;

describe('productos', () => {
  it('da de alta un producto con costo en micros y existencia inicial registrada como alta', () => {
    const { crear, inventario } = entornoAdmin();

    const producto = crear.ejecutar({
      ...datosBase,
      existenciaInicial: 2000,
      caducaEn: '2027-03-01',
    });

    expect(producto).toMatchObject({
      codigo: '7501000000011',
      existencia: 2000,
      caducaEn: '2027-03-01',
      activo: true,
    });
    expect(producto.costoMicros).toBe(32_500_000);
    expect(inventario.movimientos).toEqual([
      expect.objectContaining({
        tipo: 'alta',
        cantidad: 2000,
        existenciaResultante: 2000,
        motivo: 'Existencia inicial',
      }),
    ]);
  });

  it('asigna un código interno cuando el producto no tiene código de barras', () => {
    const { crear } = entornoAdmin();

    const producto = crear.ejecutar({ ...datosBase, codigo: null, existenciaInicial: 0 });

    expect(producto.codigo).toBe('INT-1');
    expect(producto.codigoInterno).toBe(true);
  });

  it('sin existencia inicial no genera movimiento y descarta la caducidad', () => {
    const { crear, inventario } = entornoAdmin();

    const producto = crear.ejecutar({ ...datosBase, existenciaInicial: 0, caducaEn: '2027-03-01' });

    expect(producto.caducaEn).toBeNull();
    expect(inventario.movimientos).toHaveLength(0);
  });

  it('impide códigos duplicados', () => {
    const { crear } = entornoAdmin();
    crear.ejecutar({ ...datosBase, existenciaInicial: 0 });

    expect(() => crear.ejecutar({ ...datosBase, existenciaInicial: 0 })).toThrow(
      expect.objectContaining({ codigo: 'REGLA_NEGOCIO' }),
    );
  });

  it('rechaza un departamento que no existe', () => {
    const { crear } = entornoAdmin();

    expect(() =>
      crear.ejecutar({ ...datosBase, departamentoId: 99, existenciaInicial: 0 }),
    ).toThrow(AplicacionError);
  });

  it('un cajero no puede dar de alta ni editar productos', () => {
    const productos = crearProductosFalsos();
    const departamentos = crearDepartamentosFalsos();
    const inventario = crearInventarioFalso();
    const sesion = sesionCon('cajero');

    expect(() =>
      crearCrearProducto({
        productos,
        departamentos,
        inventario,
        sesion,
        unidad: unidadDirecta,
      }).ejecutar({
        ...datosBase,
        existenciaInicial: 0,
      }),
    ).toThrow(error('SIN_PERMISO'));
  });

  it('no permite cambiar la unidad de un producto con existencias', () => {
    const { crear, actualizar } = entornoAdmin();
    const producto = crear.ejecutar({ ...datosBase, existenciaInicial: 500 });

    expect(() => actualizar.ejecutar(producto.id, { ...datosBase, unidad: 'ml' })).toThrow(
      expect.objectContaining({ codigo: 'REGLA_NEGOCIO' }),
    );
  });

  it('conserva el código interno al editar sin código nuevo, y lo pierde al capturar uno', () => {
    const { crear, actualizar } = entornoAdmin();
    const producto = crear.ejecutar({ ...datosBase, codigo: null, existenciaInicial: 0 });

    const sinCambio = actualizar.ejecutar(producto.id, {
      ...datosBase,
      codigo: null,
      nombre: 'Frijol',
    });
    expect(sinCambio).toMatchObject({ codigo: 'INT-1', codigoInterno: true, nombre: 'Frijol' });

    const conCodigo = actualizar.ejecutar(producto.id, { ...datosBase, codigo: '750123' });
    expect(conCodigo).toMatchObject({ codigo: '750123', codigoInterno: false });
  });

  it('desactiva un producto sin borrarlo y lo excluye de la búsqueda normal', () => {
    const productos = crearProductosFalsos();
    const departamentos = crearDepartamentosFalsos();
    const inventario = crearInventarioFalso();
    const sesion = sesionCon('administrador');
    const crear = crearCrearProducto({
      productos,
      departamentos,
      inventario,
      sesion,
      unidad: unidadDirecta,
    });
    const producto = crear.ejecutar({ ...datosBase, existenciaInicial: 0 });

    const desactivado = crearCambiarActivoProducto({ productos, sesion }).ejecutar(
      producto.id,
      false,
    );
    const buscar = crearListarProductos({ productos, sesion });

    expect(desactivado.activo).toBe(false);
    expect(buscar.ejecutar({})).toHaveLength(0);
    expect(buscar.ejecutar({ incluirInactivos: true })).toHaveLength(1);
  });

  it('busca por nombre sin distinguir mayúsculas', () => {
    const { crear, productos, sesion } = entornoAdmin();
    crear.ejecutar({ ...datosBase, existenciaInicial: 0 });

    expect(crearListarProductos({ productos, sesion }).ejecutar({ texto: 'FRIJOL' })).toHaveLength(
      1,
    );
  });

  it('crea departamentos sin repetir nombre', () => {
    const departamentos = crearDepartamentosFalsos();
    const sesion = sesionCon('administrador');
    const crear = crearCrearDepartamento({ departamentos, sesion });

    crear.ejecutar('Lácteos');
    expect(() => crear.ejecutar('LÁCTEOS')).toThrow(
      expect.objectContaining({ codigo: 'REGLA_NEGOCIO' }),
    );
    expect(crearListarDepartamentos({ departamentos, sesion }).ejecutar()).toHaveLength(2);
  });
});

describe('inventario', () => {
  it('una entrada suma existencia y conserva la fecha más próxima a vencer', () => {
    const { crear, registrar, inventario } = entornoAdmin();
    const producto = crear.ejecutar({
      ...datosBase,
      existenciaInicial: 1000,
      caducaEn: '2027-06-01',
    });

    const conFecha = registrar.ejecutar({
      productoId: producto.id,
      tipo: 'entrada',
      cantidad: 500,
      motivo: 'Compra',
      caducaEn: '2027-02-01',
    });
    expect(conFecha).toMatchObject({ existencia: 1500, caducaEn: '2027-02-01' });

    const posterior = registrar.ejecutar({
      productoId: producto.id,
      tipo: 'entrada',
      cantidad: 200,
      motivo: 'Compra',
      caducaEn: '2027-09-01',
    });
    expect(posterior).toMatchObject({ existencia: 1700, caducaEn: '2027-02-01' });
    expect(inventario.movimientos.at(-1)).toMatchObject({
      tipo: 'entrada',
      existenciaResultante: 1700,
    });
  });

  it('un ajuste resta existencia pero no puede dejarla negativa', () => {
    const { crear, registrar } = entornoAdmin();
    const producto = crear.ejecutar({ ...datosBase, existenciaInicial: 300 });

    const ajustado = registrar.ejecutar({
      productoId: producto.id,
      tipo: 'ajuste',
      cantidad: -100,
      motivo: 'Merma',
      caducaEn: null,
    });
    expect(ajustado.existencia).toBe(200);

    expect(() =>
      registrar.ejecutar({
        productoId: producto.id,
        tipo: 'ajuste',
        cantidad: -201,
        motivo: 'Merma',
        caducaEn: null,
      }),
    ).toThrow(expect.objectContaining({ codigo: 'REGLA_NEGOCIO' }));
  });

  it('la existencia vuelve a cero sin fecha de caducidad', () => {
    const { crear, registrar } = entornoAdmin();
    const producto = crear.ejecutar({
      ...datosBase,
      existenciaInicial: 300,
      caducaEn: '2027-02-01',
    });

    const agotado = registrar.ejecutar({
      productoId: producto.id,
      tipo: 'ajuste',
      cantidad: -300,
      motivo: 'Caducó',
      caducaEn: null,
    });
    expect(agotado).toMatchObject({ existencia: 0, caducaEn: null });
  });

  it('rechaza entradas que no suman y ajustes en cero', () => {
    const { crear, registrar } = entornoAdmin();
    const producto = crear.ejecutar({ ...datosBase, existenciaInicial: 0 });

    expect(() =>
      registrar.ejecutar({
        productoId: producto.id,
        tipo: 'entrada',
        cantidad: -5,
        motivo: 'X',
        caducaEn: null,
      }),
    ).toThrow(expect.objectContaining({ codigo: 'VALIDACION' }));
    expect(() =>
      registrar.ejecutar({
        productoId: producto.id,
        tipo: 'ajuste',
        cantidad: 0,
        motivo: 'X',
        caducaEn: null,
      }),
    ).toThrow(expect.objectContaining({ codigo: 'VALIDACION' }));
  });

  it('no registra movimientos en productos desactivados', () => {
    const { crear, registrar, productos, sesion } = entornoAdmin();
    const producto = crear.ejecutar({ ...datosBase, existenciaInicial: 0 });
    crearCambiarActivoProducto({ productos, sesion }).ejecutar(producto.id, false);

    expect(() =>
      registrar.ejecutar({
        productoId: producto.id,
        tipo: 'entrada',
        cantidad: 10,
        motivo: 'X',
        caducaEn: null,
      }),
    ).toThrow(expect.objectContaining({ codigo: 'REGLA_NEGOCIO' }));
  });

  it('el historial lo puede leer un cajero, del más reciente al más antiguo', () => {
    const { crear, registrar, productos, inventario } = entornoAdmin();
    const producto = crear.ejecutar({ ...datosBase, existenciaInicial: 100 });
    registrar.ejecutar({
      productoId: producto.id,
      tipo: 'entrada',
      cantidad: 50,
      motivo: 'Compra',
      caducaEn: null,
    });

    const historial = crearListarMovimientos({
      productos,
      inventario,
      sesion: sesionCon('cajero'),
    });
    const movimientos = historial.ejecutar(producto.id);

    expect(movimientos.map((m) => m.tipo)).toEqual(['entrada', 'alta']);
  });
});

describe('reglas de cálculo', () => {
  it('convierte pesos a micros sin perder los decimales del costo', () => {
    expect(pesosAMicros(32.5)).toBe(32_500_000);
    expect(pesosAMicros(0.123456)).toBe(123_456);
    expect(microsAPesos(123_456)).toBeCloseTo(0.123456, 6);
  });

  it('valida fechas de caducidad reales', () => {
    expect(fechaCaducidadValida('2027-02-28')).toBe(true);
    expect(fechaCaducidadValida('2027-02-29')).toBe(false);
    expect(fechaCaducidadValida('2028-02-29')).toBe(true);
    expect(fechaCaducidadValida('27-02-01')).toBe(false);
  });
});
