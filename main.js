const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, ipcMain, Menu, MenuItem, session, dialog } = require('electron');
const db = require('./database.js');

const AuthController = require('./controllers/AuthController');
const FichaController = require('./controllers/FichaController');
const CatalogoController = require('./controllers/CatalogoController');

function generarRespaldoSQLite(rutaDestino) {
  return new Promise((resolve, reject) => {
    try {
      // VACUUM INTO requiere que el archivo destino no exista previamente
      if (fs.existsSync(rutaDestino)) {
        fs.unlinkSync(rutaDestino);
      }
      const rutaEscapada = rutaDestino.replace(/'/g, "''");
      db.run(`VACUUM INTO '${rutaEscapada}'`, (err) => {
        if (err) reject(err);
        else resolve(rutaDestino);
      });
    } catch (error) {
      reject(error);
    }
  });
}

// Respaldo automático diario al iniciar Electron (conserva los últimos 7)
async function ejecutarRespaldoAutomatico() {
  try {
    const baseDir = app.isPackaged ? app.getPath('userData') : __dirname;
    const carpetaBackups = path.join(baseDir, 'backups');
    if (!fs.existsSync(carpetaBackups)) {
      fs.mkdirSync(carpetaBackups, { recursive: true });
    }

    const hoy = new Date().toISOString().slice(0, 10); // YYYY-MM-DD
    const archivoHoy = path.join(carpetaBackups, `auto_fichas_${hoy}.db`);

    await generarRespaldoSQLite(archivoHoy);

    // Eliminar respaldos automáticos antiguos (mantener máximo 7)
    const archivos = fs.readdirSync(carpetaBackups)
      .filter(f => f.startsWith('auto_fichas_') && f.endsWith('.db'))
      .sort()
      .reverse();

    archivos.slice(7).forEach(antiguo => {
      fs.unlinkSync(path.join(carpetaBackups, antiguo));
    });
  } catch (error) {
    console.error('Error en respaldo automático:', error);
  }
}

// Manejador para el botón "Respaldar Base de Datos" en el panel Admin
ipcMain.handle('respaldar-bd', async (event) => {
  try {
    const ahora = new Date();
    const fecha = ahora.toISOString().slice(0, 10);
    const hora = ahora.toTimeString().slice(0, 5).replace(':', '-');
    const nombreSugerido = `respaldo_fichas_${fecha}_${hora}.db`;

    const ventanaActual = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(ventanaActual, {
      title: 'Guardar respaldo de base de datos',
      defaultPath: path.join(app.getPath('documents'), nombreSugerido),
      filters: [{ name: 'Base de datos SQLite', extensions: ['db'] }]
    });

    if (canceled || !filePath) {
      return { success: false, canceled: true };
    }

    await generarRespaldoSQLite(filePath);
    return { success: true, filePath };
  } catch (error) {
    console.error('Error al respaldar BD:', error);
    return { success: false, message: error.message };
  }
});

ipcMain.handle('restaurar-bd', async (event) => {
  try {
    const ventanaActual = BrowserWindow.fromWebContents(event.sender);
    const baseDir = app.isPackaged ? app.getPath('userData') : __dirname;
    const carpetaBackups = path.join(baseDir, 'backups');
    const rutaDBActiva = path.join(baseDir, 'fichas.db');

    const { canceled, filePaths } = await dialog.showOpenDialog(ventanaActual, {
      title: 'Seleccionar respaldo de base de datos (.db)',
      defaultPath: fs.existsSync(carpetaBackups) ? carpetaBackups : app.getPath('documents'),
      properties: ['openFile'],
      filters: [{ name: 'Base de datos SQLite', extensions: ['db'] }]
    });

    if (canceled || !filePaths.length) {
      return { success: false, canceled: true };
    }

    const archivoSeleccionado = filePaths[0];

    // 1. Verificar que realmente sea un archivo SQLite válido (cabecera de 16 bytes)
    const fd = fs.openSync(archivoSeleccionado, 'r');
    const buffer = Buffer.alloc(16);
    fs.readSync(fd, buffer, 0, 16, 0);
    fs.closeSync(fd);

    if (buffer.toString('utf8') !== 'SQLite format 3\0') {
      return { success: false, message: 'El archivo seleccionado no es una base de datos SQLite válida.' };
    }

    // 2. Crear respaldo de seguridad previo antes de sobrescribir
    if (!fs.existsSync(carpetaBackups)) {
      fs.mkdirSync(carpetaBackups, { recursive: true });
    }
    const marcaTiempo = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const respaldoPrevio = path.join(carpetaBackups, `pre_restauracion_${marcaTiempo}.db`);
    await generarRespaldoSQLite(respaldoPrevio);

    // 3. Cerrar la conexión actual para liberar fichas.db en Windows
    await new Promise((resolve, reject) => {
      db.close((err) => (err ? reject(err) : resolve()));
    });

    // 4. Reemplazar el archivo activo y limpiar temporales WAL/SHM si existen
    fs.copyFileSync(archivoSeleccionado, rutaDBActiva);
    for (const ext of ['-wal', '-shm']) {
      if (fs.existsSync(rutaDBActiva + ext)) {
        fs.unlinkSync(rutaDBActiva + ext);
      }
    }

    return { success: true };
  } catch (error) {
    console.error('Error al restaurar BD:', error);
    return { success: false, message: error.message };
  }
});

ipcMain.on('reiniciar-app', () => {
  app.relaunch();
  app.quit();
});

ipcMain.handle('exportar-csv', async (event, contenido, nombreSugerido) => {
  try {
    const ventanaActual = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(ventanaActual, {
      title: 'Exportar reporte de fichas a Excel (CSV)',
      defaultPath: path.join(app.getPath('documents'), nombreSugerido || 'reporte_fichas.csv'),
      filters: [{ name: 'Archivo CSV (Excel)', extensions: ['csv'] }]
    });

    if (canceled || !filePath) {
      return { success: false, canceled: true };
    }

    fs.writeFileSync(filePath, contenido, 'utf8');
    return { success: true, filePath };
  } catch (error) {
    console.error('Error al exportar CSV:', error);
    return { success: false, message: error.message };
  }
});


ipcMain.handle('exportar-pdf', async (event, htmlContenido, nombreSugerido, rectMapa) => {
  let ventanaPDF = null;
  let rutaTempHTML = null;

  try {
    const ventanaActual = BrowserWindow.fromWebContents(event.sender);
    const { canceled, filePath } = await dialog.showSaveDialog(ventanaActual, {
      title: 'Guardar reporte estadístico en PDF',
      defaultPath: path.join(app.getPath('documents'), nombreSugerido || 'estadisticas_actividad.pdf'),
      filters: [{ name: 'Documento PDF', extensions: ['pdf'] }]
    });

    if (canceled || !filePath) {
      return { success: false, canceled: true };
    }

    let htmlFinal = htmlContenido;

    // Capturar el mapa visible en pantalla si tiene dimensiones válidas
    if (rectMapa && rectMapa.width > 0 && rectMapa.height > 0) {
      const captura = await ventanaActual.webContents.capturePage(rectMapa);
      const dataUrlMapa = captura.toDataURL();
      htmlFinal = htmlFinal.replace('{{IMAGEN_MAPA}}', dataUrlMapa);
    } else {
      htmlFinal = htmlFinal.replace('{{IMAGEN_MAPA}}', '');
    }

    // 1. Logo fijo de la dependencia (assets/logo.png)
    const rutaLogo = path.join(__dirname, 'assets', 'logo.png');
    const logoInstBase64 = fs.existsSync(rutaLogo)
      ? `data:image/png;base64,${fs.readFileSync(rutaLogo).toString('base64')}`
      : '';
    htmlFinal = htmlFinal.replace('{{LOGO_INSTITUCIONAL}}', logoInstBase64);

    // 2. Logo dinámico del municipio (userData/logo-municipio.png)
    const rutaMuni = rutaLogoMunicipio();
    const logoMuniBase64 = fs.existsSync(rutaMuni)
      ? `data:image/png;base64,${fs.readFileSync(rutaMuni).toString('base64')}`
      : '';
    htmlFinal = htmlFinal.replace('{{LOGO_MUNICIPIO}}', logoMuniBase64);

    rutaTempHTML = path.join(app.getPath('temp'), `reporte_temp_${Date.now()}.html`);
    fs.writeFileSync(rutaTempHTML, htmlFinal, 'utf8');

    ventanaPDF = new BrowserWindow({
      show: false,
      webPreferences: {
        devTools: !app.isPackaged,
        offscreen: true
      }
    });

    await ventanaPDF.loadFile(rutaTempHTML);

    const pdfBuffer = await ventanaPDF.webContents.printToPDF({
      printBackground: true,
      pageSize: 'Letter',
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: `
        <div style="width: 100%; font-family: 'Segoe UI', Arial, sans-serif; font-size: 8.5px; color: #64748b; padding: 0 14mm; border-top: 1px solid #e2e8f0; padding-top: 4px; display: flex; justify-content: space-between; align-items: center;">
          <span><strong style="color: #1e3a8a;">SIGNO ZACÍ</strong> • Sistema Integral de Gestión de Novedades Operativas</span>
          <span>Página <span class="pageNumber"></span> de <span class="totalPages"></span></span>
        </div>
      `
    });

    fs.writeFileSync(filePath, pdfBuffer);
    return { success: true, filePath };
  } catch (error) {
    console.error('Error al exportar PDF:', error);
    return { success: false, message: error.message };
  } finally {
    if (ventanaPDF && !ventanaPDF.isDestroyed()) {
      ventanaPDF.destroy();
    }
    if (rutaTempHTML && fs.existsSync(rutaTempHTML)) {
      try { fs.unlinkSync(rutaTempHTML); } catch (_) { }
    }
  }
});

function createWindow() {
  const win = new BrowserWindow({
    width: 800,
    height: 600,
    title: 'SIGNO ZACÍ',
    icon: path.join(__dirname, 'assets', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: true
    }
  });

  if (app.isPackaged) {
    win.removeMenu();
  }

  win.webContents.on('context-menu', (event, params) => {
    const menu = new Menu();

    // Sugerencias de corrección si se hizo clic sobre una palabra subrayada
    for (const suggestion of params.dictionarySuggestions) {
      menu.append(new MenuItem({
        label: suggestion,
        click: () => win.webContents.replaceMisspelling(suggestion)
      }));
    }

    // Permitir guardar nombres locales o términos propios en el diccionario
    if (params.misspelledWord) {
      if (params.dictionarySuggestions.length > 0) {
        menu.append(new MenuItem({ type: 'separator' }));
      }
      menu.append(new MenuItem({
        label: `Agregar "${params.misspelledWord}" al diccionario`,
        click: () => win.webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord)
      }));
      menu.append(new MenuItem({ type: 'separator' }));
    }

    // Opciones estándar de edición
    if (params.isEditable) {
      menu.append(new MenuItem({ label: 'Cortar', role: 'cut', enabled: params.editFlags.canCut }));
      menu.append(new MenuItem({ label: 'Copiar', role: 'copy', enabled: params.editFlags.canCopy }));
      menu.append(new MenuItem({ label: 'Pegar', role: 'paste', enabled: params.editFlags.canPaste }));
    } else if (params.selectionText) {
      menu.append(new MenuItem({ label: 'Copiar', role: 'copy' }));
    }

    if (menu.items.length > 0) {
      menu.popup();
    }
  });

  win.maximize();

  win.loadFile('login/index.html');
}

