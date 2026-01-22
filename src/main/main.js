const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const DatabaseService = require('../services/DatabaseService');
const AuthService = require('../services/AuthService');

let mainWindow;
let dbService;
let authService;

/**
 * إنشاء النافذة الرئيسية
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    fullscreen: true,  // وضع ملء الشاشة
    autoHideMenuBar: true,  // إخفاء شريط القوائم
    frame: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false
    },
    icon: path.join(__dirname, '../../assets/icon.png')
  });

  // إخفاء القائمة نهائياً
  mainWindow.setMenu(null);

  // تحميل صفحة تسجيل الدخول
  mainWindow.loadFile(path.join(__dirname, '../renderer/login.html'));

  // فتح DevTools في وضع التطوير فقط
  if (process.argv.includes('--dev')) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

/**
 * عند جاهزية التطبيق
 */
app.whenReady().then(() => {
  // تهيئة قاعدة البيانات
  dbService = new DatabaseService();
  dbService.initialize();

  // تهيئة خدمة المصادقة
  authService = new AuthService(dbService);

  // إنشاء النافذة
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

/**
 * عند إغلاق جميع النوافذ
 */
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

/**
 * IPC Handlers - معالجات الاتصال بين العمليات
 */

// تسجيل الدخول
ipcMain.handle('auth:login', async (event, { username, password }) => {
  try {
    const result = await authService.login(username, password);

    if (result.success) {
      // تحميل الصفحة الرئيسية بعد تسجيل الدخول الناجح
      mainWindow.loadFile(path.join(__dirname, '../renderer/dashboard.html'));
    }

    return result;
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
});

// تسجيل الخروج
ipcMain.handle('auth:logout', async (event, { sessionId }) => {
  try {
    const result = await authService.logout(sessionId);

    if (result.success) {
      // العودة لصفحة تسجيل الدخول
      mainWindow.loadFile(path.join(__dirname, '../renderer/login.html'));
    }

    return result;
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
});

// الحصول على معلومات المستخدم الحالي
ipcMain.handle('auth:getCurrentUser', async (event, { sessionId }) => {
  try {
    return await authService.getCurrentUser(sessionId);
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
});

// التحقق من صلاحيات المستخدم
ipcMain.handle('auth:checkPermission', async (event, { sessionId, requiredRole }) => {
  try {
    return await authService.checkPermission(sessionId, requiredRole);
  } catch (error) {
    return {
      success: false,
      error: error.message
    };
  }
});

console.log('✅ Shawarma Basel POS - Electron Main Process Started');
