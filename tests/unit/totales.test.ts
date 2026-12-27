import { describe, expect, it } from 'vitest';
import { calcularCambio, calcularTotal } from '../../shared/calc/totales';

describe('calcularTotal', () => {
  it('suma precio por cantidad en centavos', () => {
    expect(
      calcularTotal([
        { precioCentavos: 1250, cantidad: 2 },
        { precioCentavos: 399, cantidad: 1 },
      ]),
    ).toBe(2899);
  });

  it('regresa 0 sin líneas', () => {
    expect(calcularTotal([])).toBe(0);
  });
});

describe('calcularCambio', () => {
  it('regresa la diferencia entre recibido y total', () => {
    expect(calcularCambio(2899, 3000)).toBe(101);
  });
});
