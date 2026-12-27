import { describe, expect, it } from 'vitest';
import { AplicacionError } from '../../electron/modules/comun/errores';
import { crearCrearInstalacion } from '../../electron/modules/configuracion/application/crear-instalacion';
import { crearEstadoInstalacion } from '../../electron/modules/configuracion/application/estado-instalacion';
import { crearTienda } from '../../electron/modules/configuracion/application/tienda';
import { crearIniciarSesion } from '../../electron/modules/sesion/application/iniciar-sesion';
import { crearSesionMemoria } from '../../electron/modules/sesion/infrastructure/sesion-memoria';
import { crearListarUsuariosActivos } from '../../electron/modules/usuarios/application/listar-usuarios-activos';
import type { NuevoUsuario, UsuarioRegistro, UsuariosRepository, CredencialHasher } from '../../electron/modules/usuarios/application/puertos';
import type { ConfiguracionRepository } from '../../electron/modules/configuracion/application/puertos';
import { pinValido, usuarioValido } from '../../shared/reglas/credenciales';
import type { DatosTienda } from '../../shared/types/pos-api';

/** Implementaciones falsas de los puertos: prueban la lógica sin SQLite ni scrypt. */
function crearRepositorioFalso(iniciales: UsuarioRegistro[] = []): UsuariosRepository {
  const usuarios = [...iniciales];
  return {
    contarAdministradores: () => usuarios.filter((u) => u.rol === 'administrador' && u.activo).length,
    buscarPorId: (id) => usuarios.find((u) => u.id === id),
    listarActivos: () => usuarios.filter((u) => u.activo),
    insertar: (nuevo: NuevoUsuario) => {
      const id = usuarios.length + 1;
      usuarios.push({ ...nuevo, id, activo: true });
      return id;
    },
  };
}

const hasherFalso: CredencialHasher = {
  hash: async (credencial) => `hash:${credencial}`,
  verificar: async (credencial, hash) => hash === `hash:${credencial}`,
};

function crearConfiguracionFalsa(): ConfiguracionRepository & { datos?: DatosTienda } {
  const repo: ConfiguracionRepository & { datos?: DatosTienda } = {
    leerTienda: () => repo.datos,
    guardarTienda: (datos) => {
      repo.datos = datos;
    },
  };
  return repo;
}

const unidadDirecta = { ejecutar: <T>(operacion: () => T): T => operacion() };

const tienda: DatosTienda = { nombre: 'La Esquina', direccion: 'Centro', telefono: '55', mensajeTicket: 'Gracias' };
const admin = { nombre: 'Ernesto', usuario: 'ernesto', credencial: '123456' };

describe('reglas de credenciales', () => {
  it('exige un PIN de exactamente 6 dígitos', () => {
    expect(pinValido('12345')).toBe(false);
    expect(pinValido('1234567')).toBe(false);
    expect(pinValido('12a456')).toBe(false);
    expect(pinValido('123456')).toBe(true);
  });

  it('acepta solo usuarios en minúsculas de 3 a 30 caracteres', () => {
    expect(usuarioValido('ab')).toBe(false);
    expect(usuarioValido('Ernesto')).toBe(false);
    expect(usuarioValido('ernesto.s')).toBe(true);
  });
});

describe('configuración inicial', () => {
  it('crea el primer administrador, guarda la tienda y abre sesión', async () => {
    const usuarios = crearRepositorioFalso();
    const configuracion = crearConfiguracionFalsa();
    const sesion = crearSesionMemoria();
    const estado = crearEstadoInstalacion(usuarios);

    expect(estado.ejecutar().configurada).toBe(false);

    const crear = crearCrearInstalacion({ usuarios, configuracion, hasher: hasherFalso, sesion, unidad: unidadDirecta });
    const abierta = await crear.ejecutar({ tienda, administrador: admin });

    expect(abierta).toEqual({ id: 1, nombre: 'Ernesto', rol: 'administrador' });
    expect(sesion.actual()).toEqual(abierta);
    expect(configuracion.datos).toEqual(tienda);
    expect(estado.ejecutar().configurada).toBe(true);
  });

  it('no permite una segunda configuración', async () => {
    const usuarios = crearRepositorioFalso();
    const crear = crearCrearInstalacion({
      usuarios,
      configuracion: crearConfiguracionFalsa(),
      hasher: hasherFalso,
      sesion: crearSesionMemoria(),
      unidad: unidadDirecta,
    });
    await crear.ejecutar({ tienda, administrador: admin });

    await expect(crear.ejecutar({ tienda, administrador: admin })).rejects.toMatchObject({
      codigo: 'REGLA_NEGOCIO',
    });
  });
});

