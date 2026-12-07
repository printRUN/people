'use strict';

const {
  app,
  BrowserWindow,
  Menu,
  Tray,
  nativeImage,
  ipcMain,
  screen,
  powerMonitor,
  globalShortcut,
  shell,
  dialog,
} = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const aiService = require('./ai-service');

const WINDOW_WIDTH = 380;
const WINDOW_HEIGHT = 560;
const MIN_PET_SCALE = 0.8;
const MAX_PET_SCALE = 1.5;
let petScale = 1;

function getWindowDimensions(scale = petScale) {
  const safeScale = Math.min(MAX_PET_SCALE, Math.max(MIN_PET_SCALE, Number(scale) || 1));
  return {
    width: Math.round(WINDOW_WIDTH * safeScale),
    height: Math.round(WINDOW_HEIGHT * safeScale),
    scale: safeScale,
  };
}
const STARTUP_LOG_FILE = path.join(process.env.APPDATA || __dirname, 'Anian', 'startup.log');

function startupLog(message) {
  try {
    fs.mkdirSync(path.dirname(STARTUP_LOG_FILE), { recursive: true });
    fs.appendFileSync(STARTUP_LOG_FILE, `[${new Date().toISOString()}] ${message}\n`, 'utf8');
  } catch {
    // Logging must never prevent the app from starting.
  }
}

try {
  fs.mkdirSync(path.dirname(STARTUP_LOG_FILE), { recursive: true });
  fs.writeFileSync(STARTUP_LOG_FILE, '', 'utf8');
} catch {
  // Ignore an unwritable log location.
}

process.on('uncaughtException', (error) => {
  startupLog(`uncaughtException: ${error?.stack || error}`);
});
process.on('unhandledRejection', (reason) => {
  startupLog(`unhandledRejection: ${reason?.stack || reason}`);
});

startupLog(`launch argv=${JSON.stringify(process.argv)}`);
startupLog(`execPath=${process.execPath}`);
startupLog(`cwd=${process.cwd()}`);
startupLog(
  `electron=${process.versions.electron} chrome=${process.versions.chrome} runAsNode=${process.env.ELECTRON_RUN_AS_NODE || ''}`,
);

const argv = process.argv.slice(1);
const shotIndex = argv.findIndex((value) => value.startsWith('--screenshot='));
const screenshotPath = shotIndex >= 0 ? argv[shotIndex].slice('--screenshot='.length) : null;
const shotArg = argv.find((value) => value.startsWith('--shot='));
const shotMode = shotArg ? shotArg.slice('--shot='.length) : 'scene';
const isDemo = Boolean(screenshotPath) || argv.includes('--demo');
const isDev = !app.isPackaged;

if (screenshotPath) {
  // Capture at 2x so the exported stills look crisp on every display.
  app.commandLine.appendSwitch('force-device-scale-factor', '2');
}

app.setName('阿念');
app.setAppUserModelId('com.anian.desktoppet');

let mainWindow = null;
let tray = null;
let peekWindow = null;
let peekDrag = null;
let closingPeek = false;
let isQuitting = false;
let dragSession = null;
let alwaysOnTop = true;
let setupMode = false;
let overlayMode = false;
let contextMenuOpen = false;
let cursorWatchTimer = null;
let clickThroughActive = null;
let petName = '阿念';

function getBoundsFile() {
  return path.join(app.getPath('userData'), 'window-bounds-v1.json');
}

function getStateFile() {
  return path.join(app.getPath('userData'), 'anian-state-v1.json');
}

function readSavedBounds() {
  try {
    const raw = JSON.parse(fs.readFileSync(getBoundsFile(), 'utf8'));
    if (Number.isFinite(raw.x) && Number.isFinite(raw.y) && raw.width && raw.height) {
      return raw;
    }
  } catch {
    // First run (or a stale/corrupt file) — fall through to the default spot.
  }
  return null;
}

