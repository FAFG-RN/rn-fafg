/* Dedicated athlete-card preference; never updates perfiles or account privileges. */
(()=>{
'use strict';
const profile=document.getElementById('private-profile');
if(!profile||typeof client==='undefined'||!client?.auth)return;
const panel=document.createElement('section');panel.className='card hidden';panel.hidden=true;
panel.innerHTML='<h3>Mis tarjetas</h3><p id="fafg-dni-note">Ingresá tu DNI una sola vez para ver tus tarjetas publicadas.</p><form id="fafg-dni-form" autocomplete="off"><label for="fafg-dni-name">Nombre y apellido</label><input id="fafg-dni-name" type="text" maxlength="140" autocomplete="name" required><label for="fafg-dni-number">DNI</label><input id="fafg-dni-number" type="text" inputmode="numeric" maxlength="12" autocomplete="off" required><button type="submit" class="button">Vincular mis tarjetas</button></form><button type="button" id="fafg-my-cards" hidden class="button">Ver todas mis tarjetas</button><p role="status" id="fafg-dni-message"></p>';
profile.prepend(panel);
const find=id=>panel.querySelector('#'+id),form=find('fafg-dni-form'),open=find('fafg-my-cards'),number=find('fafg-dni-number'),name=find('fafg-dni-name'),msg=find('fafg-dni-message'),note=find('fafg-dni-note');
const submit=form.querySelector('button');
let userId=null,epoch=0;
function render(linked){
  form.hidden=linked;form.classList.toggle('hidden',linked);open.hidden=!linked;open.classList.toggle('hidden',!linked);
  note.textContent=linked?'Tu historial publicado está vinculado a esta cuenta.':'Ingresá tu nombre como figura en los resultados y tu DNI una sola vez.';
}
async function session(session){
  const user=session?.user;
  if(userId===(user?.id??null))return;
  const seq=++epoch;userId=user?.id??null;panel.hidden=true;panel.classList.add('hidden');number.value='';name.value='';msg.textContent='';submit.disabled=false;render(false);
  if(!userId)return;
  name.value=String(user.user_metadata?.nombre_completo||user.user_metadata?.name||'').slice(0,140);
  try{const {data,error}=await client.rpc('fafg_mis_tarjetas_preferencia');if(seq!==epoch||error)return;render(typeof data==='string'&&data.length>0);panel.hidden=false;panel.classList.remove('hidden');}catch{}
}
open.onclick=()=>window.FAFGCareers?.openPublicCards();
form.onsubmit=async e=>{
  e.preventDefault();if(!userId)return;
  const seq=epoch;const documentNumber=number.value.trim().replace(/\./g,'');number.value='';
  if(!/^[1-9]\d{6,7}$/.test(documentNumber)){msg.textContent='Ingresá un DNI de 7 u 8 dígitos.';number.focus();return;}
  submit.disabled=true;msg.textContent='Buscando tu ficha…';
  try{
    const {data,error}=await client.rpc('fafg_mis_tarjetas_vincular',{p_nombre:name.value.trim(),p_dni:documentNumber});
    if(seq!==epoch)return;
    if(error)throw error;
    if(data?.status==='linked'){render(true);msg.textContent='Tarjetas vinculadas.';open.click();}
    else if(data?.status==='cooldown')msg.textContent='Alcanzaste el límite de intentos. Volvé a probar más tarde.';
    else msg.textContent='No encontramos una coincidencia única. Revisá tus datos. Mientras tanto, podés consultar los resultados por nombre.';
  }catch{if(seq===epoch)msg.textContent='No pudimos verificar la vinculación. Probá de nuevo.';}finally{if(seq===epoch)submit.disabled=false;}
};
let authEventSeen=false;
client.auth.onAuthStateChange((_event,s)=>{authEventSeen=true;setTimeout(()=>void session(s),0);});
client.auth.getSession().then(({data})=>{if(!authEventSeen)void session(data?.session);});
})();