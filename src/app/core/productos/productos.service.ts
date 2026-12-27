import { Service, inject } from '@angular/core';
import type {
  Departamento,
  FiltroProductos,
  NuevoProductoInput,
  Producto,
  ProductoDatos,
  Resultado,
} from '../../../../shared/types/pos-api';
import { PosApiService } from '../pos-api/pos-api.service';

/** Productos y departamentos: único punto de la interfaz que llama a la API de productos. */
@Service()
export class ProductosService {
  private readonly pos = inject(PosApiService);

  listar(filtro: FiltroProductos): Promise<Resultado<readonly Producto[]>> {
    return this.pos.api.productos.listar(filtro);
  }

  obtener(id: number): Promise<Resultado<Producto>> {
    return this.pos.api.productos.obtener(id);
  }

  crear(input: NuevoProductoInput): Promise<Resultado<Producto>> {
    return this.pos.api.productos.crear(input);
  }

  actualizar(id: number, datos: ProductoDatos): Promise<Resultado<Producto>> {
    return this.pos.api.productos.actualizar(id, datos);
  }

  cambiarActivo(id: number, activo: boolean): Promise<Resultado<Producto>> {
    return this.pos.api.productos.cambiarActivo(id, activo);
  }

  listarDepartamentos(): Promise<Resultado<readonly Departamento[]>> {
    return this.pos.api.departamentos.listar();
  }

  crearDepartamento(nombre: string): Promise<Resultado<Departamento>> {
    return this.pos.api.departamentos.crear({ nombre });
  }
}
