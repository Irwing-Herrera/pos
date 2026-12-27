import { describe, expect, it } from 'vitest';
import {
  construirTrabajo,
  COMANDO_ABRIR_CAJON,
  COMANDO_CORTAR,
  COMANDO_INICIAR,
} from '../../electron/hardware/escpos';
import { AplicacionError } from '../../electron/modules/comun/errores';
import type { ConfiguracionRepository } from '../../electron/modules/configuracion/application/puertos';
import { crearImprimirTicket } from '../../electron/modules/impresion/application/imprimir-ticket';
import { crearConfigurarImpresora } from '../../electron/modules/impresion/application/configurar-impresora';
import { crearSesionMemoria } from '../../electron/modules/sesion/infrastructure/sesion-memoria';
import type { SesionStore } from '../../electron/modules/sesion/application/puertos';
import { parsearDestinoRed, PUERTO_IMPRESORA_RED } from '../../shared/reglas/impresora';
import {
  aAscii,
  ajustarLineas,
  CARACTERES_POR_LINEA,
  lineasTicket,
  pesosTexto,
  type DatosTicket,
} from '../../shared/reglas/ticket';
import type { ConfiguracionImpresora, DatosTienda, VentaDetalle } from '../../shared/types/pos-api';

const tienda: DatosTienda = {
  nombre: 'Abarrotes Doña Lupita',
  direccion: 'Calle Niños Héroes 120, Col. Centro, Tepic, Nayarit, México',
  telefono: '311 555 0101',
  mensajeTicket: 'Gracias por su compra. Vuelva pronto.',
};

const datosTicket: DatosTicket = {
  tienda,
  folio: 1042,
  creadoEn: '2026-12-27 18:05:11',
  cajero: 'Luis Ángel Ruiz',
  lineas: [
    {
      nombre: 'Frijol negro bayo a granel con nombre muy largo',
      unidad: 'g',
      cantidad: 250,
      precioBaseCentavos: 4000,
      importeCentavos: 1000,
    },
    {
      nombre: 'Aceite comestible',
      unidad: 'ml',
      cantidad: 1000,
      precioBaseCentavos: 6000,
      importeCentavos: 6000,
    },
  ],
  totalCentavos: 7000,
  recibidoCentavos: 10000,
  cambioCentavos: 3000,
  cancelada: false,
  reimpresion: false,
};

describe('formato del ticket (CFG-01, VEN-07)', () => {
  it('formatea pesos con centavos y separador de miles', () => {
    expect(pesosTexto(0)).toBe('$0.00');
    expect(pesosTexto(5)).toBe('$0.05');
    expect(pesosTexto(123_456)).toBe('$1,234.56');
    expect(pesosTexto(100_000_000)).toBe('$1,000,000.00');
    expect(pesosTexto(-250)).toBe('-$2.50');
  });

  it('quita acentos para imprimir en ASCII', () => {
    expect(aAscii('Niños Héroes ñandú')).toBe('Ninos Heroes nandu');
  });

  it('parte el texto por palabras sin pasarse del ancho', () => {
    const lineas = ajustarLineas('Calle Niños Héroes 120, Col. Centro, Tepic', 20);
    expect(lineas.every((l) => l.length <= 20)).toBe(true);
    expect(lineas.join(' ')).toBe('Calle Ninos Heroes 120, Col. Centro, Tepic');
  });

  it('ninguna línea del ticket excede el ancho del papel, en 58 y 80 mm', () => {
    for (const ancho of [58, 80] as const) {
      const lineas = lineasTicket(datosTicket, ancho);
      expect(Math.max(...lineas.map((l) => l.length))).toBeLessThanOrEqual(
        CARACTERES_POR_LINEA[ancho],
      );
    }
  });

  it('incluye folio, cajero, líneas, total, recibido, cambio y mensaje', () => {
    const texto = lineasTicket(datosTicket, 80).join('\n');
    expect(texto).toContain('Folio: 1042');
    expect(texto).toContain('Cajero: Luis Angel Ruiz');
    expect(texto).toContain('250 g x $40.00/kg');
    expect(texto).toContain('1000 ml x $60.00/L');
    expect(texto).toMatch(/TOTAL\s+\$70\.00/);
    expect(texto).toMatch(/Recibido\s+\$100\.00/);
    expect(texto).toMatch(/Cambio\s+\$30\.00/);
    expect(texto).toContain('Gracias por su compra. Vuelva pronto.');
  });

  it('marca reimpresiones y ventas canceladas', () => {
    const texto = lineasTicket({ ...datosTicket, reimpresion: true, cancelada: true }, 58).join(
      '\n',
    );
    expect(texto).toContain('REIMPRESION');
    expect(texto).toContain('VENTA CANCELADA');
  });
});

