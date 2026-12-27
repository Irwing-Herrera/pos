import type { EstadoRespaldos, RestaurarRespaldoInput } from '../../../../shared/types/pos-api';
import {
  CONFIRMACION_RESTAURAR,
  evaluarAlerta,
  RE_NOMBRE_RESPALDO,
} from '../../../../shared/reglas/respaldos';
import { AplicacionError } from '../../comun/errores';
import { exigirAdministrador } from '../../comun/permisos';
import { verificarAdministrador } from '../../caja/application/autorizacion';
import type { CredencialHasher, UsuariosRepository } from '../../usuarios/application/puertos';
import type { SesionStore } from '../../sesion/application/puertos';
import type {
  ArchivosRespaldo,
  InspeccionBase,
  MarcadorRestauracion,
  RespaldosRepository,
} from './puertos';
import type { crearRespaldar } from './respaldar';

export interface RespaldosAdminDependencias {
  readonly repositorio: RespaldosRepository;
  readonly archivos: ArchivosRespaldo;
  readonly inspeccion: InspeccionBase;
  readonly marcador: MarcadorRestauracion;
  readonly respaldar: ReturnType<typeof crearRespaldar>;
  readonly rutaBase: string;
  readonly usuarios: UsuariosRepository;
  readonly hasher: CredencialHasher;
  readonly sesion: SesionStore;
  readonly reloj: () => Date;
}

const REGISTROS_VISIBLES = 20;

/**
 * Estado, configuración, respaldo manual y restauración (CFG-03 a CFG-05). Solo administrador.
 * Restaurar no toca la base abierta: deja un marcador y la app se reinicia para aplicarlo.
 */
export function crearRespaldosAdmin(dependencias: RespaldosAdminDependencias) {
  const {
    repositorio,
    archivos,
    inspeccion,
    marcador,
    respaldar,
    rutaBase,
    usuarios,
    hasher,
    sesion,
    reloj,
  } = dependencias;

  function estado(): EstadoRespaldos {
    const carpeta = repositorio.leerCarpeta();
    const ahora = reloj();
    const archivosDisponibles =
      carpeta === '' ? [] : archivos.listar(carpeta).filter((n) => RE_NOMBRE_RESPALDO.test(n));
    const ultimoExitoEn = repositorio.ultimoExitoIso();
    return {
      carpeta,
      mismoDisco: carpeta !== '' && archivos.mismoDisco(carpeta, rutaBase),
      ultimoExitoEn,
      alerta: evaluarAlerta(repositorio.ultimoIntento(), ultimoExitoEn, ahora),
      archivos: [...archivosDisponibles].sort().reverse(),
      registros: repositorio.listar(REGISTROS_VISIBLES),
    };
  }

  return {
    estado(): EstadoRespaldos {
      exigirAdministrador(sesion);
      return estado();
    },

    configurarCarpeta(entrada: string): EstadoRespaldos {
      exigirAdministrador(sesion);
      const carpeta = entrada.trim();
      if (carpeta !== '') {
        const problema = archivos.problemaCarpeta(carpeta);
        if (problema) throw new AplicacionError('VALIDACION', problema);
      }
      repositorio.guardarCarpeta(carpeta);
      return estado();
    },

    async crear() {
      exigirAdministrador(sesion);
      return respaldar.ejecutar('manual');
    },

    async restaurar(entrada: RestaurarRespaldoInput): Promise<void> {
      exigirAdministrador(sesion);
      if (entrada.confirmacion !== CONFIRMACION_RESTAURAR) {
        throw new AplicacionError(
          'VALIDACION',
          `Escribe ${CONFIRMACION_RESTAURAR} para confirmar.`,
        );
      }
      const administrador = await verificarAdministrador(
        entrada.pinAdministrador,
        usuarios,
        hasher,
      );

      const carpeta = repositorio.leerCarpeta();
      if (carpeta === '' || !RE_NOMBRE_RESPALDO.test(entrada.archivo)) {
        throw new AplicacionError('VALIDACION', 'Elige un respaldo de la lista.');
      }
      const ruta = archivos.unir(carpeta, entrada.archivo);
      if (!archivos.existe(ruta))
        throw new AplicacionError('VALIDACION', 'El respaldo ya no está en la carpeta.');

      const revision = inspeccion.verificar(ruta);
      if (!revision.valida)
        throw new AplicacionError('VALIDACION', revision.motivo ?? 'El respaldo no es válido.');

      // Respaldo de seguridad de lo que hay ahora, por si la restauración no era la intención.
      await respaldar.ejecutar('previo_restauracion');

      marcador.escribir({
        archivo: ruta,
        solicitadoPor: administrador.nombre,
        solicitadoEn: reloj().toISOString(),
      });
    },
  };
}
