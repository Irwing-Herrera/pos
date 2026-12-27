import type { ConfiguracionImpresora, EstadoImpresion } from '../../../../shared/types/pos-api';
import { parsearDestinoRed } from '../../../../shared/reglas/impresora';
import { construirTrabajo } from '../../../hardware/escpos';
import type { EnviarImpresora } from '../../../hardware/impresora';
import { AplicacionError } from '../../comun/errores';
import { exigirAdministrador, exigirSesion } from '../../comun/permisos';
import type { ConfiguracionRepository } from '../../configuracion/application/puertos';
import type { SesionStore } from '../../sesion/application/puertos';

export interface ConfigurarImpresoraDependencias {
  readonly configuracion: ConfiguracionRepository;
  readonly enviar: EnviarImpresora;
  readonly sesion: SesionStore;
}

/** Valida la configuración antes de guardarla: un destino de red o de archivo debe ser utilizable. */
function validarConfiguracion(datos: ConfiguracionImpresora): void {
  if (datos.tipo === 'red' && !parsearDestinoRed(datos.destino)) {
    throw new AplicacionError(
      'VALIDACION',
      'La dirección de red no es válida. Usa IP o IP:puerto, por ejemplo 192.168.1.50:9100.',
    );
  }
  if (datos.tipo === 'archivo' && datos.destino.trim() === '') {
    throw new AplicacionError('VALIDACION', 'Indica la ruta de la impresora.');
  }
}

/** Configuración de impresora y cajón (CFG-02). Leer lo puede cualquier sesión; cambiarla, solo el administrador. */
export function crearConfigurarImpresora(dependencias: ConfigurarImpresoraDependencias) {
  const { configuracion, enviar, sesion } = dependencias;

  return {
    obtener(): ConfiguracionImpresora {
      exigirSesion(sesion);
      return configuracion.leerImpresora();
    },
    guardar(datos: ConfiguracionImpresora): ConfiguracionImpresora {
      exigirAdministrador(sesion);
      validarConfiguracion(datos);
      configuracion.guardarImpresora(datos);
      return configuracion.leerImpresora();
    },
    /** Ticket de prueba para confirmar cable, dirección y ancho de papel. */
    async probar(): Promise<EstadoImpresion> {
      exigirAdministrador(sesion);
      const config = configuracion.leerImpresora();
      if (config.tipo === 'ninguna') {
        return { estado: 'sin_impresora', mensaje: 'Configura una impresora antes de probarla.' };
      }
      try {
        const lineas = ['IMPRESORA DE PRUEBA', '', 'Si lees esto, la impresion funciona.', ''];
        await enviar(
          config,
          construirTrabajo(lineas, { abrirCajon: config.cajonHabilitado, cortar: true }),
        );
        return { estado: 'impresa', mensaje: null };
      } catch (error: unknown) {
        console.error('Fallo en la prueba de impresora', error);
        return {
          estado: 'fallida',
          mensaje: 'La prueba no llegó a la impresora. Revisa el cable y la configuración.',
        };
      }
    },
  };
}
