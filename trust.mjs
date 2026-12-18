export function trustedSender(event,window,entry){return !!window&&event.sender===window.webContents&&event.senderFrame===window.webContents.mainFrame&&event.senderFrame?.url===entry;}
