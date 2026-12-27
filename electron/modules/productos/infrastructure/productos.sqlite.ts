import type { FiltroProductos, Producto, UnidadMedida } from '../../../../shared/types/pos-api';
import { PREFIJO_CODIGO_INTERNO } from '../../../../shared/reglas/producto';
import type { BaseDeDatos } from '../../../database/connection';
import type {
  CambiosProducto,
  NuevoProductoRegistro,
  ProductosRepository,
} from '../application/puertos';

/** Límite de resultados de búsqueda: la interfaz debe refinar el texto si hay más coincidencias. */
const LIMITE_BUSQUEDA = 200;

interface FilaProducto {
  id: number;
  codigo: string;
  codigo_interno: number;
  nombre: string;
  departamento_id: number | null;
  departamento_nombre: string | null;
  costo_micros: number;
  precio_centavos: number;
  unidad: UnidadMedida;
  existencia: number;
  caduca_en: string | null;
  activo: number;
}

const SELECT_PRODUCTO = `
  SELECT p.id, p.codigo, p.codigo_interno, p.nombre, p.departamento_id,
         d.nombre AS departamento_nombre, p.costo_micros, p.precio_centavos,
         p.unidad, p.existencia, p.caduca_en, p.activo
  FROM productos p
  LEFT JOIN departamentos d ON d.id = p.departamento_id
`;

function aProducto(fila: FilaProducto): Producto {
  return {
    id: fila.id,
    codigo: fila.codigo,
    codigoInterno: fila.codigo_interno === 1,
    nombre: fila.nombre,
    departamentoId: fila.departamento_id,
    departamentoNombre: fila.departamento_nombre,
    costoMicros: fila.costo_micros,
    precioCentavos: fila.precio_centavos,
    unidad: fila.unidad,
    existencia: fila.existencia,
    caducaEn: fila.caduca_en,
    activo: fila.activo === 1,
  };
}

/** Escapa los comodines de LIKE usando '!' como carácter de escape. */
function patronContiene(texto: string): string {
  return `%${texto.replace(/[!%_]/g, (c) => `!${c}`)}%`;
}

/** Implementación SQLite de ProductosRepository. Único lugar con SQL de productos. */
export function crearProductosSqlite(db: BaseDeDatos): ProductosRepository {
  const siguienteId = db.prepare(`SELECT COALESCE(MAX(id), 0) + 1 AS siguiente FROM productos`);
  const insertar = db.prepare(`
    INSERT INTO productos (codigo, codigo_interno, nombre, departamento_id, costo_micros, precio_centavos,
                           unidad, existencia, caduca_en)
    VALUES (@codigo, @codigoInterno, @nombre, @departamentoId, @costoMicros, @precioCentavos,
            @unidad, @existencia, @caducaEn)
  `);
  const porId = db.prepare(`${SELECT_PRODUCTO} WHERE p.id = ?`);
  const porCodigo = db.prepare(`${SELECT_PRODUCTO} WHERE p.codigo = ?`);
  const buscar = db.prepare(`
    ${SELECT_PRODUCTO}
    WHERE (@incluirInactivos = 1 OR p.activo = 1)
      AND (@patron IS NULL OR p.nombre LIKE @patron ESCAPE '!' OR p.codigo = @texto)
    ORDER BY p.nombre
    LIMIT ${LIMITE_BUSQUEDA}
  `);
  const actualizar = db.prepare(`
    UPDATE productos
    SET codigo = @codigo, codigo_interno = @codigoInterno, nombre = @nombre,
        departamento_id = @departamentoId, costo_micros = @costoMicros,
        precio_centavos = @precioCentavos, unidad = @unidad, caduca_en = @caducaEn,
        actualizado_en = datetime('now')
    WHERE id = @id
  `);
  const cambiarActivo = db.prepare(
    `UPDATE productos SET activo = @activo, actualizado_en = datetime('now') WHERE id = @id`,
  );
  const fijarExistencia = db.prepare(`
    UPDATE productos SET existencia = @existencia, caduca_en = @caducaEn, actualizado_en = datetime('now')
    WHERE id = @id
  `);

  return {
    listar(filtro: FiltroProductos): readonly Producto[] {
      const texto = filtro.texto?.trim() ?? '';
      const filas = buscar.all({
        incluirInactivos: filtro.incluirInactivos ? 1 : 0,
        patron: texto ? patronContiene(texto) : null,
        texto,
      }) as FilaProducto[];
      return filas.map(aProducto);
    },
    buscarPorId(id: number): Producto | undefined {
      const fila = porId.get(id) as FilaProducto | undefined;
      return fila && aProducto(fila);
    },
    buscarPorCodigo(codigo: string): Producto | undefined {
      const fila = porCodigo.get(codigo) as FilaProducto | undefined;
      return fila && aProducto(fila);
    },
    insertar(nuevo: NuevoProductoRegistro): number {
      // Sin código de barras, el código interno usa el siguiente id (PRO-03). Se asigna dentro de la transacción.
      const codigoInterno = nuevo.codigo === null;
      const codigo =
        nuevo.codigo ??
        `${PREFIJO_CODIGO_INTERNO}${(siguienteId.get() as { siguiente: number }).siguiente}`;
      const { lastInsertRowid } = insertar.run({
        codigo,
        codigoInterno: codigoInterno ? 1 : 0,
        nombre: nuevo.nombre,
        departamentoId: nuevo.departamentoId,
        costoMicros: nuevo.costoMicros,
        precioCentavos: nuevo.precioCentavos,
        unidad: nuevo.unidad,
        existencia: nuevo.existencia,
        caducaEn: nuevo.caducaEn,
      });
      return Number(lastInsertRowid);
    },
    actualizar(id: number, cambios: CambiosProducto): void {
      actualizar.run({
        id,
        codigo: cambios.codigo,
        codigoInterno: cambios.codigoInterno ? 1 : 0,
        nombre: cambios.nombre,
        departamentoId: cambios.departamentoId,
        costoMicros: cambios.costoMicros,
        precioCentavos: cambios.precioCentavos,
        unidad: cambios.unidad,
        caducaEn: cambios.caducaEn,
      });
    },
    cambiarActivo(id: number, activo: boolean): void {
      cambiarActivo.run({ id, activo: activo ? 1 : 0 });
    },
    fijarExistencia(id: number, existencia: number, caducaEn: string | null): void {
      fijarExistencia.run({ id, existencia, caducaEn });
    },
  };
}
