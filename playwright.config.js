import { defineConfig } from '@playwright/test';
import path from 'node:path';
export default defineConfig({
 testDir:'./tests/e2e',workers:1,retries:0,timeout:45000,
 outputDir:'../security-review/evidence/browser-artifacts',
 reporter:[['list'],['json',{outputFile:'../security-review/evidence/browser-results.json'}]],
 use:{baseURL:'http://127.0.0.1:5179',headless:true,locale:'en-US',
   launchOptions:{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || path.join(process.env.LOCALAPPDATA||'C:/Users/lenovo/AppData/Local','ms-playwright/chromium-1228/chrome-win64/chrome.exe')},
 },
 webServer:process.env.IBRA_E2E_EXTERNAL==='1'?undefined:{command:'node ../security-review/e2e-server.cjs',url:'http://127.0.0.1:5179',reuseExistingServer:false,timeout:120000,gracefulShutdown:{signal:'SIGTERM',timeout:5000}},
});
