import { describe, expect, it } from 'vitest';
import {
  archivosAEliminar,
  debeRespaldarAutomatico,
  evaluarAlerta,
  nombreRespaldo,
  RESPALDOS_A_CONSERVAR,
} from '../../shared/reglas/respaldos';
import { AplicacionError } from '../../electron/modules/comun/errores';
import { crearRespaldar } from '../../electron/modules/respaldos/application/respaldar';
import { crearRespaldosAdmin } from '../../electron/modules/respaldos/application/respaldos-admin';
import type {
  ArchivosRespaldo,
  CopiaSqlite,
  InspeccionBase,
  MarcadorRestauracion,
  NuevoRegistroRespaldo,
  RespaldosRepository,
} from '../../electron/modules/respaldos/application/puertos';
import type {
  CredencialHasher,
  UsuarioRegistro,
  UsuariosRepository,
} from '../../electron/modules/usuarios/application/puertos';
import { crearSesionMemoria } from '../../electron/modules/sesion/infrastructure/sesion-memoria';
import type { RegistroRespaldo } from '../../shared/types/pos-api';

const HORA = 3_600_000;
const ahora = new Date('2026-12-27T18:00:00Z');

describe('reglas de respaldos (CFG-03, CFG-05)', () => {
  it('nombra cada respaldo con fecha y hora, en orden cronológico al ordenarlo', () => {
    const nombre = nombreRespaldo(new Date(2026, 11, 7, 9, 5, 3));
    expect(nombre).toBe('pos-20261207-090503.db');
  });

  it('conserva los 30 más recientes y no toca archivos ajenos', () => {
    // Nombres con días 01 a 32 (solo importa el orden del nombre, no que la fecha exista)
    const nombres = Array.from(
      { length: RESPALDOS_A_CONSERVAR + 2 },
      (_, i) => `pos-202612${String(i + 1).padStart(2, '0')}-100000.db`,
    );
    nombres.push('notas.txt', 'pos-mal.db');
    expect(archivosAEliminar(nombres)).toEqual([
      'pos-20261202-100000.db',
      'pos-20261201-100000.db',
    ]);
  });

  it('respalda automáticamente si nunca hubo uno o pasaron 24 horas', () => {
    expect(debeRespaldarAutomatico(null, ahora)).toBe(true);
    expect(
      debeRespaldarAutomatico(new Date(ahora.getTime() - 23 * HORA).toISOString(), ahora),
    ).toBe(false);
    expect(
      debeRespaldarAutomatico(new Date(ahora.getTime() - 24 * HORA).toISOString(), ahora),
    ).toBe(true);
  });

  it('alerta sin respaldos, último fallido o último éxito antiguo', () => {
    const exitoReciente = new Date(ahora.getTime() - HORA).toISOString();
    expect(evaluarAlerta(null, null, ahora)).toBe('sin_respaldos');
    expect(evaluarAlerta({ resultado: 'fallido' }, exitoReciente, ahora)).toBe('ultimo_fallido');
    expect(
      evaluarAlerta(
        { resultado: 'ok' },
        new Date(ahora.getTime() - 49 * HORA).toISOString(),
        ahora,
      ),
    ).toBe('antiguo');
    expect(evaluarAlerta({ resultado: 'ok' }, exitoReciente, ahora)).toBeNull();
  });
});

function repositorioFalso(
  carpeta = '/respaldos',
): RespaldosRepository & { registros: NuevoRegistroRespaldo[] } {
  const registros: NuevoRegistroRespaldo[] = [];
  let ultimoExito: string | null = null;
  return {
    registros,
    leerCarpeta: () => carpeta,
    guardarCarpeta: () => undefined,
    registrar: (nuevo) => {
      registros.push(nuevo);
      if (nuevo.resultado === 'ok') ultimoExito = nuevo.creadoEn;
    },
    ultimoIntento: () =>
      registros.length
        ? ({ id: registros.length, ...registros.at(-1)! } as RegistroRespaldo)
        : null,
    ultimoExitoIso: () => ultimoExito,
    listar: () => [],
  };
}

function archivosFalsos(opciones: { problema?: string; fallaCopia?: boolean } = {}) {
  const disco = new Map<string, number>();
  const archivos: ArchivosRespaldo = {
    problemaCarpeta: () => opciones.problema ?? null,
    mismoDisco: () => false,
    listar: () => [...disco.keys()].map((r) => r.split('/').pop()!),
    unir: (carpeta, nombre) => `${carpeta}/${nombre}`,
    renombrar: (origen, destino) => {
      disco.set(destino, disco.get(origen) ?? 0);
      disco.delete(origen);
    },
    eliminar: (ruta) => {
      disco.delete(ruta);
    },
    tamano: (ruta) => disco.get(ruta) ?? 0,
    existe: (ruta) => disco.has(ruta),
  };
  const copia: CopiaSqlite = {
    copiar: async (destino) => {
      if (opciones.fallaCopia) throw new Error('disco lleno');
      disco.set(destino, 4096);
    },
  };
  return { archivos, copia, disco };
}

