import type { OrigenRespaldo, RegistroRespaldo } from '../../../../shared/types/pos-api';
import { archivosAEliminar, nombreRespaldo } from '../../../../shared/reglas/respaldos';
import { AplicacionError } from '../../comun/errores';
import type { ArchivosRespaldo, CopiaSqlite, RespaldosRepository } from './puertos';

export interface RespaldarDependencias {
  readonly repositorio: RespaldosRepository;
  readonly copia: CopiaSqlite;
  readonly archivos: ArchivosRespaldo;
  readonly reloj: () => Date;
}

/**
 * Crea un respaldo (CFG-03). Copia a un archivo temporal y lo renombra al terminar, así un
 * respaldo nunca queda a medias. Después borra los más antiguos que pasen del límite.
 */
export function crearRespaldar(dependencias: RespaldarDependencias) {
  const { repositorio, copia, archivos, reloj } = dependencias;

  return {
    async ejecutar(origen: OrigenRespaldo): Promise<RegistroRespaldo> {
      const carpeta = repositorio.leerCarpeta();
      if (carpeta === '')
        throw new AplicacionError('REGLA_NEGOCIO', 'Primero indica la carpeta de respaldos.');
      const problema = archivos.problemaCarpeta(carpeta);
      if (problema) throw new AplicacionError('REGLA_NEGOCIO', problema);

      // Nunca sobrescribir un respaldo existente: si el nombre ya está en uso (dos respaldos en el
      // mismo segundo, por ejemplo el de seguridad antes de restaurar), se pasa al siguiente segundo.
      let ahora = reloj();
      let nombre = nombreRespaldo(ahora);
      while (archivos.existe(archivos.unir(carpeta, nombre))) {
        ahora = new Date(ahora.getTime() + 1000);
        nombre = nombreRespaldo(ahora);
      }
      const destino = archivos.unir(carpeta, nombre);
      const temporal = `${destino}.tmp`;

      try {
        await copia.copiar(temporal);
        archivos.renombrar(temporal, destino);
        const tamano = archivos.tamano(destino);
        repositorio.registrar({
          creadoEn: ahora.toISOString(),
          origen,
          resultado: 'ok',
          archivo: nombre,
          mensaje: `Respaldo de ${tamano} bytes.`,
        });
        limpiarAntiguos(carpeta);
        return {
          id: 0,
          creadoEn: ahora.toISOString(),
          origen,
          resultado: 'ok',
          archivo: nombre,
          mensaje: `Respaldo de ${tamano} bytes.`,
        };
      } catch (error: unknown) {
        console.error('Fallo al crear el respaldo', error);
        if (archivos.existe(temporal)) archivos.eliminar(temporal);
        const mensaje = 'No se pudo crear el respaldo. Revisa la carpeta y el disco.';
        repositorio.registrar({
          creadoEn: ahora.toISOString(),
          origen,
          resultado: 'fallido',
          archivo: '',
          mensaje,
        });
        throw new AplicacionError('REGLA_NEGOCIO', mensaje);
      }
    },
  };

  function limpiarAntiguos(carpeta: string): void {
    for (const nombre of archivosAEliminar(archivos.listar(carpeta))) {
      try {
        archivos.eliminar(archivos.unir(carpeta, nombre));
      } catch (error: unknown) {
        console.error(`No se pudo borrar el respaldo antiguo ${nombre}`, error);
      }
    }
  }
}