function defaultBounds() {
  const area = screen.getPrimaryDisplay().workArea;
  const size = getWindowDimensions();
  return {
    x: Math.round(area.x + area.width - size.width - 24),
    y: Math.round(area.y + area.height - size.height - 10),
    width: size.width,
    height: size.height,
  };
}

function applyPetScale(value) {
  const size = getWindowDimensions(value);
  petScale = size.scale;
  if (!mainWindow || mainWindow.isDestroyed()) return petScale;
  const old = mainWindow.getBounds();
  const right = old.x + old.width;
  const bottom = old.y + old.height;
  const display = screen.getDisplayNearestPoint({
    x: Math.round(old.x + old.width / 2),
    y: Math.round(old.y + old.height / 2),
  });
  const area = display.workArea;
  const x = Math.round(
    Math.min(Math.max(right - size.width, area.x), area.x + area.width - size.width),
  );
  const y = Math.round(
    Math.min(Math.max(bottom - size.height, area.y), area.y + area.height - size.height),
  );
  try {
    mainWindow.webContents.setZoomFactor(size.scale);
  } catch {
    // Zoom is cosmetic; keep the window usable if the renderer is not ready.
  }
  mainWindow.setMinimumSize(size.width, size.height);
  mainWindow.setMaximumSize(size.width, size.height);
  mainWindow.setBounds({ x, y, width: size.width, height: size.height }, false);
  saveBounds();
  startupLog(`pet scale=${size.scale} bounds=${x},${y} ${size.width}x${size.height}`);
  return size.scale;
}

function isBoundsOnScreen(bounds) {
  return screen.getAllDisplays().some((display) => {
    const area = display.workArea;
    const overlapX = Math.min(bounds.x + bounds.width, area.x + area.width) - Math.max(bounds.x, area.x);
    const overlapY = Math.min(bounds.y + bounds.height, area.y + area.height) - Math.max(bounds.y, area.y);
    return overlapX > 160 && overlapY > 160;
  });
}

function getInitialBounds() {
  const saved = readSavedBounds();
  const size = getWindowDimensions();
  if (saved && isBoundsOnScreen(saved)) {
    return {
      x: Math.round(saved.x),
      y: Math.round(saved.y),
      width: size.width,
      height: size.height,
    };
  }
  return defaultBounds();
}

function saveBounds() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  try {
    const bounds = mainWindow.getBounds();
    fs.mkdirSync(path.dirname(getBoundsFile()), { recursive: true });
    fs.writeFileSync(getBoundsFile(), JSON.stringify(bounds), 'utf8');
  } catch {
    // Losing the window position is harmless.
  }
}

function clampWindowPosition(x, y) {
  if (!mainWindow || mainWindow.isDestroyed()) return { x, y };
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayNearestPoint({ x, y });
  const area = display.workArea;
  return {
    x: Math.round(
      Math.min(Math.max(x, area.x), area.x + area.width - bounds.width),
    ),
    y: Math.round(
      Math.min(Math.max(y, area.y), area.y + area.height - bounds.height),
    ),
  };
}

