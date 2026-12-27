import { describe, expect, it } from 'vitest';
import { errorPeriodo, MAX_DIAS_REPORTE } from '../../shared/reglas/reportes';
import { AplicacionError } from '../../electron/modules/comun/errores';
import { crearReporteVentas } from '../../electron/modules/reportes/application/reporte-ventas';
import type { ReportesRepository } from '../../electron/modules/reportes/application/puertos';
import { crearSesionMemoria } from '../../electron/modules/sesion/infrastructure/sesion-memoria';

const repositorioFalso: ReportesRepository = {
  ventas: () => ({
    resumen: { ventas: 4, importeCentavos: 10_001, canceladas: 1, canceladasCentavos: 500 },
    porDia: [{ fecha: '2026-12-27', ventas: 4, importeCentavos: 10_001 }],
    porCajero: [{ usuarioNombre: 'Luis', ventas: 4, importeCentavos: 10_001 }],
    porProducto: [{ nombre: 'Aceite', unidad: 'ml', cantidad: 2000, importeCentavos: 10_001 }],
    porMetodoPago: [{ metodo: 'efectivo', ventas: 4, importeCentavos: 10_001 }],
  }),
};

function sesionCon(rol: 'administrador' | 'cajero') {
  const sesion = crearSesionMemoria();
  sesion.iniciar({ id: rol === 'administrador' ? 1 : 2, nombre: 'X', rol });
  return sesion;
}

describe('periodo de reportes (REP-01)', () => {
  it('acepta un periodo válido y de un solo día', () => {
    expect(errorPeriodo('2026-12-27', '2026-12-27')).toBeNull();
    expect(errorPeriodo('2026-01-01', '2026-12-31')).toBeNull();
    expect(errorPeriodo('2025-01-01', '2026-01-01')).toBeNull();
  });

  it('rechaza fechas mal escritas, periodos invertidos y periodos demasiado largos', () => {
    expect(errorPeriodo('27/12/2026', '2026-12-27')).toBe('Las fechas no son válidas.');
    expect(errorPeriodo('2026-12-28', '2026-12-27')).toBe(
      'La fecha inicial es posterior a la final.',
    );
    expect(errorPeriodo('2025-01-01', '2026-01-02')).toBe(
      `El reporte cubre como máximo ${MAX_DIAS_REPORTE} días.`,
    );
  });
});

describe('reporte de ventas (REP-01, REP-02)', () => {
  it('solo el administrador ve el reporte', () => {
    const caso = crearReporteVentas({ reportes: repositorioFalso, sesion: sesionCon('cajero') });
    expect(() => caso.ejecutar('2026-12-27', '2026-12-27')).toThrow(AplicacionError);
  });

  it('calcula el ticket promedio sin dividir entre cero', () => {
    const admin = crearReporteVentas({
      reportes: repositorioFalso,
      sesion: sesionCon('administrador'),
    });
    const reporte = admin.ejecutar('2026-12-27', '2026-12-27');
    expect(reporte.resumen.ticketPromedioCentavos).toBe(2500);
    expect(reporte.desde).toBe('2026-12-27');

    const vacio: ReportesRepository = {
      ventas: () => ({
        resumen: { ventas: 0, importeCentavos: 0, canceladas: 0, canceladasCentavos: 0 },
        porDia: [],
        porCajero: [],
        porProducto: [],
        porMetodoPago: [],
      }),
    };
    const reporteVacio = crearReporteVentas({
      reportes: vacio,
      sesion: sesionCon('administrador'),
    }).ejecutar('2026-12-27', '2026-12-27');
    expect(reporteVacio.resumen.ticketPromedioCentavos).toBe(0);
  });

  it('no consulta la base si el periodo es inválido', () => {
    let consultas = 0;
    const contando: ReportesRepository = {
      ventas: () => {
        consultas++;
        return repositorioFalso.ventas('', '');
      },
    };
    const caso = crearReporteVentas({ reportes: contando, sesion: sesionCon('administrador') });
    expect(() => caso.ejecutar('2026-12-28', '2026-12-27')).toThrow(AplicacionError);
    expect(consultas).toBe(0);
  });
});