describe('inicio de sesión', () => {
  const usuarioCajero: UsuarioRegistro = {
    id: 2,
    nombre: 'Lupita',
    usuario: 'lupita',
    rol: 'cajero',
    activo: true,
    credencialHash: 'hash:654321',
  };

  it('abre sesión con la credencial correcta', async () => {
    const sesion = crearSesionMemoria();
    const iniciar = crearIniciarSesion({ usuarios: crearRepositorioFalso([usuarioCajero]), hasher: hasherFalso, sesion });

    await expect(iniciar.ejecutar(2, '654321')).resolves.toEqual({ id: 2, nombre: 'Lupita', rol: 'cajero' });
    expect(sesion.actual()?.rol).toBe('cajero');
  });

  it('rechaza una credencial incorrecta sin revelar el motivo', async () => {
    const sesion = crearSesionMemoria();
    const iniciar = crearIniciarSesion({ usuarios: crearRepositorioFalso([usuarioCajero]), hasher: hasherFalso, sesion });

    const error = await iniciar.ejecutar(2, 'mal').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AplicacionError);
    expect((error as AplicacionError).codigo).toBe('CREDENCIALES_INVALIDAS');
    expect(sesion.actual()).toBeNull();
  });

  it('rechaza a un usuario desactivado aunque la credencial sea correcta', async () => {
    const sesion = crearSesionMemoria();
    const inactivo = { ...usuarioCajero, activo: false };
    const iniciar = crearIniciarSesion({ usuarios: crearRepositorioFalso([inactivo]), hasher: hasherFalso, sesion });

    await expect(iniciar.ejecutar(2, '654321')).rejects.toMatchObject({ codigo: 'CREDENCIALES_INVALIDAS' });
  });
});

describe('usuarios visibles en el inicio de sesión', () => {
  it('no regresa el hash de la credencial', () => {
    const listar = crearListarUsuariosActivos(
      crearRepositorioFalso([{ id: 1, nombre: 'Ernesto', usuario: 'ernesto', rol: 'administrador', activo: true, credencialHash: 'secreto' }]),
    );
    const [resumen] = listar.ejecutar();
    expect(resumen).toEqual({ id: 1, nombre: 'Ernesto', usuario: 'ernesto', rol: 'administrador' });
    expect(JSON.stringify(resumen)).not.toContain('secreto');
  });
});

describe('datos de la tienda', () => {
  it('solo el administrador puede guardarlos', () => {
    const sesion = crearSesionMemoria();
    sesion.iniciar({ id: 2, nombre: 'Lupita', rol: 'cajero' });
    const tiendaUC = crearTienda({ configuracion: crearConfiguracionFalsa(), sesion });

    expect(() => tiendaUC.guardar(tienda)).toThrowError(AplicacionError);
    try {
      tiendaUC.guardar(tienda);
    } catch (error: unknown) {
      expect((error as AplicacionError).codigo).toBe('SIN_PERMISO');
    }
  });

  it('el administrador sí puede guardarlos', () => {
    const sesion = crearSesionMemoria();
    sesion.iniciar({ id: 1, nombre: 'Ernesto', rol: 'administrador' });
    const configuracion = crearConfiguracionFalsa();

    crearTienda({ configuracion, sesion }).guardar(tienda);
    expect(configuracion.datos).toEqual(tienda);
  });
});
