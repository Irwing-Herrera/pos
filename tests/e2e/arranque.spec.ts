import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

test('la app arranca, expone window.pos y, sin configuración, muestra la configuración inicial', async () => {
  const app = await electron.launch({
    args: [path.resolve(__dirname, '..', '..', 'dist-electron', 'electron', 'main.js')],
  });

  try {
    const ventana = await app.firstWindow();
    await expect(ventana.getByRole('heading', { level: 1 })).toHaveText('Prepara tu punto de venta');

    const tieneApi = await ventana.evaluate(() => typeof window.pos?.ventas?.crear === 'function');
    expect(tieneApi).toBe(true);
  } finally {
    await app.close();
  }
});
