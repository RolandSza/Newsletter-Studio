const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('atelier',Object.freeze({
  boot:()=>ipcRenderer.invoke('atelier:boot'),
  saveDraft:doc=>ipcRenderer.invoke('atelier:save-draft',doc),
  openDraft:()=>ipcRenderer.invoke('atelier:open-draft'),
  autosave:doc=>ipcRenderer.invoke('atelier:autosave',doc),
  exportFile:(doc,kind)=>ipcRenderer.invoke('atelier:export',doc,kind),
  copyHTML:doc=>ipcRenderer.invoke('atelier:copy',doc),
  connect:key=>ipcRenderer.invoke('atelier:connect',key),
  disconnect:()=>ipcRenderer.invoke('atelier:disconnect'),
  generate:(doc,model)=>ipcRenderer.invoke('atelier:generate',doc,model)
}));
