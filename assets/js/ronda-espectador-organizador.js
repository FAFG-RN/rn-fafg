(() => {
'use strict';
const panel=document.getElementById('spectatorAccess');
const status=document.getElementById('spectatorStatus');
const manage=document.getElementById('spectatorManage');
const copy=document.getElementById('spectatorCopy');
const preview=document.getElementById('spectatorOpen');
const qr=document.getElementById('spectatorQr');
let api, round='', token='', busy=false, ready=false;
function link(){return new URL('./ronda-espectadores.html#'+token,location.href).href;}
function render(){
  manage.disabled=busy||!ready;
  manage.textContent=token?'Desactivar enlace':'Habilitar QR para espectadores';
  copy.hidden=preview.hidden=qr.hidden=!token;
  if(!token){qr.replaceChildren();preview.removeAttribute('href');return;}
  preview.href=link();
  try {
    const enc=qrcode(0,'M');enc.addData(link());enc.make();
    const canvas=document.createElement('canvas'), scale=5, side=enc.getModuleCount();
    canvas.width=canvas.height=(side+8)*scale;
    canvas.style.cssText='display:block;width:min(210px,100%);height:auto';
    canvas.setAttribute('aria-label','QR para mirar los resultados');
    const g=canvas.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,canvas.width,canvas.height);
    g.fillStyle='#102c53';
    for(let y=0;y<side;y++)for(let x=0;x<side;x++)if(enc.isDark(y,x))g.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
    qr.replaceChildren(canvas);
  } catch { qr.textContent='QR no disponible. Podés copiar el enlace.'; }
}
async function refresh(active) {
  const at=round;
  busy=true;render();
  try {
    const result=await api('amistosa_qr_espectador',{p_codigo:at,p_activo:active});
    if(at!==round)return;
    token=/^[a-f0-9-]{36}$/i.test(result?.token||'')?result.token:'';
    ready=true;
    status.textContent=token?'Solo lectura y sin cuenta. Quien reciba el enlace puede reenviarlo.':'El QR de anotadores sigue siendo independiente.';
  } catch {
    if(at===round)status.textContent='No se pudo verificar el QR. Tocá Reintentar.';
  } finally {if(at===round){busy=false;render();}}
}
manage.onclick=() => {
  if(!token || window.confirm('¿Desactivar el QR? Quienes tengan el enlace dejarán de ver los resultados.')) refresh(!token);
};
document.getElementById('spectatorRetry').onclick=()=>refresh(null);
copy.onclick=async()=>{try{await navigator.clipboard.writeText(link());status.textContent='Enlace de espectadores copiado.';}catch{status.textContent='Abrí «Ver como espectador» y copiá el enlace desde el navegador.';}};
window.FAFGSpectator={
 update(canManage,code,rpc){
  panel.hidden=!canManage;
  if(!canManage){round='';token='';ready=busy=false;render();return;}
  if(round===code)return;
  api=rpc; round=code; token='';ready=false;
  status.textContent='Verificando…'; refresh(null);
 }
};
})();