function createWindow() {
  clickThroughActive = null;
  const bounds = isDemo ? defaultBounds() : getInitialBounds();
  const size = getWindowDimensions();
  mainWindow = new BrowserWindow({
    ...bounds,
    width: size.width,
    height: size.height,
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop,
    hasShadow: false,
    thickFrame: false,
    roundedCorners: false,
    show: false,
    title: '阿念',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      spellcheck: false,
    },
  });

  mainWindow.setAlwaysOnTop(alwaysOnTop, 'floating');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setResizable(false);
  mainWindow.setMinimumSize(size.width, size.height);
  mainWindow.setMaximumSize(size.width, size.height);

  mainWindow.on('resize', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    const bounds = mainWindow.getBounds();
    const expected = getWindowDimensions();
    if (bounds.width > expected.width + 4 || bounds.height > expected.height + 4) {
      startupLog(`window unexpectedly resized bounds=${JSON.stringify(bounds)}`);
    }
  });

  const query = new URLSearchParams();
  if (isDemo) query.set('demo', '1');
  if (screenshotPath) {
    query.set('shot', shotMode);
    query.set('static', '1');
  }
  startupLog(`loadFile=${path.join(__dirname, 'renderer', 'index.html')} search=${query.toString()}`);
  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'), { search: query.toString() });

  const readyFallback = setTimeout(() => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    startupLog('ready-to-show timeout; forcing window visible');
    if (!mainWindow.isVisible()) mainWindow.showInactive();
  }, 6000);

  mainWindow.once('ready-to-show', () => {
    clearTimeout(readyFallback);
    startupLog('ready-to-show');
    if (screenshotPath) {
      mainWindow.showInactive();
      return;
    }
    makeWindowClickThrough(!setupMode);
    mainWindow.showInactive();
  });

  mainWindow.webContents.on('did-fail-load', (_event, code, description, url, isMainFrame) => {
    startupLog(`did-fail-load code=${code} description=${description} url=${url} main=${isMainFrame}`);
    if (isMainFrame && !screenshotPath) {
      try {
        dialog.showErrorBox('阿念启动失败', `页面加载失败：${description} (${code})`);
      } catch {
        // Ignore dialog errors.
      }
    }
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    startupLog(`render-process-gone reason=${details?.reason} exitCode=${details?.exitCode}`);
    if (!screenshotPath && details?.reason === 'crashed') {
      try {
        dialog.showErrorBox(
          '阿念渲染进程崩溃',
          '桌宠页面没有成功渲染。请关掉这个进程，再双击启动阿念.bat。',
        );
      } catch {
        // Ignore dialog errors.
      }
    }
  });

  mainWindow.webContents.on('preload-error', (_event, preloadPath, error) => {
    startupLog(`preload-error path=${preloadPath} error=${error?.stack || error}`);
  });

  mainWindow.webContents.on('console-message', (...args) => {
    const details = typeof args[1] === 'object' ? args[1] : null;
    const level = details ? details.level : args[1];
    const message = details ? details.message : args[2];
    const numericLevel = Number(level);
    const isProblem = Number.isFinite(numericLevel) ? numericLevel >= 2 : level === 'error';
    if (isProblem) startupLog(`renderer console level=${level}: ${message}`);
  });

  mainWindow.on('moved', () => {
    // Keep the last position across launches without writing on every frame.
    clearTimeout(saveBounds._timer);
    saveBounds._timer = setTimeout(saveBounds, 500);
  });

  mainWindow.on('hide', () => {
    makeWindowClickThrough(true);
    mainWindow?.webContents.send('ui:command', { type: 'hidden' });
  });

  mainWindow.on('close', (event) => {
    if (isQuitting || screenshotPath) return;
    event.preventDefault();
    mainWindow.hide();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.on('did-finish-load', () => {
    startupLog('did-finish-load');
    if (!screenshotPath) return;
    setTimeout(async () => {
      try {
        const image = await mainWindow.webContents.capturePage();
        fs.mkdirSync(path.dirname(screenshotPath), { recursive: true });
        fs.writeFileSync(screenshotPath, image.toPNG());
      } catch (error) {
        console.error('[screenshot] failed:', error);
      } finally {
        isQuitting = true;
        app.quit();
      }
    }, 2400);
  });
}

function makeWindowClickThrough(ignore) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (clickThroughActive === ignore) return;
  clickThroughActive = ignore;
  startupLog(`click-through=${ignore}`);
  if (ignore) {
    mainWindow.setIgnoreMouseEvents(true, { forward: true });
  } else {
    mainWindow.setIgnoreMouseEvents(false);
  }
}

