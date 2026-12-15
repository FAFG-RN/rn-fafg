/* Optional course registry module. Installation is separate from spectator UI. */
(function(){
  'use strict';
  window.FAFGRondaCanchas={mount};
  function mount({rpc,context,reload}){
    const $=id=>document.getElementById(id);
    const course=$('courseConfig'), input=$('courseName'), grid=$('parGrid'), save=$('saveCourse');
    if(!course||!input||!grid||!save) return null;
    const make=(tag,text)=>{const el=document.createElement(tag); if(text)el.textContent=text; return el;};
    const panel=make('div'); panel.style.marginTop='1rem';
    const label=make('label','Cancha guardada'); label.htmlFor='rondaCanchaGuardada';
    const list=make('select'); list.id=label.htmlFor;
    const use=make('button','Usar cancha guardada'); use.type='button';
    const file=make('input'); file.type='file'; file.id='rondaCanchaFoto'; file.accept='image/jpeg,image/png,image/webp';
    const fl=make('label','Imagen de la cancha (opcional)'); fl.htmlFor=file.id;
    const rm=make('input'); rm.type='checkbox'; rm.id='rondaCanchaQuitar';
    const rl=make('label','Quitar imagen guardada'); rl.htmlFor=rm.id; rl.prepend(rm);
    const status=make('p'); status.setAttribute('role','status');
    panel.append(label,list,use,fl,file,rl,status);
    course.querySelector('details').append(panel);
    save.textContent='Guardar cancha y pares en mi registro';
    const img=make('img'); img.hidden=true; img.alt='Imagen de la cancha';
    img.style.cssText='display:block;max-width:100px;max-height:100px;object-fit:contain;margin:10px 0;border-radius:8px';
    img.style.display='none'; $('gameTitle').after(img);
    let sourceCode='', photo=null, gen=0, run=false;
    function offerImage(b64){
      photo=typeof b64==='string'&&b64.length<=245760&&/^[A-Za-z0-9+/]+={0,2}$/.test(b64)?'data:image/jpeg;base64,'+b64:null;
      if(photo) img.src=photo; else img.removeAttribute('src');
      img.hidden=!photo; img.style.display=photo?'block':'none';
    }
    async function loadPhoto(code){
      const req=++gen;
      try{const content=await rpc('amistosa_imagen_cancha',{p_codigo:code}); if(req===gen&&context().code===code)offerImage(content);}
      catch{if(req===gen)offerImage(null);}
    }
    async function populate(){
      const rows=await rpc('amistosa_mis_canchas',{});
      list.replaceChildren(new Option('Elegí una cancha', ''),...(rows||[]).map(x=>new Option(x.nombre+(x.tiene_imagen?' · con imagen':''),x.id)));
    }
    function onRonda(){
      const {code}=context();
      if(code && sourceCode!==code){sourceCode=code;offerImage(null);void loadPhoto(code);}
    }
    async function encode(src){
      if(!src||!['image/jpeg','image/png','image/webp'].includes(src.type)||src.size>8*1024*1024)throw Error('Elegí JPG, PNG o WebP (hasta 8 MB).');
      const bitmap=await createImageBitmap(src);
      try{
        if(bitmap.width*bitmap.height>35e6)throw Error('La imagen tiene demasiados píxeles.');
        const canvas=document.createElement('canvas'), scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));
        canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
        const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
        for(const q of [.86,.72,.56,.42]){const b64=canvas.toDataURL('image/jpeg',q).split(',')[1];if(b64&&b64.length<=245760)return b64;}
        throw Error('No pude reducir la imagen. Elegí una más chica.');
      } finally {bitmap.close();}
    }
    async function submit(id){
      if(run)return;
      const {code,organizer,open}=context();
      if(!code||!organizer||!open)return;
      run=true;save.disabled=true;use.disabled=true;status.textContent='Guardando…';
      try{
        if(!id&&rm.checked&&file.files.length)throw Error('Elegí subir una imagen o quitarla, no ambas opciones.');
        const pars=[...grid.querySelectorAll('input')].map(x=>Number(x.value));
        if(!id&&(pars.length!==18||pars.some(x=>!Number.isInteger(x)||x<1||x>7)))throw Error('Revisá los 18 pares: deben ser números del 1 al 7.');
        const fileData=!id&&file.files.length?await encode(file.files[0]):null;
        await rpc('amistosa_guardar_cancha_registro',{p_codigo:code,p_nombre:input.value.trim(),p_pares:pars,
          p_imagen_jpeg:fileData,p_usar_cancha:id||null,p_quitar_imagen:!id&&rm.checked});
        file.value=''; rm.checked=false; await reload(); await loadPhoto(code);
        status.textContent='Cancha, pares e imagen actualizados. Los golpes no cambiaron.';
        try{await populate();}catch{}
      }catch(e){status.textContent=e.message;} finally {run=false;save.disabled=false;use.disabled=false;}
    }
    save.addEventListener('click',e=>{e.stopImmediatePropagation();void submit(null);},true);
    use.addEventListener('click',()=>{if(list.value)void submit(list.value); else status.textContent='Primero elegí una cancha guardada.';});
    course.querySelector('details').addEventListener('toggle',async e=>{if(e.currentTarget.open){try{await populate();}catch(err){status.textContent=err.message;}}});
    return {onRonda, photo:()=>photo};
  }
})();