app.whenReady().then(() => {
  ejecutarRespaldoAutomatico();
  session.defaultSession.setSpellCheckerLanguages(['es-MX', 'es']);

  createWindow();

  // Autenticación y Usuarios
  ipcMain.handle('login-attempt', AuthController.login);
  ipcMain.handle('obtener-usuarios', AuthController.obtenerUsuarios);
  ipcMain.handle('editar-usuario', AuthController.editarUsuario);
  ipcMain.handle('cambiar-password', AuthController.cambiarPassword);
  ipcMain.handle('cambiar-estado-usuario', AuthController.cambiarEstadoUsuario);
  ipcMain.handle('registrar-usuario', AuthController.registrar);
  ipcMain.handle('cambiar-rol-usuario', AuthController.cambiarRolUsuario);

  // Fichas
  ipcMain.handle('guardar-ficha', FichaController.guardarFicha);
  ipcMain.handle('obtener-fichas', FichaController.listarFichas);

  // Catálogos Dinámicos
  ipcMain.handle('obtener-catalogos', CatalogoController.obtenerCatalogos);
  ipcMain.handle('agregar-unidad', CatalogoController.agregarUnidad);
  ipcMain.handle('eliminar-unidad', CatalogoController.eliminarUnidad);
  ipcMain.handle('agregar-auxilio', CatalogoController.agregarAuxilio);
  ipcMain.handle('eliminar-auxilio', CatalogoController.eliminarAuxilio);
  ipcMain.handle('agregar-medio', CatalogoController.agregarMedio);
  ipcMain.handle('eliminar-medio', CatalogoController.eliminarMedio);
  ipcMain.handle('agregar-colonia', CatalogoController.agregarColonia);
  ipcMain.handle('eliminar-colonia', CatalogoController.eliminarColonia);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('actualizar-ficha', async (event, ficha) => {
  return new Promise((resolve) => {
    const query = `
            UPDATE fichas 
            SET titulo = ?,
                tipo_auxilio = ?, 
                descripcion = ?, 
                unidad = ?, 
                estado = ?, 
                veracidad = ?, 
                fecha = ?, 
                hora = ?, 
                medio = ?, 
                direccion = ?, 
                colonia = ?,
                latitud = ?,
                longitud = ?
            WHERE id = ?
        `;

    const params = [
      ficha.tipoAuxilio,
      ficha.tipoAuxilio,
      ficha.descripcion,
      ficha.unidad,
      ficha.estado,
      ficha.veracidad,
      ficha.fecha,
      ficha.hora,
      ficha.medio,
      ficha.direccion,
      ficha.colonia,
      ficha.latitud || '',
      ficha.longitud || '',
      ficha.id
    ];

    db.run(query, params, function (err) {
      if (err) {
        console.error('Error al actualizar ficha en SQLite:', err);
        resolve({ success: false, message: err.message });
      } else {
        resolve({ success: true, message: 'Ficha actualizada correctamente' });
      }
    });
  });
});

const rutaLogoMunicipio = () => path.join(app.getPath('userData'), 'logo-municipio.png');

ipcMain.handle('obtener-logo-municipio', async () => {
  try {
    const ruta = rutaLogoMunicipio();
    if (fs.existsSync(ruta)) {
      const base64 = fs.readFileSync(ruta).toString('base64');
      return { success: true, dataUrl: `data:image/png;base64,${base64}` };
    }
    return { success: true, dataUrl: '' };
  } catch (err) {
    return { success: false, message: err.message };
  }
});

ipcMain.handle('subir-logo-municipio', async () => {
  try {
    const res = await dialog.showOpenDialog({
      title: 'Seleccionar Logo del Municipio',
      properties: ['openFile'],
      filters: [{ name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg', 'webp'] }]
    });

    if (res.canceled || !res.filePaths.length) return { canceled: true };

    fs.copyFileSync(res.filePaths[0], rutaLogoMunicipio());
    const base64 = fs.readFileSync(rutaLogoMunicipio()).toString('base64');
    return { success: true, dataUrl: `data:image/png;base64,${base64}` };
  } catch (err) {
    return { success: false, message: err.message };
  }
});

ipcMain.handle('eliminar-logo-municipio', async () => {
  try {
    const ruta = rutaLogoMunicipio();
    if (fs.existsSync(ruta)) fs.unlinkSync(ruta);
    return { success: true };
  } catch (err) {
    return { success: false, message: err.message };
  }
});