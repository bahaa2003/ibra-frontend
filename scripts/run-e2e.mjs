import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const env={...process.env,IBRA_E2E_EXTERNAL:'1',TEMP:path.resolve(root,'../security-review/.tmp'),TMP:path.resolve(root,'../security-review/.tmp')};
const server=spawn(process.execPath,['../security-review/e2e-server.cjs'],{cwd:root,env,stdio:['pipe','pipe','pipe'],windowsHide:true});
server.stdout.pipe(process.stdout);server.stderr.pipe(process.stderr);
const close=new Promise(resolve=>server.once('exit',resolve));
let ready=false;
try{
 await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(new Error('Isolated E2E server startup timed out')),90000);
  server.stdout.on('data',chunk=>{if(chunk.toString().includes('Isolated IBRA E2E ready')){ready=true;clearTimeout(timer);resolve();}});
  server.once('error',error=>{clearTimeout(timer);reject(error);});
  server.once('exit',()=>{if(!ready){clearTimeout(timer);reject(new Error('Isolated E2E server exited before readiness'));}});
 });
 const testProcess=spawn(process.execPath,['node_modules/@playwright/test/cli.js','test',...process.argv.slice(2)],{cwd:root,env,stdio:'inherit',windowsHide:true});
 process.exitCode=await new Promise(resolve=>{testProcess.once('exit',code=>resolve(code??1));testProcess.once('error',()=>resolve(1));});
}catch(error){console.error(error.message);process.exitCode=1;}
finally{
 server.stdin.write('stop\n');
 await Promise.race([close,new Promise(resolve=>setTimeout(resolve,10000))]);
 if(server.exitCode===null){console.error('E2E server did not stop cleanly');server.kill();process.exitCode=1;}
}
