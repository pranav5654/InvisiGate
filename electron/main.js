/**
 * Electron Main Process
 * Entry point for the InvisiGate desktop application
 */

const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const { spawn } = require('child_process');

let mainWindow;
let backendProcess;

function createWindow() {
  // Create the browser window
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    backgroundColor: '#0f0f0f', // Set background color to match app
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: false  // Allow loading local files
    },
    icon: path.join(__dirname, 'assets', 'icon.png'), // Add icon if available
    titleBarStyle: 'default',
    show: true // Show immediately to see what's happening
  });

  // Log resource loading
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error('❌ Failed to load:', {
      errorCode,
      errorDescription,
      validatedURL
    });
  });
  
  mainWindow.webContents.on('did-get-response-details', (event, status, newURL, originalURL, httpResponseCode, requestMethod, referrer, headers) => {
    if (status !== 200) {
      console.warn('⚠️ Resource returned non-200:', {
        status,
        url: newURL,
        httpResponseCode
      });
    }
  });

  // Add error handling
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.error('Failed to load:', errorCode, errorDescription, validatedURL);
    console.error('Validated URL:', validatedURL);
  });

  // Log all console messages
  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    console.log(`[Console ${level}]:`, message);
  });

  // Log when page starts loading
  mainWindow.webContents.on('did-start-loading', () => {
    console.log('Page started loading...');
  });

  // Log when page finishes loading
  mainWindow.webContents.on('did-finish-load', () => {
    console.log('Page finished loading');
  });

  // Load the app
  const isDev = process.env.NODE_ENV === 'development';
  
  if (isDev) {
    // Development: load from Vite dev server
    mainWindow.loadURL('http://localhost:5173');
  } else {
    // Production: load from built files
    // Files are packaged in app.asar - Electron's loadFile() handles asar paths automatically
    // Note: fs.existsSync() doesn't work with asar archives, so we try loading directly
    
    // Files are in extraResources (outside app.asar) at resources/Frontend/dist/
    // This is because they're specified in extraResources in package.json
    const indexPath = path.join(process.resourcesPath, 'Frontend', 'dist', 'index.html');
    
    console.log('=== Loading Production App ===');
    console.log('Resources path:', process.resourcesPath);
    console.log('__dirname:', __dirname);
    console.log('App path (app.getAppPath()):', app.getAppPath());
    console.log('Attempting to load:', indexPath);
    
    // Convert Windows path to file:// URL format
    const fileUrl = `file:///${indexPath.replace(/\\/g, '/').replace(/^([A-Z]):/, '$1:')}`;
    console.log('File URL:', fileUrl);
    
    // Try loading with loadFile first (handles paths better)
    // Using loadFile ensures relative paths in HTML work correctly
    mainWindow.loadFile(indexPath, {
      query: { timestamp: Date.now() } // Prevent caching
    }).then(() => {
      console.log('✓ Successfully loaded HTML file from:', indexPath);
      
      // After page loads, check if there are any console errors and verify assets
      setTimeout(() => {
        mainWindow.webContents.executeJavaScript(`
          console.log('=== Page Load Check ===');
          console.log('Root element:', document.getElementById('root'));
          console.log('Scripts loaded:', document.scripts.length);
          console.log('Stylesheets loaded:', document.styleSheets.length);
          
          // Check if main script loaded
          const scripts = Array.from(document.scripts);
          const mainScript = scripts.find(s => s.src && s.src.includes('index-'));
          if (mainScript) {
            console.log('✓ Main script found:', mainScript.src);
          } else {
            console.error('✗ Main script not found!');
          }
          
          // Check if stylesheet loaded
          const stylesheets = Array.from(document.styleSheets);
          const mainCSS = stylesheets.find(s => s.href && s.href.includes('index-'));
          if (mainCSS) {
            console.log('✓ Main stylesheet found:', mainCSS.href);
          } else {
            console.warn('⚠️ Main stylesheet not found');
          }
          
          // Check React mounting
          const root = document.getElementById('root');
          if (root) {
            if (root.children.length === 1 && root.children[0].classList.contains('loading')) {
              console.warn('⚠️ React app may not have loaded - still showing loading indicator');
              console.warn('Check browser console for React errors');
            } else {
              console.log('✓ React app appears to have loaded');
            }
          }
        `).catch(e => console.error('Error checking page state:', e));
      }, 3000);
    }).catch((error) => {
      console.error('✗ Error loading file with loadFile:', error.message);
      console.error('Full error:', error);
      console.log('Trying to load with loadURL instead...');
      
      // Try loading as URL instead with proper file:// protocol
      // Convert path to proper file:// URL
      const properFileUrl = path.isAbsolute(indexPath) 
        ? `file:///${indexPath.replace(/\\/g, '/').replace(/^([A-Z]):/, '$1:')}`
        : fileUrl;
      console.log('Trying loadURL with:', properFileUrl);
      mainWindow.loadURL(properFileUrl).then(() => {
        console.log('✓ Successfully loaded file using loadURL');
      }).catch((urlError) => {
        console.error('✗ Error loading with loadURL:', urlError.message);
        
        // Show detailed error
        const errorHtml = `
          <html>
            <head><title>Error Loading Application</title></head>
            <body style="background:#1a1a1a;color:#fff;padding:30px;font-family:monospace;line-height:1.6;">
              <h1 style="color:#ff4444;">⚠️ Error Loading Application</h1>
              <p><strong>Path attempted:</strong> <code>${indexPath}</code></p>
              <p><strong>File URL attempted:</strong> <code>${fileUrl}</code></p>
              <p><strong>Error:</strong> ${urlError.message}</p>
              <p><strong>Resources Path:</strong> <code>${process.resourcesPath}</code></p>
              <p style="color:#ffaa00;margin-top:20px;">
                <strong>Issue:</strong> Could not load frontend files<br>
                Expected at: <code>${indexPath}</code>
              </p>
              <p style="color:#888;margin-top:20px;">
                Check DevTools console for more details.
              </p>
            </body>
          </html>
        `;
        mainWindow.loadURL('data:text/html,' + encodeURIComponent(errorHtml));
      });
    });
    
    // Ensure window is visible
    setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        // Show window if not visible
        if (!mainWindow.isVisible()) {
          mainWindow.show();
          mainWindow.focus();
        }
      }
    }, 1000);
  }

  // Show window when ready
  mainWindow.once('ready-to-show', () => {
    if (!mainWindow.isVisible()) {
      mainWindow.show();
    }
    mainWindow.focus();
  });

  // Log when page finishes loading
  mainWindow.webContents.once('did-finish-load', () => {
    console.log('✓ Page finished loading successfully');
    if (!mainWindow.isVisible()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // Ensure window is visible after a short delay
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (!mainWindow.isVisible()) {
        console.log('Window not visible after timeout, showing anyway');
        mainWindow.show();
        mainWindow.focus();
      }
    }
  }, 1000);

  // Handle window closed
  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function startBackend() {
  return new Promise((resolve) => {
    const BACKEND_URL = process.env.BACKEND_URL || 'http://192.168.2.247:3000';
    console.log(`Connecting to backend at ${BACKEND_URL}`);
    resolve();
  });
}

