/* One public source for approved snapshots; existing files remain the fallback. */
(function(root){
 const origin='https://kkrzqxiomkorxyjlnjqc.supabase.co';
 const key='sb_publishable_9BJJ0ZYFX1B6hkmG-wUbhg_llNAeGc5';
 let pending;
 const valid=value=>value?.payload?.schema==='fafg-ranking-v1'&&Array.isArray(value.payload.players);
 async function read(url,options={}){try{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(7000),...options});return r.ok?await r.json():null}catch{return null}}
 function day(x){return /^\d{4}-\d{2}-\d{2}/.exec(x?.payload?.updated||'')?.[0]||''}
 async function latest(){if(!pending)pending=(async()=>{
   const [remote,snapshot]=await Promise.all([
     read(origin+'/rest/v1/rpc/get_fafg_ranking',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:'{}'}),
     read('./data/ranking-2026-12-09-r2.json').then(payload=>({payload}))
   ]);
   if(valid(remote)&&(!valid(snapshot)||day(remote)>day(snapshot)))return remote;
   return valid(snapshot)?snapshot:null;
 })();return pending}
 function rank(players){let last=null,position=0;return players.filter(p=>p.active!==false).slice().sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name,'es')).map((p,i)=>{if(p.points!==last)position=i+1;last=p.points;return {...p,position}})}
 const fmt=n=>Number(n).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
 function categories(payload){
   const rows=payload.players.filter(p=>p.active!==false&&p.category&&!/sin categor/i.test(p.category));
   const names=[...new Set(rows.map(p=>p.category))];
   if(payload.categoryOrder)names.sort((a,b)=>(payload.categoryOrder.indexOf(a)+1||99)-(payload.categoryOrder.indexOf(b)+1||99));
   return names.map(name=>({name,players:rank(rows.filter(p=>p.category===name)).map(p=>({...p,pos:p.position,points:fmt(p.points)}))}));
 }
 function board(payload,division){
   const source=payload.boards?.[division==='Damas'?'damas':'general'];
   return source?source.map(p=>({...p,position:p.sourcePos})):rank(payload.players.filter(p=>p.division===division));
 }
 function views(payload){
   const row=p=>({...p,pos:p.position,points:fmt(p.points)});
   const overall=board(payload,'Caballeros').map(row), women=board(payload,'Damas').map(row);
   const key=p=>normalizeRankingName(p.name);
   const included=new Set(overall.map(key));
   const girlsOnly=women.filter(p=>!included.has(key(p)));
   return [{name:'Todos',sections:[{name:'Clasificación general',players:overall},{name:'Damas · solo en la tabla femenina',players:girlsOnly}],players:[...overall,...girlsOnly]}, {name:'Damas',players:women}, ...categories(payload)];
 }
 function general(payload,division='Caballeros'){return board(payload,division).map(p=>({position:p.position,name:p.name,points:p.points.toFixed(2),hcp:Number(p.hcp)||0,tournaments:Number(p.events)||0,origin:p.city||'',card15:Number(p.card15)||0,card16:Number(p.card16)||0,pointsLost:Number(p.pointsLost)||0,changes:Number(p.changes)||0,lastUpdate:payload.updated,columns:[]}))}
 // Resolver el perfil desde la misma fuente pública aprobada del ranking.
const normalizeRankingName=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/\([^)]*\)/g,' ').toLocaleUpperCase('es').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean).sort().join(' ');
let categoryFallback;
async function profile(name,category){
 const approved=await latest();let data,source;
 if(approved){data={categories:categories(approved.payload),updated:approved.payload.updated};source='published';}
 else{
  if(!categoryFallback)categoryFallback=(async()=>{const response=await fetch('./data/ranking-categorias-2026.json',{cache:'no-store'});if(!response.ok)throw new Error('Ranking público no disponible');const value=await response.json();if(!Array.isArray(value.categories))throw new Error('Formato de ranking inválido');return value;})();
  try{data=await categoryFallback;}catch(error){categoryFallback=null;throw error;}source='file';
 }
 const key=normalizeRankingName(name);
 if(!key)return {status:'missing',updated:data.updated,source};
 const matches=data.categories.flatMap(group=>(group.players||[]).filter(p=>normalizeRankingName(p.name)===key).map(p=>({...p,category:group.name})));
 const officialDamas=/^(?:d|ds|damas(?: senior)?)$/i.test(String(category||'').trim());
 if(officialDamas){
  const rankedWomen=approved?board(approved.payload,'Damas').filter(p=>normalizeRankingName(p.name)===key).map(p=>({...p,points:fmt(p.points),pos:p.position,category:'Damas'})):matches.filter(p=>/damas|femenino/i.test(p.category||''));
  // A male age bucket in a legacy snapshot is not an official women's placing.
  const selected=rankedWomen.length===1?{...rankedWomen[0],category:'Damas'}:
   rankedWomen.length===0&&matches.length===1?{...matches[0],category:'Damas',pos:null,position:null}:null;
  return {status:selected?'matched':matches.length||rankedWomen.length?'ambiguous':'missing',player:selected,updated:data.updated,source};
 }
 let selected=matches.length===1?matches[0]:null;
 if(!selected&&category){const narrowed=matches.filter(p=>normalizeRankingName(p.category)===normalizeRankingName(category));if(narrowed.length===1)selected=narrowed[0];}
 return {status:selected?'matched':matches.length?'ambiguous':'missing',player:selected,updated:data.updated,source};
}

 const dateLabel=x=>/^\d{4}-\d{2}-\d{2}/.test(String(x||''))?String(x).slice(0,10).split('-').reverse().join('/'):'';
 root.FAFGPublishedRanking={latest,rank,categories,general,views,profile,dateLabel};
})(window);