describe('crear respaldo (CFG-03)', () => {
  it('copia a un temporal, lo renombra y registra el éxito', async () => {
    const repo = repositorioFalso();
    const { archivos, copia, disco } = archivosFalsos();
    const registro = await crearRespaldar({
      repositorio: repo,
      copia,
      archivos,
      reloj: () => ahora,
    }).ejecutar('manual');
    expect(registro.resultado).toBe('ok');
    expect(
      [...disco.keys()].some((r) => r.endsWith('.db')) &&
        [...disco.keys()].every((r) => !r.endsWith('.tmp')),
    ).toBe(true);
    expect(repo.registros.at(-1)).toMatchObject({ resultado: 'ok', origen: 'manual' });
  });

  it('nunca sobrescribe un respaldo existente: usa el siguiente segundo', async () => {
    const repo = repositorioFalso();
    const { archivos, copia, disco } = archivosFalsos();
    const primero = `/respaldos/${nombreRespaldo(ahora)}`;
    disco.set(primero, 111);
    const registro = await crearRespaldar({
      repositorio: repo,
      copia,
      archivos,
      reloj: () => ahora,
    }).ejecutar('previo_restauracion');
    expect(registro.archivo).toBe(nombreRespaldo(new Date(ahora.getTime() + 1000)));
    expect(disco.get(primero)).toBe(111);
  });

  it('si la copia falla, registra el fallo y no deja temporales', async () => {
    const repo = repositorioFalso();
    const { archivos, copia, disco } = archivosFalsos({ fallaCopia: true });
    await expect(
      crearRespaldar({ repositorio: repo, copia, archivos, reloj: () => ahora }).ejecutar(
        'automatico',
      ),
    ).rejects.toThrow(AplicacionError);
    expect(repo.registros.at(-1)).toMatchObject({ resultado: 'fallido' });
    expect(disco.size).toBe(0);
  });

  it('no respalda sin carpeta ni con una carpeta inutilizable', async () => {
    const { archivos, copia } = archivosFalsos({
      problema: 'No se puede escribir en esa carpeta.',
    });
    await expect(
      crearRespaldar({
        repositorio: repositorioFalso(''),
        copia,
        archivos,
        reloj: () => ahora,
      }).ejecutar('manual'),
    ).rejects.toMatchObject({ codigo: 'REGLA_NEGOCIO' });
    await expect(
      crearRespaldar({
        repositorio: repositorioFalso(),
        copia,
        archivos,
        reloj: () => ahora,
      }).ejecutar('manual'),
    ).rejects.toMatchObject({ codigo: 'REGLA_NEGOCIO' });
  });
});

describe('restaurar (CFG-04)', () => {
  const admin: UsuarioRegistro = {
    id: 1,
    nombre: 'Ana',
    usuario: 'ana',
    rol: 'administrador',
    activo: true,
    credencialHash: 'hash:111111',
  };
  const cajero: UsuarioRegistro = {
    id: 2,
    nombre: 'Luis',
    usuario: 'luis',
    rol: 'cajero',
    activo: true,
    credencialHash: 'hash:222222',
  };
  const usuarios: UsuariosRepository = {
    contarAdministradores: () => 1,
    buscarPorId: (id) => [admin, cajero].find((u) => u.id === id),
    listarActivos: () => [admin, cajero],
    insertar: () => 0,
  };
  const hasher: CredencialHasher = {
    hash: async (c) => `hash:${c}`,
    verificar: async (c, h) => h === `hash:${c}`,
  };

  function caso(valida = true, rol: 'administrador' | 'cajero' = 'administrador') {
    const repo = repositorioFalso();
    const { archivos, copia, disco } = archivosFalsos();
    disco.set('/respaldos/pos-20261227-100000.db', 4096);
    const escritos: unknown[] = [];
    const marcador: MarcadorRestauracion = { escribir: (datos) => escritos.push(datos) };
    const inspeccion: InspeccionBase = {
      verificar: () => ({ valida, motivo: valida ? null : 'El respaldo está dañado.' }),
    };
    const sesion = crearSesionMemoria();
    sesion.iniciar({ id: rol === 'administrador' ? 1 : 2, nombre: 'X', rol });
    const respaldar = crearRespaldar({ repositorio: repo, copia, archivos, reloj: () => ahora });
    const admin = crearRespaldosAdmin({
      repositorio: repo,
      archivos,
      inspeccion,
      marcador,
      respaldar,
      rutaBase: '/datos/pos.db',
      usuarios,
      hasher,
      sesion,
      reloj: () => ahora,
    });
    return { admin, escritos, repo };
  }

  const entrada = {
    archivo: 'pos-20261227-100000.db',
    pinAdministrador: '111111',
    confirmacion: 'RESTAURAR',
  };

  it('exige escribir RESTAURAR tal cual', async () => {
    await expect(
      caso().admin.restaurar({ ...entrada, confirmacion: 'restaurar' }),
    ).rejects.toMatchObject({ codigo: 'VALIDACION' });
  });

  it('exige el PIN de un administrador', async () => {
    await expect(
      caso().admin.restaurar({ ...entrada, pinAdministrador: '222222' }),
    ).rejects.toMatchObject({ codigo: 'SIN_PERMISO' });
  });

  it('un cajero no restaura', async () => {
    await expect(caso(true, 'cajero').admin.restaurar(entrada)).rejects.toMatchObject({
      codigo: 'SIN_PERMISO',
    });
  });

  it('no acepta rutas: solo nombres de respaldo de la lista', async () => {
    await expect(
      caso().admin.restaurar({ ...entrada, archivo: '../../pos.db' }),
    ).rejects.toMatchObject({ codigo: 'VALIDACION' });
  });

  it('rechaza un respaldo que no es utilizable', async () => {
    await expect(caso(false).admin.restaurar(entrada)).rejects.toMatchObject({
      codigo: 'VALIDACION',
    });
  });

  it('con todo correcto, hace un respaldo de seguridad y deja el marcador', async () => {
    const { admin: a, escritos, repo } = caso();
    await a.restaurar(entrada);
    expect(
      repo.registros.some((r) => r.origen === 'previo_restauracion' && r.resultado === 'ok'),
    ).toBe(true);
    expect(escritos).toEqual([
      expect.objectContaining({
        archivo: '/respaldos/pos-20261227-100000.db',
        solicitadoPor: 'Ana',
      }),
    ]);
  });
});