function stopBackend() {
  if (backendProcess) {
    backendProcess.kill();
    backendProcess = null;
  }
}

// App event handlers
app.whenReady().then(async () => {
  await startBackend();
  createWindow();
  createMenu();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  stopBackend();
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  stopBackend();
});

// Create application menu
function createMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'Exit',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Ctrl+Q',
          click: () => {
            app.quit();
          }
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo', label: 'Undo' },
        { role: 'redo', label: 'Redo' },
        { type: 'separator' },
        { role: 'cut', label: 'Cut' },
        { role: 'copy', label: 'Copy' },
        { role: 'paste', label: 'Paste' }
      ]
    },
    {
      label: 'View',
      submenu: [
        { role: 'reload', label: 'Reload' },
        { role: 'forceReload', label: 'Force Reload' },
        { role: 'toggleDevTools', label: 'Toggle Developer Tools' },
        { type: 'separator' },
        { role: 'resetZoom', label: 'Actual Size' },
        { role: 'zoomIn', label: 'Zoom In' },
        { role: 'zoomOut', label: 'Zoom Out' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Toggle Full Screen' }
      ]
    },
    {
      label: 'Help',
      submenu: [
        {
          label: 'About InvisiGate',
          click: () => {
            // Show about dialog
          }
        }
      ]
    }
  ];

  if (process.platform === 'darwin') {
    template.unshift({
      label: app.getName(),
      submenu: [
        { role: 'about', label: 'About ' + app.getName() },
        { type: 'separator' },
        { role: 'services', label: 'Services' },
        { type: 'separator' },
        { role: 'hide', label: 'Hide ' + app.getName() },
        { role: 'hideOthers', label: 'Hide Others' },
        { role: 'unhide', label: 'Show All' },
        { type: 'separator' },
        { role: 'quit', label: 'Quit ' + app.getName() }
      ]
    });
  }

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

