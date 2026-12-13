const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const s=fs.readFileSync(__dirname+'/../assets/js/carreras.js','utf8');
const segment=s.slice(s.indexOf('async function ownOfficialCards'),s.indexOf('async function start'));
assert.ok(segment.includes('showOfficialCards'));
const calls=[],nodes=[];
const node=(tag,text)=>({tag,text,children:[],append(...v){this.children.push(...v)},after(v){nodes.push(v)}});
const rows=[{temporada:2026,competencia:'Liga Nacional',zona:'',numero_ronda:1,estado:'completa',score_bruto:72,hoyos:Array(18).fill(4)},{temporada:2026,competencia:'Copa de la República',zona:'',numero_ronda:1,estado:'solo_total',score_bruto:73,hoyos:null}];
const scope={
 db:{from(name){calls.push(['from',name]);return {select(){return this},eq(k,v){calls.push([k,v]);return this},order(){return this},range(){return {data:rows}}}}},
 el:(tag,_c,text)=>node(tag,text),line(parent,k,v){parent.append(node('div',k+' '+v))},
 table(parent,v){parent.append(node('table',v.join(',')))},
 body:{querySelector(){return node('h2')},prepend(v){nodes.push(v)}}
};
(async()=>{
 const api=vm.runInNewContext(segment+';({ownOfficialCards,showOfficialCards});',scope);
 assert.equal((await api.ownOfficialCards(null)).length,0);assert.equal(calls.length,0);
 assert.equal((await api.ownOfficialCards('ficha-vetted')).length,2);
 assert.deepEqual(calls,[['from','tarjetas_historicas_privadas'],['jugador_id','ficha-vetted']]);
 api.showOfficialCards(rows);
 const j=JSON.stringify(nodes);
 assert.match(j,/Tarjetas cotejadas · 1/);assert.match(j,/Ronda 1 · Solo total/);assert.equal((j.match(/"tag":"table"/g)||[]).length,1);
 assert.match(s,/sequence!==request\|\|!dialog\.open/);
 console.log('OK: consulta acotada a ficha, solo total sin hoyos y sin consulta si no está vinculada.');
})().catch(e=>{console.error(e);process.exitCode=1});
