const { app, BrowserWindow, dialog, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');

// ── Win10 / older GPU compatibility flags ─────────────────────────────────────
app.commandLine.appendSwitch('disable-gpu-sandbox');
app.commandLine.appendSwitch('disable-software-rasterizer');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-features', 'VaapiVideoDecoder');

let mainWin = null;

// ── Debug log file ────────────────────────────────────────────────────────────
const LOG_DIR  = app.getPath('userData');
const LOG_FILE = path.join(LOG_DIR, 'electron-debug.log');

function ensureLogDir() {
    try { fs.mkdirSync(LOG_DIR, { recursive: true }); } catch {}
}

function logE(msg) {
    const ts  = new Date().toISOString();
    const line = `[${ts}] ${msg}\n`;
    console.log(line.trim());
    try { fs.appendFileSync(LOG_FILE, line, 'utf8'); } catch {}
}

// ── Single Instance Lock ──────────────────────────────────────────────────────
const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
    ensureLogDir();
    logE('Đã có phiên bản ứng dụng đang chạy. Tự động chuyển sang cửa sổ đang chạy và thoát phiên bản mới.');
    app.exit(0);
}

function getAppIconPath() {
    const rootIcon = path.join(__dirname, 'icon.png');
    if (fs.existsSync(rootIcon)) return rootIcon;
    const assetsIcon = path.join(__dirname, 'assets', 'icon.png');
    if (fs.existsSync(assetsIcon)) return assetsIcon;
    return rootIcon;
}

function showMainWindow() {
    if (!mainWin || mainWin.isDestroyed()) return;
    if (mainWin.isMinimized()) {
        mainWin.restore();
    }
    if (!mainWin.isVisible()) {
        mainWin.show();
    }
    mainWin.focus();
    if (typeof mainWin.moveTop === 'function') {
        try { mainWin.moveTop(); } catch {}
    }
}

app.on('second-instance', () => {
    showMainWindow();
});

// ── Backend & IPC đã bị vô hiệu hoá ───────────────────────────────────────────
const DISABLED_RESPONSE = { ok: false, error: 'Ứng dụng ngưng hỗ trợ macro' };

function startPython() {
    logE('Backend đã bị vô hiệu hoá: Ứng dụng ngưng hỗ trợ macro.');
}

function stopPython() {
    return Promise.resolve();
}

ipcMain.handle('get-unlocker-config', async () => DISABLED_RESPONSE);
ipcMain.handle('save-unlocker-config', async () => DISABLED_RESPONSE);
ipcMain.handle('launch-game', async () => DISABLED_RESPONSE);
ipcMain.handle('select-game-path', async () => null);
ipcMain.handle('select-banner-image', async () => null);
ipcMain.handle('get-app-version', async () => {
    try {
        const versionPath = path.join(__dirname, 'version.json');
        if (fs.existsSync(versionPath)) {
            const data = JSON.parse(fs.readFileSync(versionPath, 'utf8'));
            return data.version || '1.2.3';
        }
    } catch {}
    return '1.2.3';
});
ipcMain.handle('check-for-update', async () => ({ hasUpdate: false }));
ipcMain.handle('start-update-download', async () => DISABLED_RESPONSE);
ipcMain.handle('cancel-update-download', async () => DISABLED_RESPONSE);
ipcMain.handle('apply-update-and-restart', async () => DISABLED_RESPONSE);
ipcMain.handle('get-update-state', async () => ({ state: 'IDLE', updateInfo: null, stats: {} }));
ipcMain.handle('open-external-url', async () => DISABLED_RESPONSE);
ipcMain.handle('quit-app', async () => {
    app.quit();
});

async function createWindow() {
    mainWin = new BrowserWindow({
        width: 960,
        height: 620,
        backgroundColor: '#090d16',
        icon: getAppIconPath(),
        show: false,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: false,
            preload: path.join(__dirname, 'preload.js')
        }
    });

    mainWin.loadFile('db.html');
    mainWin.removeMenu();

    mainWin.once('ready-to-show', () => {
        mainWin.show();
    });

    mainWin.webContents.on('will-navigate', (event, url) => {
        if (url.startsWith('http://') || url.startsWith('https://')) {
            event.preventDefault();
        }
    });

    mainWin.webContents.on('render-process-gone', (event, details) => {
        logE(`Renderer crashed: reason=${details.reason}, exitCode=${details.exitCode}`);
        if (details.reason === 'killed' || details.reason === 'oom') {
            setTimeout(() => { try { mainWin.reload(); } catch {} }, 1000);
        } else {
            dialog.showErrorBox(
                'Renderer Crash',
                `Giao diện bị crash:\nReason: ${details.reason}\nExitCode: ${details.exitCode}`
            );
        }
    });
}

app.whenReady().then(async () => {
    ensureLogDir();
    logE(`Log file: ${LOG_FILE}`);
    startPython();
    await createWindow();

    app.on('activate', () => {
        if (mainWin && !mainWin.isDestroyed()) {
            showMainWindow();
        } else if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    app.quit();
});