function startCursorWatch() {
  if (cursorWatchTimer || isDemo) return;
  let lastInside = null;
  // Forwarded mousemove events are not reliable for a transparent, inactive
  // window on every Windows/Electron combination. Poll the cursor and make the
  // window interactive as soon as it enters the pet window, so the user can
  // always grab the character and click the pet controls.
  cursorWatchTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed() || !mainWindow.isVisible()) return;
    if (setupMode || overlayMode || contextMenuOpen || dragSession) return;
    const cursor = screen.getCursorScreenPoint();
    const bounds = mainWindow.getBounds();
    const inside =
      cursor.x >= bounds.x &&
      cursor.x < bounds.x + bounds.width &&
      cursor.y >= bounds.y &&
      cursor.y < bounds.y + bounds.height;
    if (inside !== lastInside) {
      lastInside = inside;
      startupLog(
        `cursor inside=${inside} cursor=${cursor.x},${cursor.y} bounds=${JSON.stringify(bounds)}`,
      );
    }
    makeWindowClickThrough(!inside);
  }, 60);
}

function closePeekWindow() {
  if (!peekWindow) return;
  peekDrag = null;
  const win = peekWindow;
  peekWindow = null;
  closingPeek = true;
  try {
    if (!win.isDestroyed()) win.destroy();
  } catch {
    // ignore
  } finally {
    closingPeek = false;
  }
}

