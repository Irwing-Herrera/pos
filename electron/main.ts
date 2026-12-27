import { app, BrowserWindow, protocol } from 'electron';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { abrirBaseDeDatos, type BaseDeDatos } from './database/connection';
import { migrar } from './database/migrate';
import { registrarHandlers } from './modules';

/** En desarrollo, `ng serve` expone la app aquí. En producción se carga el build de Angular. */
const URL_DEV = process.env['POS_DEV_URL'];

/**
 * Chromium bloquea los módulos ES de Angular cargados desde file://,
 * por eso el build se sirve con un esquema propio `app://pos/`.
 */
const ESQUEMA_APP = 'app';
/** dist-electron/electron -> ../../dist/pos (válido en desarrollo y dentro del asar). */
const RAIZ_UI = path.join(__dirname, '..', '..', 'dist', 'pos');

protocol.registerSchemesAsPrivileged([
  { scheme: ESQUEMA_APP, privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

let db: BaseDeDatos | undefined;

const TIPOS_MIME: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function registrarProtocoloApp(): void {
  protocol.handle(ESQUEMA_APP, async (request) => {
    const ruta = decodeURIComponent(new URL(request.url).pathname);
    const archivo = path.normalize(path.join(RAIZ_UI, ruta === '/' ? 'index.html' : ruta));

    if (!archivo.startsWith(RAIZ_UI + path.sep)) {
      return new Response('Not found', { status: 404 });
    }

    try {
      const contenido = await readFile(archivo);
      const tipo = TIPOS_MIME[path.extname(archivo)] ?? 'application/octet-stream';
      return new Response(contenido, { headers: { 'content-type': tipo } });
    } catch {
      return new Response('Not found', { status: 404 });
    }
  });
}

function crearVentana(): void {
  const ventana = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  ventana.webContents.on('did-fail-load', (_evento, codigo, descripcion, url) => {
    console.error(`Falló la carga de ${url}: ${descripcion} (${codigo})`);
  });

  if (URL_DEV) {
    void ventana.loadURL(URL_DEV);
  } else {
    ventana.loadURL(`${ESQUEMA_APP}://pos/index.html`).catch((error: unknown) => {
      console.error('No se pudo cargar la interfaz:', error);
    });
  }
}

app.whenReady().then(() => {
  db = abrirBaseDeDatos(path.join(app.getPath('userData'), 'pos.db'));
  migrar(db);
  registrarHandlers(db);
  if (!URL_DEV) registrarProtocoloApp();
  crearVentana();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) crearVentana();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => {
  db?.close();
});