describe('destino de red de la impresora (CFG-02)', () => {
  it('usa el puerto 9100 si no se escribe', () => {
    expect(parsearDestinoRed('192.168.1.50')).toEqual({
      host: '192.168.1.50',
      puerto: PUERTO_IMPRESORA_RED,
    });
  });

  it('acepta host:puerto y rechaza destinos inválidos', () => {
    expect(parsearDestinoRed(' 192.168.1.50:6001 ')).toEqual({
      host: '192.168.1.50',
      puerto: 6001,
    });
    expect(parsearDestinoRed('')).toBeNull();
    expect(parsearDestinoRed('mi impresora')).toBeNull();
    expect(parsearDestinoRed('192.168.1.50:99999')).toBeNull();
  });
});

describe('comandos ESC/POS', () => {
  it('inicia la impresora, pulsa el cajón solo si se pide y corta al final', () => {
    const conCajon = construirTrabajo(['Hola'], { abrirCajon: true, cortar: true });
    const sinCajon = construirTrabajo(['Hola'], { abrirCajon: false, cortar: true });

    expect(conCajon.subarray(0, COMANDO_INICIAR.length).equals(COMANDO_INICIAR)).toBe(true);
    expect(conCajon.includes(COMANDO_ABRIR_CAJON)).toBe(true);
    expect(sinCajon.includes(COMANDO_ABRIR_CAJON)).toBe(false);
    expect(conCajon.subarray(conCajon.length - COMANDO_CORTAR.length).equals(COMANDO_CORTAR)).toBe(
      true,
    );
    expect(conCajon.includes(Buffer.from('Hola\n', 'ascii'))).toBe(true);
  });
});

const venta: VentaDetalle = {
  id: 7,
  folio: 1042,
  creadoEn: '2026-12-27 18:05:11',
  usuarioNombre: 'Luis',
  totalCentavos: 7000,
  estado: 'abierta',
  cancelable: false,
  motivoCancelacion: null,
  recibidoCentavos: 10000,
  cambioCentavos: 3000,
  lineas: [
    {
      nombre: 'Aceite',
      unidad: 'ml',
      cantidad: 1000,
      precioBaseCentavos: 6000,
      importeCentavos: 6000,
    },
  ],
};

function configuracionFalsa(
  config: ConfiguracionImpresora,
  tiendaDatos: DatosTienda | undefined,
): ConfiguracionRepository & { guardada?: ConfiguracionImpresora } {
  const repo: ConfiguracionRepository & { guardada?: ConfiguracionImpresora } = {
    leerTienda: () => tiendaDatos,
    guardarTienda: () => undefined,
    leerImpresora: () => repo.guardada ?? config,
    guardarImpresora: (datos) => {
      repo.guardada = datos;
    },
  };
  return repo;
}

const red: ConfiguracionImpresora = {
  tipo: 'red',
  destino: '192.168.1.50',
  anchoMm: 80,
  cajonHabilitado: true,
};

function sesionCon(rol: 'administrador' | 'cajero'): SesionStore {
  const sesion = crearSesionMemoria();
  sesion.iniciar({ id: rol === 'administrador' ? 1 : 2, nombre: 'X', rol });
  return sesion;
}

