(function(){
'use strict';
const M=window.FAFGCareerModel;if(!M)return;
const sources=[['serrano','data/tour-serrano-2026.json','Resultados y posiciones Serrano'],['serranoCards','data/tour-serrano-2026-hoyos.json','Tarjetas Serrano'],['bafg','data/tour-bafg-2026.json','Resultados y posiciones BAFG'],['bafgCards','data/tour-bafg-2026-hoyos.json','Tarjetas BAFG'],['general','data/ranking-general-2026.csv','Ranking nacional Caballeros','csv'],['femenino','data/ranking-femenino-2026.csv','Ranking nacional Damas','csv'],['categories','data/ranking-categorias-2026.json','Ranking por categorías'],['santaFe','data/tour-santa-fe-2026-re1-re9.json','Resultados Santa Fe'],['santaFeCards','data/tour-santa-fe-2026-hoyos.json','Tarjetas Santa Fe'],['santaFePositions','data/tour-santa-fe-2026-posiciones.json','Posiciones Santa Fe'],['sudoeste','data/tour-sudoeste-2026-re1-re7.json','Resultados Sudoeste'],['sudoesteCards','data/tour-sudoeste-2026-hoyos.json','Tarjetas Sudoeste'],['sudoestePositions','data/tour-sudoeste-2026-posiciones.json','Posiciones Sudoeste'],['ramallo','data/tour-ramallo-2026-re1.json','Resultados y posiciones Ramallo'],['ramalloCards','data/tour-ramallo-2026-hoyos.json','Tarjetas Ramallo'],['ligaNacional','assets/data/liga-nacional-prueba.json','Liga Nacional'],['liga1','assets/data/liga1-prueba.json','Liga 1'],['copa','assets/data/copa-republica-2026.json','Copa de la República']];
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n;};
const fmt=v=>v===null||v===undefined?'—':Number(v).toLocaleString('es-AR',{minimumFractionDigits:2,maximumFractionDigits:2});
const signed=v=>v===null||v===undefined?'—':v>0?'+'+v:v===0?'E':String(v);
const dialog=el('dialog');dialog.id='fafg-careers';dialog.setAttribute('aria-label','Carreras deportivas FAFG');
const toolbar=el('div','cc-toolbar'),back=el('button',null,'← Volver'),close=el('button',null,'Cerrar');back.type=close.type='button';toolbar.append(back,close);const body=el('div','cc-content');dialog.append(toolbar,body);document.body.append(dialog);
let publicData=null,publicFailed=[],data=null,inflight=null,failed=[],selected=null,page=0,query='',origin=null,mode='directory',season='Todas',competition='Todas',legacy=null,request=0;
const db=typeof client!=='undefined'?client:null;let authScope=null,authEpoch=0;
if(db?.auth)db.auth.onAuthStateChange((_event,session)=>{const next=session?.user?.id||null;if(next!==authScope){authScope=next;authEpoch++;data=null;if(dialog.open)hide();body.replaceChildren();selected=null;legacy=null;}});
async function history(){if(!db?.auth)return null;const {data:session,error}=await db.auth.getSession();if(error)throw Error('Historial vinculado');if(!session?.session?.user)return null;const rows=[];for(let offset=0;;offset+=1000){const {data:batch,error}=await db.from('resultados').select('id,jugador_id,categoria,posicion,score_total,puntos,detalle_scores,jugadores(nombre_completo),torneos(nombre,fecha_inicio,sede,temporada)').order('id').range(offset,offset+999);if(error)throw Error('Historial vinculado');rows.push(...(batch||[]));if(!batch||batch.length<1000)break;}return rows;}
async function load(publicOnly=false){
 if(publicOnly&&publicData&&!publicFailed.length){failed=[];return publicData;}if(!publicOnly&&data&&!failed.length)return data;if(!publicOnly&&inflight)return inflight;const epoch=authEpoch;
 const task=(async()=>{const input={};failed=[];
 const results=await Promise.allSettled([...sources.map(async([key,path,label,type])=>{const r=await fetch(new URL(path,document.baseURI).href+(key==='copa'?'?v=20261209-hoyos-cotejados':'?v=20261117-tours'),{cache:'no-cache'});if(!r.ok)throw Error(label);const value=type==='csv'?M.csv(await r.text()):await r.json();if(type==='csv'&&!value.every(x=>'name'in x&&'position'in x))throw Error(label);if(type!=='csv'&&(!value||typeof value!=='object'||!Array.isArray(value[key==='categories'?'categories':key==='copa'?'jugadores':key==='ligaNacional'||key==='liga1'?'records':key.endsWith('Positions')?'positions':'results'])))throw Error(label);return [key,value];}),...(publicOnly?[]:[history().then(value=>['history',value])])]);
 results.forEach((r,i)=>{if(r.status==='fulfilled'){if(r.value[1]!==null)input[r.value[0]]=r.value[1];}else failed.push(i<sources.length?sources[i][2]:'Historial vinculado');});
 const approved=await window.FAFGPublishedRanking?.latest();if(approved){input.previousRegistrations=[...(input.general||[]),...(input.femenino||[]),...(input.categories?.categories||[]).flatMap(c=>c.players)].map(x=>x.name);input.general=window.FAFGPublishedRanking.general(approved.payload);input.femenino=window.FAFGPublishedRanking.general(approved.payload,'Damas');input.categories={categories:window.FAFGPublishedRanking.categories(approved.payload),updated:approved.payload.updated};input.published=true;}
 if(epoch!==authEpoch)throw Error('La sesión cambió. Reabrí la carrera deportiva.');const {history:privateHistory,...publicInput}=input;publicData=M.build(publicInput);publicFailed=failed.filter(x=>x!=='Historial vinculado');if(publicOnly)return publicData;data=privateHistory?M.build(input):publicData;return data;
 })().finally(()=>{if(inflight===task)inflight=null;});if(!publicOnly)inflight=task;return task;
}
function button(text,fn){const b=el('button',null,text);b.type='button';b.onclick=fn;return b;}
function section(title,open=false){const d=el('details','cc-section');d.open=open;d.append(el('summary',null,title));const inner=el('div','cc-inner');d.append(inner);return [d,inner];}
function line(host,label,value){const row=el('div','cc-line');row.append(el('span',null,label),el('strong',null,value??'—'));host.append(row);}
function kpi(host,label,value){const stat=el('div','cc-stat');stat.append(el('strong',null,value??'—'),el('small',null,label));host.append(stat);}
function warnings(){if(!failed.length)return;const note=el('div','cc-note','Carga incompleta: '+failed.join(', ')+'. Las fichas muestran solo las fuentes disponibles.');note.append(button('Reintentar fuentes',async()=>{data=null;if(mode==='linked'){publicData=null;await openPublicCards();}else await start(mode);}));body.append(note);}
function directory(message){selected=null;body.replaceChildren();back.textContent='← Volver a la app';body.append(el('h2',null,'Carreras deportivas'),el('p','cc-muted','Jugadores de las planillas cargadas · Resultados, tarjetas y ranking actual.'));warnings();if(message)body.append(el('p','cc-note',message));
 const search=el('input','cc-search');search.type='search';search.placeholder='Buscar por nombre o apellido';search.setAttribute('aria-label','Buscar jugador');search.value=query;const count=el('p','cc-muted'),list=el('div','cc-list'),pager=el('div','cc-pager'),prev=button('Anterior',()=>{page--;draw();}),next=button('Siguiente',()=>{page++;draw();}),label=el('span');pager.append(prev,label,next);body.append(search,count,list,pager);
 function draw(){const tokens=M.key(query).split(' ').filter(Boolean);const matches=data.players.filter(p=>tokens.every(t=>p.key.includes(t)));const pages=Math.max(1,Math.ceil(matches.length/10));page=Math.max(0,Math.min(page,pages-1));list.replaceChildren();for(const p of matches.slice(page*10,page*10+10)){const b=button('',()=>{season='Todas';competition='Todas';showPlayer(p);dialog.scrollTop=0;back.focus();});b.className='cc-player';const title=el('span',null,p.name);title.append(el('small',null,p.ambiguous?'Identidad por revisar · '+p.scope:p.events.length+' participaciones registradas'+(p.rankings.length?' · Ranking nacional':'')));b.append(title,el('span',null,'›'));list.append(b);}count.textContent=matches.length+' de '+data.players.length+' fichas · '+data.coverage.length+' competencias con resultados';if(!matches.length)list.append(el('p',null,'No se encontraron jugadores para esa búsqueda.'));label.textContent=(page+1)+' / '+pages;prev.disabled=page===0;next.disabled=page===pages-1;}
 search.oninput=()=>{query=search.value;page=0;draw();};draw();
 const [coverage,info]=section('Planillas incluidas');for(const x of data.coverage)line(info,x.label,x.records+' filas · '+x.status);if(!authScope)info.append(el('p','cc-muted','Iniciá sesión para sumar también los resultados del historial vinculado de la app.'));info.append(el('p','cc-muted','Ranking nacional y categorías: corte indicado en cada ficha. Las copas y los tours sin resultados cargados todavía no generan participaciones. Las fuentes con temporada pendiente se muestran por separado.'));body.append(coverage);
}
function table(host,holes,pars){for(const start of [0,9]){const wrap=el('div','cc-table-wrap'),t=el('table');t.append(el('caption',null,start?'Vuelta · Hoyos 10 a 18':'Ida · Hoyos 1 a 9'));const head=el('thead'),row=el('tr');row.append(el('th',null,'Hoyo'));for(let i=start;i<start+9;i++)row.append(el('th',null,i+1));row.append(el('th',null,'Total'));head.append(row);t.append(head);const tb=el('tbody');for(const [label,values]of [['Par ref.',pars],['Golpes',holes]]){if(!values)continue;const tr=el('tr'),th=el('th',null,label);th.scope='row';tr.append(th);const slice=values.slice(start,start+9);for(const v of slice)tr.append(el('td',null,v??'—'));tr.append(el('td',null,slice.length===9&&slice.every(v=>typeof v==='number')?slice.reduce((a,b)=>a+b,0):'—'));tb.append(tr);}t.append(tb);wrap.append(t);host.append(wrap);}}
function round(host,r){line(host,'Score',r.score===null?r.status:r.score+' golpes');if(r.relative!==null&&r.relative!==undefined)line(host,'Respecto del par',signed(r.relative));if(r.position>0)line(host,'Posición en planilla',r.position+'º');if(r.points!==null&&r.points!==undefined)line(host,'Puntos en planilla',fmt(r.points));if(r.holes)table(host,r.holes,r.pars);else host.append(el('p','cc-muted','Sin tarjeta por hoyo cargada.'));if(r.resultScore!==null&&r.resultScore!==undefined&&r.resultScore!==r.score)line(host,'Score de resultados (RE)',r.resultScore);for(const note of r.checks||[])host.append(el('p','cc-note',note));}
function showPlayer(p){selected=p;body.replaceChildren();back.textContent=(mode==='mine'||mode==='linked')?'← Volver a Mi perfil':'← Todos los jugadores';body.append(el('h2',null,p.name),el('p','cc-muted','Carrera deportiva · Planillas cargadas'));warnings();if(p.ambiguous)body.append(el('p','cc-note','Identidad por revisar: se mantiene separada esta fuente para evitar mezclar homónimos. '+p.scope));
 const [rank,rankBody]=section('Ranking actual y hándicap');if(!p.rankings.length&&!p.categories?.length)rankBody.append(el('p','cc-muted','Sin coincidencia única en el ranking nacional cargado.'));for(const r of p.rankings){line(rankBody,'Nacional · '+r.division,r.position+'º');line(rankBody,'Puntos nacionales',fmt(r.points));line(rankBody,'Hándicap',r.hcp);line(rankBody,'Torneos computados por ranking',r.tournaments);line(rankBody,'Corte del ranking',r.updated);}for(const c of p.categories||[]){line(rankBody,c.name,c.position+'º · '+fmt(c.points)+' pts');line(rankBody,'Actualización de categoría',c.updated);if(!p.rankings.length)line(rankBody,'Hándicap',c.hcp);}for(const t of p.tourStandings)line(rankBody,t.label+' · '+t.season,t.position+'º · '+fmt(t.points)+' pts tour');rankBody.append(el('p','cc-muted','Los puntos del ranking se muestran desde su fuente; no se obtienen sumando todas las participaciones. No hay una serie de posiciones históricas cargada.'));body.append(rank);
 const filters=el('div','cc-filters'),year=el('select'),comp=el('select');year.setAttribute('aria-label','Temporada de la carrera');comp.setAttribute('aria-label','Competencia de la carrera');for(const v of ['Todas',...[...new Set(p.events.map(e=>String(e.season||'Por confirmar')))].sort().reverse()]){const o=el('option',null,v==='Todas'?'Todas las temporadas':v==='Por confirmar'?'Temporada por confirmar':v);o.value=v;year.append(o);}year.value=season;for(const [value,text]of [['Todas','Todas las competencias'],...[...new Map(p.events.map(e=>[e.competition,e.label])).entries()]]){const o=el('option',null,text);o.value=value;comp.append(o);}comp.value=competition;year.onchange=()=>{season=year.value;showPlayer(p);};comp.onchange=()=>{competition=comp.value;showPlayer(p);};filters.append(year,comp);body.append(filters);
 const events=p.events.filter(e=>(season==='Todas'||String(e.season||'Por confirmar')===season)&&(competition==='Todas'||e.competition===competition));const subset={...p,events},stats=M.stats(subset);const grid=el('div','cc-stats');kpi(grid,'Participaciones registradas',stats.events);kpi(grid,'Tarjetas completas',stats.cards);kpi(grid,'Mejor score · 18 hoyos cotejados',stats.bestScore);kpi(grid,'Mejor diferencia con par · 18 hoyos',signed(stats.bestRelative));body.append(grid);
 const [summary,summaryBody]=section('Resumen de resultados');line(summaryBody,'Rondas registradas',stats.rounds);line(summaryBody,'NPT',stats.npt);line(summaryBody,'Primeros puestos en resultados de tours',stats.firsts);line(summaryBody,'Podios en resultados de tours',stats.podiums);line(summaryBody,'Participaciones pendientes de revisión',stats.pending);summaryBody.append(el('p','cc-muted','Los totales de Liga 1 se cuentan una sola vez, con sus tres rondas dentro. Los scores acumulados no se comparan con rondas de 18 hoyos. Liga Nacional y Liga 1 conservan su estado pendiente de validación FAFG.'));body.append(summary);
 if(!events.length)body.append(el('p','cc-note',p.events.length?'No hay participaciones para estos filtros.':'Figura en las planillas de posiciones o ranking; todavía no hay resultados individuales cargados para esta ficha.'));
 const groups=new Map();for(const e of events){const k=(e.season||'Temporada por confirmar')+' · '+e.label;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(e);}for(const [title,items]of groups){const [group,inner]=section(title+' · '+items.length+(items.length===1?' participación':' participaciones'));for(const e of items.sort((a,b)=>a.order-b.order||a.stage.localeCompare(b.stage,'es'))){const [event,eventBody]=section(e.stage);const titleNode=event.querySelector('summary');titleNode.replaceChildren();const label=el('span','cc-event-title',e.stage);label.append(el('span','cc-event-score',e.score===null?e.status:e.score+' golpes'+(e.relative!==null?' · '+signed(e.relative)+' vs par':'')));titleNode.append(label);if(e.provisional)eventBody.append(el('p','cc-note','Planilla de consulta · pendiente de validación FAFG'+(!e.season?'. Temporada y fechas por confirmar.':'.')));if(e.rounds?.length){line(eventBody,'Total de las rondas',e.score===null?e.status:e.score+' golpes');line(eventBody,'Posición final',e.position?e.position+'º':'—');line(eventBody,'Puntos del torneo',fmt(e.points));for(const r of e.rounds.slice().sort((a,b)=>a.round-b.round)){const [d,inside]=section('Ronda '+r.round);round(inside,r);eventBody.append(d);}}else{round(eventBody,e);if(e.tourPoints!==null&&e.tourPoints!==undefined)line(eventBody,'Puntos tour',fmt(e.tourPoints));}for(const check of e.rounds?.length?e.checks||[]:[])eventBody.append(el('p','cc-note',check));if(e.date)line(eventBody,'Fecha registrada',e.date);if(e.historical?.length){const [refs,refBody]=section('Referencias del historial vinculado');for(const r of e.historical){refBody.append(el('p','cc-muted',r.name+' · '+(r.date||'Sin fecha')));line(refBody,'Score del historial',r.score===null?'—':r.score+' golpes');line(refBody,'Puntos del historial',fmt(r.points));line(refBody,'Categoría registrada',r.category);line(refBody,'Posición registrada en el historial',r.position?r.position+'º':'—');}eventBody.append(refs);}eventBody.append(el('p','cc-muted','Fuente: '+e.source));inner.append(event);}body.append(group);}
 const [evolution,evolutionBody]=section('Evolución por competencia');let charts=0;for(const [title,items]of groups){const rounds=items.flatMap(e=>e.rounds?.length?e.rounds.map(r=>({...r,stage:'Ronda '+r.round,order:r.round})): [e]).filter(r=>r.complete&&r.relative!==null&&!r.checks?.length).sort((a,b)=>a.order-b.order);if(rounds.length<2)continue;charts++;evolutionBody.append(el('h3',null,title));for(const r of rounds)line(evolutionBody,r.stage,r.score+' golpes · '+signed(r.relative)+' vs par');const delta=rounds.at(-1).relative-rounds[0].relative;evolutionBody.append(el('p','cc-muted',delta===0?'Misma diferencia con par entre la primera y la última ronda cargada.':Math.abs(delta)+' golpes '+(delta<0?'menos':'más')+' respecto del par entre la primera y la última ronda cargada.'));}if(!charts)evolutionBody.append(el('p','cc-muted','Se necesitan al menos dos rondas completas cotejadas en una misma competencia para mostrar evolución.'));evolutionBody.append(el('p','cc-muted','Orden por fecha o ronda de cada planilla. No se inventan fechas de calendario ni posiciones históricas del ranking.'));body.append(evolution);
 if(mode==='mine'&&legacy)body.append(button('Ver historial anterior de mi perfil',()=>{hide();legacy();}));
}
function hide(){request++;dialog.close();origin?.focus?.();}
async function accountIdentity(){
 const displayName=document.getElementById('profile-name')?.textContent;
 if(!db?.auth)return {displayName};
 const {data:auth,error}=await db.auth.getUser();if(error)throw Error('No se pudo consultar tu cuenta.');
 const user=auth?.user;if(!user)return {signedOut:true};
 const {data:profile,error:profileError}=await db.from('perfiles').select('jugador_id,jugadores(nombre_completo)').eq('usuario_id',user.id).maybeSingle();
 const metadata=user.user_metadata||{},declaredNames=[metadata.nombre_completo,metadata.full_name,metadata.name,...(user.identities||[]).flatMap(i=>[i.identity_data?.nombre_completo,i.identity_data?.full_name,i.identity_data?.name])].filter(v=>typeof v==='string'&&v.trim());
 if(profileError&& !declaredNames.length)throw Error('No se pudo consultar tu ficha vinculada.');
 const player=Array.isArray(profile?.jugadores)?profile.jugadores[0]:profile?.jugadores;
 const {data:planillas}=profile?.jugador_id?await db.from('jugadores').select('nombre_en_planillas').eq('id',profile.jugador_id).maybeSingle():{};
 return {linkedId:profile?.jugador_id,linkedName:player?.nombre_completo,linkedWorkbookName:planillas?.nombre_en_planillas,declaredNames,displayName};
}
function ownUnavailable(status){selected=null;body.replaceChildren(el('h2',null,'Mi carrera deportiva'));back.textContent='← Volver a Mi perfil';const text=status==='signedOut'?'Iniciá sesión para abrir tu carrera deportiva.':status==='ambiguous'?'Tu identidad deportiva necesita una revisión porque hay más de una coincidencia. Tu cuenta no se asociará automáticamente a otra persona.':'Todavía no hay una coincidencia única entre los datos de tu cuenta y las planillas cargadas. La vinculación queda pendiente; tus resultados se conservan.';body.append(el('p','cc-note',text),button('Reintentar vinculación automática',()=>start('mine')),button('Volver a Mi perfil',hide));}

async function ownOfficialCards(linkedId){
 if(!linkedId||!db)return [];
 const rows=[];
 for(let offset=0;;offset+=200){
  const {data:batch,error}=await db.from('tarjetas_historicas_privadas')
   .select('temporada,competencia,zona,numero_ronda,estado,score_bruto,hoyos')
   .eq('jugador_id',linkedId).order('temporada',{ascending:false})
   .order('competencia').order('zona').order('numero_ronda').range(offset,offset+199);
  if(error)throw Error('No se pudieron consultar las tarjetas cotejadas.');
  if(!Array.isArray(batch))throw Error('Respuesta sin tarjetas.');
  rows.push(...batch);
  if(batch.length<200)return rows;
 }
}
function showOfficialCards(rows){
 const open=el('details','cc-official-cards'), title=el('summary',null,'Tarjetas cotejadas · '+rows.filter(r=>r.estado==='completa').length);
 open.open=true;
 open.append(title,el('p','cc-muted','Rondas revisadas contra los Excel oficiales. Si faltan golpes o el detalle no coincide con el total, se muestra solo el total registrado.'));
 const grouped=new Map();
 for(const r of rows){const group=r.competencia+' · '+r.temporada+(r.zona?' · '+r.zona:'');if(!grouped.has(group))grouped.set(group,[]);grouped.get(group).push(r);}
 for(const [name,items] of grouped){
  const group=el('details','cc-official-competition');
  group.append(el('summary',null,name+' ('+items.length+')'));
  for(const r of items){
   const item=el('details','cc-official-round');
   const label=r.competencia==='Copa de la República'||r.competencia==='Liga 1'?'Ronda ':'Fecha ';
   const status=r.estado==='completa'?'Tarjeta':r.estado==='solo_total'?'Solo total':r.estado.toUpperCase();
   item.append(el('summary',null,label+r.numero_ronda+' · '+status));
   if(r.score_bruto!==null)line(item,'Golpes',r.score_bruto);
   if(r.estado==='completa'&&Array.isArray(r.hoyos)&&r.hoyos.length===18)table(item,r.hoyos);
   group.append(item);
  }
  open.append(group);
 }
 const anchor=body.querySelector('h2');
 if(anchor)anchor.after(open);else body.prepend(open);
}

async function start(nextMode='directory',legacyOpen){const sequence=++request;mode=nextMode;legacy=legacyOpen||legacy;origin=document.activeElement;if(!dialog.open)dialog.showModal();body.replaceChildren(el('p',null,'Reuniendo jugadores y resultados…'));try{const identityTask=nextMode==='mine'?accountIdentity():Promise.resolve(null);const ownTask=identityTask.then(async info=>{try{return {cards:await ownOfficialCards(info?.linkedId)};}catch{return {cards:[],error:true};}});const [,identity,official]=await Promise.all([load(),identityTask,ownTask]);if(sequence!==request||!dialog.open)return;if(nextMode==='mine'){const resolved=identity.signedOut?{status:'signedOut'}:M.resolveMine(data.players,identity);if(resolved.status==='matched'){season='Todas';competition='Todas';showPlayer(resolved.player);}else if(official.cards.length){body.replaceChildren(el('h2',null,identity.linkedName||'Mis resultados y tarjetas'));back.textContent='← Volver a Mi perfil';}else ownUnavailable(resolved.status);if(official.cards.length)showOfficialCards(official.cards);else if(official.error)body.append(el('p','cc-note','No se pudieron cargar las tarjetas cotejadas. Volvé a intentar.'));}else directory();}catch(e){if(sequence!==request)return;body.replaceChildren(el('p','cc-note','No se pudieron cargar las carreras deportivas.'),button('Reintentar',()=>start(mode)));}back.focus();}

close.onclick=hide;back.onclick=()=>{if(selected&&mode==='directory'){directory();dialog.scrollTop=0;}else hide();};dialog.addEventListener('cancel',()=>{request++;});dialog.addEventListener('close',()=>{request++;body.querySelectorAll('details[open]').forEach(d=>d.open=false);origin?.focus?.();});
const entry=el('div','card');const heading=el('h2',null,'Carreras deportivas');entry.append(heading,el('p','muted','Buscá a cualquier jugador de las planillas cargadas y consultá su recorrido.'));const access=button('Ver carreras de todos los jugadores',()=>{page=0;query='';start();});access.id='fafg-careers-directory-open';access.className='button secondary';entry.append(access);document.getElementById('ranking')?.append(entry);
async function openPublicCards(){
 const sequence=++request;mode='linked';legacy=null;origin=document.activeElement;
 if(!dialog.open)dialog.showModal();
 body.replaceChildren(el('p',null,'Reuniendo tus tarjetas publicadas…'));
 try{
  const [published,pref]=await Promise.all([load(true),db.rpc('fafg_mis_tarjetas_preferencia')]);
  if(sequence!==request||!dialog.open)return;
  if(pref.error)throw pref.error;
  if(!pref.data){body.replaceChildren(el('p','cc-note','Todavía no vinculaste tus tarjetas por DNI.'),button('Volver a Mi perfil',hide));return;}
  const resolved=M.resolveMine(published.players,{linkedName:pref.data});
  if(resolved.status!=='matched'){body.replaceChildren(el('p','cc-note','No encontramos un historial publicado que coincida de forma única con tu ficha.'),button('Volver a Mi perfil',hide));return;}
  season='Todas';competition='Todas';
  const p=resolved.player;
  showPlayer(p);
  back.focus();
 }catch{if(sequence===request)body.replaceChildren(el('p','cc-note','No se pudo cargar tu historial publicado.'),button('Reintentar',openPublicCards));}
}
window.FAFGCareers={openMine:legacyOpen=>start('mine',legacyOpen),openDirectory:()=>start(),openPublicCards};
})();

