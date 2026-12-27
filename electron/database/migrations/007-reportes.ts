export const reportes = `
-- Método de pago de cada venta (REP-02). En la v1 todas las ventas son en efectivo;
-- pagos mixtos quedan en backlog y tendrían su propia tabla.
ALTER TABLE ventas ADD COLUMN metodo_pago TEXT NOT NULL DEFAULT 'efectivo' CHECK (metodo_pago IN ('efectivo'));
-- Filtro por fecha de los reportes y del historial.
CREATE INDEX ventas_creado_en ON ventas (creado_en);
`;