describe('impresión de tickets (EQU-02, EQU-03, EQU-04, RNF-08)', () => {
  it('sin impresora configurada no intenta imprimir', async () => {
    const enviados: Buffer[] = [];
    const caso = crearImprimirTicket({
      configuracion: configuracionFalsa(
        {
          tipo: 'ninguna',
          destino: '',
          anchoMm: 80,
          cajonHabilitado: false,
        },
        tienda,
      ),
      enviar: async (_c, bytes) => {
        enviados.push(bytes);
      },
      obtenerVenta: () => venta,
    });
    const estado = await caso.ejecutar(7, { reimpresion: false, abrirCajon: true });
    expect(estado.estado).toBe('sin_impresora');
    expect(enviados).toHaveLength(0);
  });

  it('una venta en efectivo imprime y pulsa el cajón', async () => {
    const enviados: Buffer[] = [];
    const caso = crearImprimirTicket({
      configuracion: configuracionFalsa(red, tienda),
      enviar: async (_c, bytes) => {
        enviados.push(bytes);
      },
      obtenerVenta: () => venta,
    });
    const estado = await caso.ejecutar(7, { reimpresion: false, abrirCajon: true });
    expect(estado).toEqual({ estado: 'impresa', mensaje: null });
    expect(enviados[0]!.includes(COMANDO_ABRIR_CAJON)).toBe(true);
  });

  it('una reimpresión no pulsa el cajón', async () => {
    const enviados: Buffer[] = [];
    const caso = crearImprimirTicket({
      configuracion: configuracionFalsa(red, tienda),
      enviar: async (_c, bytes) => {
        enviados.push(bytes);
      },
      obtenerVenta: () => venta,
    });
    await caso.ejecutar(7, { reimpresion: true, abrirCajon: false });
    expect(enviados[0]!.includes(COMANDO_ABRIR_CAJON)).toBe(false);
    expect(enviados[0]!.includes(Buffer.from('REIMPRESION', 'ascii'))).toBe(true);
  });

  it('si la impresora falla, la venta sigue y se informa como fallida, sin lanzar error', async () => {
    const caso = crearImprimirTicket({
      configuracion: configuracionFalsa(red, tienda),
      enviar: async () => {
        throw new Error('ECONNREFUSED');
      },
      obtenerVenta: () => venta,
    });
    const estado = await caso.ejecutar(7, { reimpresion: false, abrirCajon: true });
    expect(estado.estado).toBe('fallida');
    expect(estado.mensaje).toContain('reimprime');
  });

  it('no imprime una venta que el usuario no puede ver: el error de permiso se propaga', async () => {
    const caso = crearImprimirTicket({
      configuracion: configuracionFalsa(red, tienda),
      enviar: async () => undefined,
      obtenerVenta: () => {
        throw new AplicacionError('REGLA_NEGOCIO', 'La venta no existe.');
      },
    });
    await expect(caso.ejecutar(7, { reimpresion: true, abrirCajon: false })).rejects.toMatchObject({
      codigo: 'REGLA_NEGOCIO',
    });
  });

  it('sin tienda configurada no imprime', async () => {
    const caso = crearImprimirTicket({
      configuracion: configuracionFalsa(red, undefined),
      enviar: async () => undefined,
      obtenerVenta: () => venta,
    });
    await expect(caso.ejecutar(7, { reimpresion: false, abrirCajon: false })).rejects.toMatchObject(
      { codigo: 'REGLA_NEGOCIO' },
    );
  });
});

describe('configuración de impresora (CFG-02)', () => {
  it('solo el administrador la guarda', () => {
    const caso = crearConfigurarImpresora({
      configuracion: configuracionFalsa(red, tienda),
      enviar: async () => undefined,
      sesion: sesionCon('cajero'),
    });
    let codigo = 'ninguno';
    try {
      caso.guardar(red);
    } catch (error: unknown) {
      codigo = error instanceof AplicacionError ? error.codigo : 'otro';
    }
    expect(codigo).toBe('SIN_PERMISO');
  });

  it('rechaza un destino de red inválido y una ruta vacía', () => {
    const caso = crearConfigurarImpresora({
      configuracion: configuracionFalsa(red, tienda),
      enviar: async () => undefined,
      sesion: sesionCon('administrador'),
    });
    expect(() => caso.guardar({ ...red, destino: 'no es una ip' })).toThrow(AplicacionError);
    expect(() =>
      caso.guardar({ tipo: 'archivo', destino: '  ', anchoMm: 58, cajonHabilitado: false }),
    ).toThrow(AplicacionError);
  });

  it('guarda una configuración válida y la devuelve', () => {
    const repo = configuracionFalsa(
      {
        tipo: 'ninguna',
        destino: '',
        anchoMm: 80,
        cajonHabilitado: false,
      },
      tienda,
    );
    const caso = crearConfigurarImpresora({
      configuracion: repo,
      enviar: async () => undefined,
      sesion: sesionCon('administrador'),
    });
    expect(caso.guardar(red)).toEqual(red);
  });

  it('la prueba envía un ticket y reporta si falla', async () => {
    const caso = crearConfigurarImpresora({
      configuracion: configuracionFalsa(red, tienda),
      enviar: async () => {
        throw new Error('sin respuesta');
      },
      sesion: sesionCon('administrador'),
    });
    const estado = await caso.probar();
    expect(estado.estado).toBe('fallida');
  });
});