function showPeekWindow() {
  if (peekWindow || !mainWindow || mainWindow.isDestroyed()) return;
  const bounds = mainWindow.getBounds();
  const display = screen.getDisplayNearestPoint({
    x: Math.round(bounds.x + bounds.width / 2),
    y: Math.round(bounds.y + bounds.height / 2),
  });
  const area = display.workArea;
  const width = 76;
  const height = 76;
  const x = Math.round(
    Math.min(
      Math.max(bounds.x + bounds.width - width - 4, area.x),
      area.x + area.width - width,
    ),
  );
  const y = Math.round(
    Math.min(
      Math.max(bounds.y + bounds.height - height - 4, area.y),
      area.y + area.height - height,
    ),
  );
  peekWindow = new BrowserWindow({
    x,
    y,
    width,
    height,
    frame: false,
    transparent: true,
    resizable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'peek-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  peekWindow.setAlwaysOnTop(true, 'floating');
  peekWindow.setMenuBarVisibility(false);
  const clampPeekToDisplay = () => {
    if (!peekWindow || peekWindow.isDestroyed()) return;
    const current = peekWindow.getBounds();
    const display = screen.getDisplayNearestPoint({
      x: Math.round(current.x + current.width / 2),
      y: Math.round(current.y + current.height / 2),
    });
    const area = display.workArea;
    const x = Math.round(
      Math.min(Math.max(current.x, area.x), area.x + area.width - current.width),
    );
    const y = Math.round(
      Math.min(Math.max(current.y, area.y), area.y + area.height - current.height),
    );
    if (x !== current.x || y !== current.y) {
      peekWindow.setBounds({ x, y, width: current.width, height: current.height }, false);
    }
  };
  peekWindow.on('move', clampPeekToDisplay);
  peekWindow.once('ready-to-show', () => {
    if (peekWindow && !peekWindow.isDestroyed()) {
      clampPeekToDisplay();
      peekWindow.showInactive();
    }
  });
  peekWindow.on('closed', () => {
    peekWindow = null;
    if (!closingPeek && !isQuitting && mainWindow && !mainWindow.isVisible()) {
      showMainWindow();
    }
  });
  peekWindow.loadFile(path.join(__dirname, 'renderer', 'peek.html'));
  startupLog(`peek window shown at ${x},${y}`);
}

function showMainWindow() {
  if (!mainWindow) createWindow();
  if (!mainWindow) return;
  const peekBounds =
    peekWindow && !peekWindow.isDestroyed() ? peekWindow.getBounds() : null;
  closePeekWindow();
  if (mainWindow.isMinimized()) mainWindow.restore();
  if (peekBounds) {
    const size = getWindowDimensions();
    const display = screen.getDisplayNearestPoint({
      x: Math.round(peekBounds.x + peekBounds.width / 2),
      y: Math.round(peekBounds.y + peekBounds.height / 2),
    });
    const area = display.workArea;
    const x = Math.round(
      Math.min(
        Math.max(peekBounds.x + peekBounds.width / 2 - size.width / 2, area.x),
        area.x + area.width - size.width,
      ),
    );
    const y = Math.round(
      Math.min(
        Math.max(peekBounds.y + peekBounds.height / 2 - size.height / 2, area.y),
        area.y + area.height - size.height,
      ),
    );
    mainWindow.setBounds({ x, y, width: size.width, height: size.height }, false);
    saveBounds();
    startupLog(`show: window moved to peek position ${x},${y}`);
  } else if (!isBoundsOnScreen(mainWindow.getBounds())) {
    startupLog('show: window was off-screen; moving to the default corner');
    mainWindow.setBounds(defaultBounds());
  }
  mainWindow.show();
  mainWindow.moveTop();
  mainWindow.focus();
  mainWindow.webContents.send('ui:command', { type: 'shown' });
}

function hideMainWindow() {
  if (!mainWindow) return;
  mainWindow.hide();
  showPeekWindow();
}

function requestQuit() {
  if (isQuitting) return;
  if (!mainWindow || mainWindow.isDestroyed()) {
    isQuitting = true;
    app.quit();
    return;
  }
  // Give the renderer a beat to flush the save before the process goes away.
  mainWindow.webContents.send('ui:command', { type: 'prepare-quit' });
  setTimeout(() => {
    isQuitting = true;
    app.quit();
  }, 320);
}

function petCommand(type) {
  showMainWindow();
  if (!mainWindow) return;
  setTimeout(() => {
    mainWindow?.webContents.send('ui:command', { type });
  }, 80);
}

function buildTrayMenu() {
  return Menu.buildFromTemplate([
    {
      label: '和它说说话',
      click: () => petCommand('chat'),
    },
    {
      label: '看看它的心事',
      click: () => petCommand('mind'),
    },
    { type: 'separator' },
    {
      label: mainWindow?.isVisible() ? '让它先躲一下' : `叫${petName}出来`,
      click: () => {
        if (mainWindow?.isVisible()) hideMainWindow();
        else showMainWindow();
      },
    },
    {
      label: '始终置顶',
      type: 'checkbox',
      checked: alwaysOnTop,
      click: (item) => {
        alwaysOnTop = item.checked;
        mainWindow?.setAlwaysOnTop(alwaysOnTop, 'floating');
        mainWindow?.webContents.send('ui:command', { type: 'always-on-top', value: alwaysOnTop });
      },
    },
    { type: 'separator' },
    {
      label: `退出${petName}`,
      click: () => {
        requestQuit();
      },
    },
  ]);
}

function updateTray() {
  if (!tray) return;
  tray.setToolTip(`${petName} · 住在桌面上的小人`);
}

function createTray() {
  const candidates =
    process.platform === 'win32'
      ? ['icon.ico', 'tray.png', 'icon.png']
      : ['tray.png', 'icon.png'];
  let image = nativeImage.createEmpty();
  for (const candidate of candidates) {
    const next = nativeImage.createFromPath(path.join(__dirname, 'assets', candidate));
    if (!next.isEmpty()) {
      image = next;
      break;
    }
  }
  if (image.isEmpty()) {
    startupLog('tray icon could not be loaded; app continues without tray');
    return;
  }
  try {
    tray = new Tray(process.platform === 'win32' ? image : image.resize({ width: 20, height: 20 }));
  } catch (error) {
    startupLog(`tray creation failed: ${error?.stack || error}`);
    tray = null;
    return;
  }
  tray.setToolTip(`${petName} · 住在桌面上的小人`);
  tray.on('click', () => {
    // The icon often lives in the hidden-icons tray. A click should always
    // summon the pet; hiding is available from the right-click menu.
    showMainWindow();
  });
  tray.on('double-click', () => {
    showMainWindow();
  });
  tray.on('right-click', () => {
    updateTray();
    tray.popUpContextMenu(buildTrayMenu());
  });
  startupLog('tray icon created');
}

function showPetMenu() {
  if (!mainWindow) return;
  const menu = Menu.buildFromTemplate([
    { label: '和它说说话', click: () => petCommand('chat') },
    { label: '看看它的心事', click: () => petCommand('mind') },
    { label: '陪它安静一会儿', click: () => petCommand('quiet') },
    { type: 'separator' },
    {
      label: '让它先躲一下',
      click: () => hideMainWindow(),
    },
    {
      label: '重新回到桌角',
      click: () => {
        mainWindow.setBounds(defaultBounds());
        saveBounds();
        showMainWindow();
      },
    },
    { type: 'separator' },
    {
      label: `退出${petName}`,
      click: () => {
        requestQuit();
      },
    },
  ]);
  contextMenuOpen = true;
  makeWindowClickThrough(false);
  menu.popup({
    window: mainWindow,
    callback: () => {
      contextMenuOpen = false;
      if (!overlayMode && !setupMode) makeWindowClickThrough(true);
      startupLog('pet menu closed');
    },
  });
}

function registerIpc() {
  ipcMain.handle('state:load', async () => {
    const stateFile = getStateFile();
    try {
      const raw = await fs.promises.readFile(stateFile, 'utf8');
      return JSON.parse(raw);
    } catch {
      return null;
    }
  });

  ipcMain.handle('state:save', async (_event, state) => {
    if (!state || typeof state !== 'object') return false;
    const stateFile = getStateFile();
    const tempFile = `${stateFile}.tmp`;
    try {
      await fs.promises.mkdir(path.dirname(stateFile), { recursive: true });
      // Keep one backup of the previous save, in case the renderer writes a bad shape.
      try {
        await fs.promises.copyFile(stateFile, `${stateFile}.bak`);
      } catch {
        // no existing save yet
      }
      await fs.promises.writeFile(tempFile, JSON.stringify(state), 'utf8');
      await fs.promises.rename(tempFile, stateFile);
      return true;
    } catch (error) {
      console.error('[state] save failed', error);
      return false;
    }
  });

  ipcMain.handle('state:clear', async () => {
    const stateFile = getStateFile();
    try {
      await fs.promises.rm(stateFile, { force: true });
      await fs.promises.rm(`${stateFile}.bak`, { force: true });
      await fs.promises.rm(`${stateFile}.tmp`, { force: true });
      // Some Windows setups keep a deleted AppData file locked for a moment (or
      // refuse the unlink entirely). An empty file is parsed as "no state" by
      // the renderer, so the reset still takes effect on the next launch.
      await fs.promises.writeFile(stateFile, '', 'utf8');
      return true;
    } catch (error) {
      console.error('[state] clear failed', error);
      return false;
    }
  });

  ipcMain.on('window:ignore-mouse', (_event, ignore) => {
    if (overlayMode || setupMode || contextMenuOpen) {
      makeWindowClickThrough(false);
      return;
    }
    makeWindowClickThrough(Boolean(ignore));
  });

  ipcMain.on('window:setup-mode', (_event, active) => {
    setupMode = Boolean(active);
    // While a full-window setup screen is open, every pixel must be clickable.
    makeWindowClickThrough(!setupMode);
  });

  ipcMain.on('window:overlay-mode', (_event, active) => {
    overlayMode = Boolean(active);
    // Menus and panels open while the cursor is outside the window. Keep the
    // window interactive so the newly opened overlay can be clicked at once.
    if (overlayMode) makeWindowClickThrough(false);
    else makeWindowClickThrough(!setupMode);
  });

  ipcMain.on('pet:scale', (_event, value) => {
    applyPetScale(value);
  });

  ipcMain.on('drag:start', () => {
    if (!mainWindow) return;
    // Some Windows/Electron combinations can resize a frameless transparent
    // window while it is being moved programmatically. Lock the size back to
    // the fixed pet dimensions before recording the starting rectangle.
    const bounds = mainWindow.getBounds();
    const expected = getWindowDimensions();
    if (bounds.width > expected.width + 4 || bounds.height > expected.height + 4) {
      startupLog(`drag:start repaired size ${bounds.width}x${bounds.height}`);
      mainWindow.setBounds(
        {
          x: bounds.x,
          y: bounds.y,
          width: expected.width,
          height: expected.height,
        },
        false,
      );
    }
    const current = mainWindow.getBounds();
    const start = clampWindowPosition(current.x, current.y);
    if (start.x !== current.x || start.y !== current.y) {
      mainWindow.setBounds(
        {
          x: start.x,
          y: start.y,
          width: expected.width,
          height: expected.height,
        },
        false,
      );
    }
    dragSession = {
      startCursor: screen.getCursorScreenPoint(),
      startBounds: mainWindow.getBounds(),
    };
    startupLog(`drag:start bounds=${JSON.stringify(dragSession.startBounds)}`);
    mainWindow.setIgnoreMouseEvents(false);
  });

  ipcMain.on('drag:move', () => {
    if (!mainWindow || !dragSession) return;
    // Use the main-process cursor position rather than renderer screenX/screenY.
    // On a scaled Windows display, renderer CSS coordinates and Electron DIP
    // bounds can be in different units, which makes the window drift by a
    // constant offset while dragging.
    const cursor = screen.getCursorScreenPoint();
    const dx = cursor.x - dragSession.startCursor.x;
    const dy = cursor.y - dragSession.startCursor.y;
    const next = clampWindowPosition(dragSession.startBounds.x + dx, dragSession.startBounds.y + dy);
    const expected = getWindowDimensions();
    mainWindow.setBounds(
      {
        x: next.x,
        y: next.y,
        width: expected.width,
        height: expected.height,
      },
      false,
    );
  });

  ipcMain.on('drag:end', () => {
    if (!mainWindow) return;
    const bounds = mainWindow.getBounds();
    const expected = getWindowDimensions();
    const final = clampWindowPosition(bounds.x, bounds.y);
    if (
      bounds.width > expected.width + 4 ||
      bounds.height > expected.height + 4 ||
      final.x !== bounds.x ||
      final.y !== bounds.y
    ) {
      startupLog(`drag:end repaired bounds=${JSON.stringify(bounds)}`);
      mainWindow.setBounds(
        {
          x: final.x,
          y: final.y,
          width: expected.width,
          height: expected.height,
        },
        false,
      );
    }
    dragSession = null;
    saveBounds();
    startupLog(`drag:end bounds=${JSON.stringify(mainWindow.getBounds())}`);
  });

  ipcMain.on('context-menu:show', () => showPetMenu());

  ipcMain.handle('window:always-on-top', (_event, value) => {
    alwaysOnTop = Boolean(value);
    mainWindow?.setAlwaysOnTop(alwaysOnTop, 'floating');
    return alwaysOnTop;
  });

  ipcMain.handle('system:idle', () => {
    try {
      return powerMonitor.getSystemIdleTime();
    } catch {
      return 0;
    }
  });

  ipcMain.handle('ai:get-config', () => aiService.getPublicConfig());
  ipcMain.handle('ai:configure', (_event, payload) => aiService.configure(payload));
  ipcMain.handle('ai:test', () => aiService.testSaved());
  ipcMain.handle('ai:list-models', (_event, payload) => aiService.listModels(payload));
  ipcMain.handle('ai:complete', (_event, payload) => aiService.complete(payload));
  ipcMain.handle('ai:clear', () => aiService.clear());

  ipcMain.on('pet:name', (_event, name) => {
    const clean = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!clean) return;
    petName = clean;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setTitle(clean);
    }
    updateTray();
  });

  ipcMain.on('window:focus', () => {
    if (!mainWindow || mainWindow.isDestroyed()) return;
    if (!mainWindow.isVisible()) mainWindow.show();
    mainWindow.focus();
  });

  ipcMain.handle('app:login', (_event, value) => {
    if (!app.isPackaged) {
      return { ok: false, reason: 'dev' };
    }
    app.setLoginItemSettings({
      openAtLogin: Boolean(value),
      openAsHidden: false,
      args: [],
    });
    return { ok: true, value: app.getLoginItemSettings().openAtLogin };
  });

  ipcMain.handle('app:login-status', () => {
    if (!app.isPackaged) return { available: false, value: false };
    return { available: true, value: app.getLoginItemSettings().openAtLogin };
  });

  ipcMain.on('app:hide', () => hideMainWindow());
  ipcMain.on('app:quit', () => requestQuit());
  ipcMain.on('peek:restore', () => showMainWindow());
  ipcMain.on('peek:drag-start', (_event, point) => {
    if (!peekWindow || peekWindow.isDestroyed()) return;
    const x = Number(point?.x);
    const y = Number(point?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    peekDrag = {
      startScreen: { x, y },
      startBounds: peekWindow.getBounds(),
    };
  });
  ipcMain.on('peek:drag-move', (_event, point) => {
    if (!peekWindow || peekWindow.isDestroyed() || !peekDrag) return;
    const x = Number(point?.x);
    const y = Number(point?.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const { startScreen, startBounds } = peekDrag;
    const targetX = startBounds.x + (x - startScreen.x);
    const targetY = startBounds.y + (y - startScreen.y);
    const display = screen.getDisplayNearestPoint({
      x: Math.round(targetX + startBounds.width / 2),
      y: Math.round(targetY + startBounds.height / 2),
    });
    const area = display.workArea;
    const nextX = Math.round(
      Math.min(
        Math.max(targetX, area.x),
        area.x + area.width - startBounds.width,
      ),
    );
    const nextY = Math.round(
      Math.min(
        Math.max(targetY, area.y),
        area.y + area.height - startBounds.height,
      ),
    );
    peekWindow.setBounds(
      {
        x: nextX,
        y: nextY,
        width: startBounds.width,
        height: startBounds.height,
      },
      false,
    );
  });
  ipcMain.on('peek:drag-end', () => {
    peekDrag = null;
  });
  ipcMain.on('shell:open', (_event, url) => {
    if (typeof url === 'string' && /^https?:\/\//i.test(url)) shell.openExternal(url);
  });
  ipcMain.on('ui:notify-command', (_event, type) => {
    mainWindow?.webContents.send('ui:command', { type });
  });
}

if (!isDemo && !app.requestSingleInstanceLock()) {
  startupLog('single-instance lock denied; another instance is already running');
  app.quit();
} else {
  app.on('second-instance', () => {
    startupLog('second-instance received; showing existing window');
    showMainWindow();
  });

  app.whenReady()
    .then(() => {
      startupLog('app ready');
      try {
        startupLog(`appPath=${app.getAppPath()}`);
      } catch {
        // Ignore an appPath lookup failure.
      }
      Menu.setApplicationMenu(null);
      registerIpc();
      createWindow();
      startupLog('window created');
      createTray();
      startupLog('tray created');
      startCursorWatch();

      if (!screenshotPath) {
        globalShortcut.register('CommandOrControl+Alt+A', () => {
          if (mainWindow?.isVisible()) hideMainWindow();
          else showMainWindow();
        });
      }

      powerMonitor.on('resume', () => {
        mainWindow?.webContents.send('ui:command', { type: 'system-resume' });
      });
      powerMonitor.on('unlock-screen', () => {
        mainWindow?.webContents.send('ui:command', { type: 'system-resume' });
      });

      app.on('activate', () => {
        showMainWindow();
      });
    })
    .catch((error) => {
      startupLog(`whenReady/createWindow failed: ${error?.stack || error}`);
      try {
        dialog.showErrorBox('阿念启动失败', String(error?.message || error));
      } catch {
        // Ignore a dialog failure; the startup log still has the details.
      }
    });

  app.on('before-quit', () => {
    isQuitting = true;
    closePeekWindow();
    saveBounds();
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
  });

  app.on('window-all-closed', () => {
    if (screenshotPath) app.quit();
    // Otherwise keep living in the tray.
  });
}
