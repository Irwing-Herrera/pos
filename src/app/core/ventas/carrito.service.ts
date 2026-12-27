import { Service, computed, signal } from '@angular/core';
import type { Producto, UnidadMedida, VentaInput } from '../../../../shared/types/pos-api';
import {
  CANTIDAD_AL_ESCANEAR,
  cantidadPorImporte,
  importePorCantidad,
  sumarImportes,
} from '../../../../shared/reglas/venta';

export interface LineaCarrito {
  readonly id: number;
  readonly productoId: number;
  readonly nombre: string;
  readonly unidad: UnidadMedida;
  /** Precio por kilo o litro, como lo mostró la interfaz. Electron vuelve a consultarlo al cobrar. */
  readonly precioBaseCentavos: number;
  readonly cantidad: number;
  readonly importeCentavos: number;
  /** 'peso': el cajero escribió gramos o mililitros. 'importe': escribió el importe en pesos. */
  readonly modo: 'peso' | 'importe';
}

/**
 * Carrito de la venta en curso. Vive en memoria hasta que se cobra: si la app se cierra antes,
 * la venta no se guarda (no hay ventas en espera en la v1).
 */
@Service()
export class CarritoService {
  private readonly lineasEnCurso = signal<readonly LineaCarrito[]>([]);
  private siguienteId = 1;

  readonly lineas = this.lineasEnCurso.asReadonly();
  readonly total = computed(() =>
    sumarImportes(this.lineasEnCurso().map((linea) => linea.importeCentavos)),
  );
  readonly vacio = computed(() => this.lineasEnCurso().length === 0);

  /** Agrega el producto con la cantidad indicada, o con un kilo o litro al escanear (VEN-01, VEN-04). */
  agregarPorPeso(producto: Producto, cantidad: number = CANTIDAD_AL_ESCANEAR): void {
    this.agregar({
      productoId: producto.id,
      nombre: producto.nombre,
      unidad: producto.unidad,
      precioBaseCentavos: producto.precioCentavos,
      cantidad,
      importeCentavos: importePorCantidad(producto.precioCentavos, cantidad),
      modo: 'peso',
    });
  }

  /** Agrega el producto por importe: la cantidad se calcula con el precio por kilo o litro (VEN-04). */
  agregarPorImporte(producto: Producto, importeCentavos: number): void {
    this.agregar({
      productoId: producto.id,
      nombre: producto.nombre,
      unidad: producto.unidad,
      precioBaseCentavos: producto.precioCentavos,
      cantidad: cantidadPorImporte(producto.precioCentavos, importeCentavos),
      importeCentavos,
      modo: 'importe',
    });
  }

  /** Cambia la cantidad de una línea (VEN-03). Pasa a modo peso porque ahora manda la cantidad. */
  cambiarCantidad(id: number, cantidad: number): void {
    this.lineasEnCurso.update((lineas) =>
      lineas.map((linea) =>
        linea.id === id
          ? {
              ...linea,
              cantidad,
              importeCentavos: importePorCantidad(linea.precioBaseCentavos, cantidad),
              modo: 'peso',
            }
          : linea,
      ),
    );
  }

  quitar(id: number): void {
    this.lineasEnCurso.update((lineas) => lineas.filter((linea) => linea.id !== id));
  }

  vaciar(): void {
    this.lineasEnCurso.set([]);
  }

  /** Forma que recibe Electron al cobrar: cada línea trae cantidad o importe, nunca ambos. */
  paraCobro(recibidoCentavos: number): VentaInput {
    return {
      recibidoCentavos,
      lineas: this.lineasEnCurso().map((linea) =>
        linea.modo === 'peso'
          ? { productoId: linea.productoId, cantidad: linea.cantidad, importeCentavos: null }
          : {
              productoId: linea.productoId,
              cantidad: null,
              importeCentavos: linea.importeCentavos,
            },
      ),
    };
  }

  private agregar(datos: Omit<LineaCarrito, 'id'>): void {
    const id = this.siguienteId++;
    this.lineasEnCurso.update((lineas) => [...lineas, { id, ...datos }]);
  }
}
