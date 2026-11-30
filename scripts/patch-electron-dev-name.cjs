const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

if (process.platform !== 'darwin') {
  process.exit(0);
}

const electronApp = path.join(process.cwd(), 'node_modules/electron/dist/Electron.app');
const infoPlist = path.join(electronApp, 'Contents/Info.plist');
const targetIcns = path.join(electronApp, 'Contents/Resources/electron.icns');
const sourceIcns = path.join(process.cwd(), 'public/icon.icns');

if (fs.existsSync(infoPlist)) {
  try {
    execSync(`/usr/libexec/PlistBuddy -c "Set :CFBundleName lifeFlow" "${infoPlist}"`);
    try {
      execSync(`/usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName lifeFlow" "${infoPlist}"`);
    } catch {
      execSync(`/usr/libexec/PlistBuddy -c "Add :CFBundleDisplayName string lifeFlow" "${infoPlist}"`);
    }
    if (fs.existsSync(sourceIcns)) {
      fs.copyFileSync(sourceIcns, targetIcns);
    }
    execSync(`touch "${electronApp}"`);
    const lsreg = '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister';
    if (fs.existsSync(lsreg)) {
      execSync(`"${lsreg}" -f "${electronApp}"`);
    }
    console.log('[lifeFlow] Patched macOS Electron.app Info.plist & icon for dev mode');
  } catch (err) {
    console.warn('[lifeFlow] Failed to patch Electron.app:', err.message);
  }
}
