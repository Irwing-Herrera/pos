import type {
  Departamento,
  FiltroProductos,
  Producto,
  UnidadMedida,
} from '../../../../shared/types/pos-api';

/** Datos de un producto nuevo. Con `codigo: null` el adaptador asigna el código interno (PRO-03). */
export interface NuevoProductoRegistro {
  readonly codigo: string | null;
  readonly nombre: string;
  readonly departamentoId: number | null;
  readonly costoMicros: number;
  readonly precioCentavos: number;
  readonly unidad: UnidadMedida;
  readonly existencia: number;
  readonly caducaEn: string | null;
}

export interface CambiosProducto {
  readonly codigo: string;
  readonly codigoInterno: boolean;
  readonly nombre: string;
  readonly departamentoId: number | null;
  readonly costoMicros: number;
  readonly precioCentavos: number;
  readonly unidad: UnidadMedida;
  readonly caducaEn: string | null;
}

/** Acceso a productos. Segregado: los casos de uso solo ven lo que necesitan. */
export interface ProductosRepository {
  listar(filtro: FiltroProductos): readonly Producto[];
  buscarPorId(id: number): Producto | undefined;
  buscarPorCodigo(codigo: string): Producto | undefined;
  insertar(nuevo: NuevoProductoRegistro): number;
  actualizar(id: number, cambios: CambiosProducto): void;
  cambiarActivo(id: number, activo: boolean): void;
  /** Usado por el módulo de inventario al registrar movimientos. */
  fijarExistencia(id: number, existencia: number, caducaEn: string | null): void;
}

export interface DepartamentosRepository {
  listar(): readonly Departamento[];
  existe(id: number): boolean;
  buscarPorNombre(nombre: string): Departamento | undefined;
  insertar(nombre: string): number;
}
