import { ipcMain } from 'electron';
import { z } from 'zod';
import { IPC } from '../../../shared/types/ipc-channels';
import {
  LONGITUD_MAX_CODIGO,
  LONGITUD_MAX_NOMBRE,
  UNIDADES_MEDIDA,
  fechaCaducidadValida,
} from '../../../shared/reglas/producto';
import { comoResultado, validar } from '../comun/resultado';
import type { UnidadDeTrabajo } from '../comun/puertos';
import type { SesionStore } from '../sesion/application/puertos';
import type { InventarioRepository } from '../inventario/application/puertos';
import { crearActualizarProducto } from './application/actualizar-producto';
import { crearCambiarActivoProducto } from './application/cambiar-activo-producto';
import { crearCrearProducto } from './application/crear-producto';
import { crearCrearDepartamento, crearListarDepartamentos } from './application/departamentos';
import { crearListarProductos } from './application/listar-productos';
import { crearObtenerProducto } from './application/obtener-producto';
import type { DepartamentosRepository, ProductosRepository } from './application/puertos';

export interface ProductosHandlerDependencias {
  readonly productos: ProductosRepository;
  readonly departamentos: DepartamentosRepository;
  readonly inventario: InventarioRepository;
  readonly sesion: SesionStore;
  readonly unidad: UnidadDeTrabajo;
}

const fechaSchema = z
  .string()
  .refine(fechaCaducidadValida, 'La fecha de caducidad no es válida.')
  .nullable();

const datosProductoSchema = z.object({
  codigo: z.string().trim().min(1).max(LONGITUD_MAX_CODIGO).nullable(),
  nombre: z.string().trim().min(1, 'Escribe el nombre del producto.').max(LONGITUD_MAX_NOMBRE),
  departamentoId: z.number().int().positive().nullable(),
  costo: z.number().nonnegative('El costo no puede ser negativo.').max(1_000_000),
  precioCentavos: z.number().int().nonnegative('El precio no puede ser negativo.'),
  unidad: z.enum(UNIDADES_MEDIDA),
  caducaEn: fechaSchema,
});

const nuevoProductoSchema = datosProductoSchema.extend({
  existenciaInicial: z.number().int().nonnegative('La existencia no puede ser negativa.'),
});

const actualizarSchema = z.object({
  id: z.number().int().positive(),
  datos: datosProductoSchema,
});

const cambiarActivoSchema = z.object({
  id: z.number().int().positive(),
  activo: z.boolean(),
});

const idSchema = z.number().int().positive();

const filtroSchema = z.object({
  texto: z.string().max(LONGITUD_MAX_NOMBRE).optional(),
  incluirInactivos: z.boolean().optional(),
});

const departamentoSchema = z.object({
  nombre: z.string().trim().min(1, 'Escribe el nombre del departamento.').max(60),
});

/** Canales de productos y departamentos. Cada entrada se valida aquí antes de llegar a los casos de uso. */
export function registrarProductosHandlers(dependencias: ProductosHandlerDependencias): void {
  const { productos, departamentos, inventario, sesion, unidad } = dependencias;
  const listar = crearListarProductos({ productos, sesion });
  const obtener = crearObtenerProducto({ productos, sesion });
  const crear = crearCrearProducto({ productos, departamentos, inventario, sesion, unidad });
  const actualizar = crearActualizarProducto({ productos, departamentos, sesion });
  const cambiarActivo = crearCambiarActivoProducto({ productos, sesion });
  const listarDeptos = crearListarDepartamentos({ departamentos, sesion });
  const crearDepto = crearCrearDepartamento({ departamentos, sesion });

  ipcMain.handle(IPC.productosListar, (_evento, entrada: unknown) =>
    comoResultado(() => listar.ejecutar(validar(filtroSchema, entrada ?? {}))),
  );
  ipcMain.handle(IPC.productosObtener, (_evento, entrada: unknown) =>
    comoResultado(() => obtener.ejecutar(validar(idSchema, entrada))),
  );
  ipcMain.handle(IPC.productosCrear, (_evento, entrada: unknown) =>
    comoResultado(() => crear.ejecutar(validar(nuevoProductoSchema, entrada))),
  );
  ipcMain.handle(IPC.productosActualizar, (_evento, entrada: unknown) =>
    comoResultado(() => {
      const datos = validar(actualizarSchema, entrada);
      return actualizar.ejecutar(datos.id, datos.datos);
    }),
  );
  ipcMain.handle(IPC.productosCambiarActivo, (_evento, entrada: unknown) =>
    comoResultado(() => {
      const datos = validar(cambiarActivoSchema, entrada);
      return cambiarActivo.ejecutar(datos.id, datos.activo);
    }),
  );
  ipcMain.handle(IPC.departamentosListar, () => comoResultado(() => listarDeptos.ejecutar()));
  ipcMain.handle(IPC.departamentosCrear, (_evento, entrada: unknown) =>
    comoResultado(() => crearDepto.ejecutar(validar(departamentoSchema, entrada).nombre)),
  );
}
