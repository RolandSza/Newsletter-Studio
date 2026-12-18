import {app,BrowserWindow,ipcMain,dialog,clipboard,session,Menu} from 'electron';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';
import {Gemini} from './gemini.mjs';
import {trustedSender} from './trust.mjs';
import {normalize,parseDraft,draftFile,plainText,checks} from '../ui/model.mjs';
import {email} from '../ui/email.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),entry=pathToFileURL(path.join(here,'../ui/index.html')).href;
const gemini=new Gemini();let win;let writeQueue=Promise.resolve();
function doc(raw){if(!raw||typeof raw!=='object'||JSON.stringify(raw).length>300000)throw Error('Der Entwurf ist ungültig oder zu groß.');return normalize(raw);}
function register(name,fn){ipcMain.handle('atelier:'+name,async(event,...args)=>{if(!trustedSender(event,win,entry))return {ok:false,error:'Dieser Zugriff ist nicht erlaubt.'};try{return {ok:true,value:await fn(...args)};}catch(e){return {ok:false,error:e?.message?.startsWith('ENOSPC')?'Der Speicherplatz ist voll. Bitte Platz schaffen und erneut speichern.':e?.code?'Die Datei konnte nicht gelesen oder gespeichert werden. Bitte Speicherort und Zugriffsrechte prüfen.':String(e.message||'Die Aktion konnte nicht abgeschlossen werden.').slice(0,700)};}});}
const autoPath=()=>path.join(app.getPath('userData'),'letzter-entwurf.json');
async function autosave(raw){const text=draftFile(doc(raw));const job=writeQueue.catch(()=>{}).then(async()=>{await fs.writeFile(autoPath()+'.tmp',text,'utf8');await fs.rename(autoPath()+'.tmp',autoPath());});writeQueue=job;await job;return true;}
async function recovery(){try{return parseDraft(await fs.readFile(autoPath(),'utf8'));}catch(e){if(e.code==='ENOENT')return null;return {recoveryError:true};}}
function installHandlers(){
 register('boot',async()=>({draft:await recovery(),version:app.getVersion(),...gemini.status()}));
 register('autosave',autosave);
 register('save-draft',async raw=>{const d=doc(raw);const result=await dialog.showSaveDialog(win,{title:'Entwurf speichern',defaultPath:safeName(d.title)+'.epnewsletter',filters:[{name:'EUROPACK Entwurf',extensions:['epnewsletter']}]});if(result.canceled)return false;await fs.writeFile(result.filePath,draftFile(d),'utf8');return true;});
 register('open-draft',async()=>{const result=await dialog.showOpenDialog(win,{title:'Entwurf öffnen',properties:['openFile'],filters:[{name:'EUROPACK Entwurf',extensions:['epnewsletter','json']}]});if(result.canceled)return null;const p=result.filePaths[0];if((await fs.stat(p)).size>300000)throw Error('Diese Entwurfsdatei ist zu groß.');return parseDraft(await fs.readFile(p,'utf8'));});
 register('export',async(raw,kind)=>{const d=doc(raw);if(checks(d).some(c=>!c.ok))throw Error('Bitte zuerst die offenen Punkte im Exportbereich ergänzen.');if(!['html','txt'].includes(kind))throw Error('Unbekanntes Exportformat.');const result=await dialog.showSaveDialog(win,{title:'Newsletter exportieren',defaultPath:safeName(d.title)+'.'+kind,filters:[{name:kind==='html'?'HTML-Newsletter':'Textversion',extensions:[kind]}]});if(result.canceled)return false;await fs.writeFile(result.filePath,kind==='html'?email(d):plainText(d),'utf8');return true;});
 register('copy',raw=>{const d=doc(raw);if(checks(d).some(c=>!c.ok))throw Error('Bitte zuerst die offenen Punkte im Exportbereich ergänzen.');clipboard.writeText(email(d));return true;});
 register('connect',key=>gemini.connect(key));register('disconnect',()=>{gemini.disconnect();return true;});register('generate',(raw,model)=>gemini.generate(doc(raw),model));
}
function safeName(s){return String(s||'EUROPACK-Newsletter').replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/[. ]+$/g,'').slice(0,90)||'EUROPACK-Newsletter';}
if(!app.requestSingleInstanceLock()){app.quit();}else{
 app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus();}});
 app.whenReady().then(async()=>{
  await fs.mkdir(app.getPath('userData'),{recursive:true});
  session.defaultSession.setPermissionRequestHandler((_wc,_permission,callback)=>callback(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  installHandlers();Menu.setApplicationMenu(null);
  win=new BrowserWindow({width:1500,height:980,minWidth:1060,minHeight:720,backgroundColor:'#f6f5f0',title:'EUROPACK Newsletter Atelier',icon:path.join(here,'../build/icon.png'),show:false,webPreferences:{preload:path.join(here,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true,webviewTag:false,spellcheck:false}});
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  win.webContents.on('will-navigate',e=>e.preventDefault());
  win.webContents.on('will-attach-webview',e=>e.preventDefault());
  win.once('ready-to-show',()=>win.show());win.loadURL(entry);
  win.on('closed',()=>{win=null;gemini.disconnect();});
 });
 app.on('window-all-closed',()=>app.quit());
 let quitting=false;app.on('before-quit',e=>{if(quitting)return;e.preventDefault();quitting=true;writeQueue.catch(()=>{}).finally(()=>app.quit());});
}
