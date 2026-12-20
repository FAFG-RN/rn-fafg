(() => {
'use strict';
const endpoint="https://kkrzqxiomkorxyjlnjqc.supabase.co/rest/v1/rpc/amistosa_tablero_espectador", key="sb_publishable_9BJJ0ZYFX1B6hkmG-wUbhg_llNAeGc5";
const id=x=>document.getElementById(x), token=location.hash.slice(1);
let imageLoaded=false;
function clear(msg){id('card').hidden=true;id('rows').replaceChildren();id('venue').textContent='Resultados en vivo';id('event').textContent=id('counts').textContent='';id('photo').hidden=true;id('photo').removeAttribute('src');id('msg').textContent=msg;}
function render(d){
 const list=Array.isArray(d.jugadores)?d.jugadores.slice().sort((a,b)=>Number(!a.hoyos||!!a.npt)-Number(!b.hoyos||!!b.npt)||((a.hoyos&&!a.npt&&b.hoyos&&!b.npt)?(a.golpes-b.golpes||b.hoyos-a.hoyos):Number(!!a.npt)-Number(!!b.npt))):[];
 id('venue').textContent=d.cancha&&d.cancha!=='Cancha sin configurar'?d.cancha:d.nombre||'Resultados en vivo';
 id('event').textContent=d.nombre===id('venue').textContent?'':d.nombre||'';
 id('counts').textContent=list.length+' jugadores · '+(d.lineas||0)+' líneas · 18 hoyos';
 if(typeof d.imagen==='string'&&d.imagen.length<=320000&&d.imagen.startsWith('/9j/')&&/^[A-Za-z0-9+/=]+$/.test(d.imagen)){id('photo').src='data:image/jpeg;base64,'+d.imagen;id('photo').hidden=false;imageLoaded=true;}
 id('stage').textContent=d.estado==='finalizada'?'Clasificación general · Finalizada':'Clasificación general · Provisoria';
 const nodes=document.createDocumentFragment();
 for(const [i,e] of list.entries()){
   const tr=document.createElement('tr');
   const vals=[e.npt||!e.hoyos?'—':String(i+1),e.nombre||'Jugador',String(e.hoyos||0)+'/18',e.npt?'NPT':e.hoyos?String(e.golpes):'—',e.npt||!e.hoyos?'—':e.diferencia===0?'Par':(e.diferencia>0?'+':'')+e.diferencia];
   vals.forEach((v,j)=>{const td=document.createElement('td');td.textContent=v;if(j===1){const tag=document.createElement('small');tag.textContent='Línea '+e.linea;td.append(tag);}tr.append(td);});nodes.append(tr);
 }
 id('rows').replaceChildren(nodes);id('card').hidden=!list.length;
 id('msg').textContent=list.length?'Actualizado '+new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})+'. Ordenado por golpes acumulados. Compará jugadores con igual cantidad de hoyos.':'Todavía no hay jugadores cargados.';
}
async function refresh(){
 try {
   const r=await fetch(endpoint,{method:'POST',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({p_token:token,p_incluir_imagen:!imageLoaded})});
   if(!r.ok)throw Error();const d=await r.json();
   if(!d.disponible){clear('Este enlace no está activo. Consultá al organizador.');return;}
   render(d);
 } catch {id('msg').textContent=id('card').hidden?'Sin conexión. Reintentando…':'Sin actualizar. Mostrando los últimos resultados disponibles.';}
 setTimeout(refresh,12000);
}
if(!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token))clear('Abrí el enlace que compartió el organizador.');
else refresh();
})();