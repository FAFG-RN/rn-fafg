const assert=require('node:assert/strict');
const test=require('node:test');
const M=require('../assets/js/carreras-model.js');
test('Une el tour y la Copa del mismo jugador sin traer tarjetas ajenas',()=>{
 const holeScores=Array(18).fill(4);
 const data=M.build({
  santaFe:{results:[{nombre:'Pérez Juan',fecha:1,score:72}]},
  santaFeCards:{results:[
   {nombre:'Juan Perez',fecha:1,hoyos:holeScores,scoreTarjeta:72,coincideTotal:true},
   {nombre:'López Ana',fecha:6,hoyos:holeScores,scoreTarjeta:72}
  ]},
  copa:{edicion:2026,jugadores:[{nombre:'JUAN PEREZ',rondas:[70,71,72],total:213,copa:'A',puestoCopa:3}]}
 });
 const p=M.resolveMine(data.players,{linkedName:'Juan Pérez'});
 assert.equal(p.status,'matched');assert.equal(p.player.events.length,2);
 assert.equal(M.stats(p.player).cards,1);assert.equal(M.stats(p.player).rounds,4);
 const copa=p.player.events.find(e=>e.competition==='copa-republica');
 assert.deepEqual(copa.rounds.map(r=>r.score),[70,71,72]);assert(copa.rounds.every(r=>r.holes===null));
 assert.equal(M.resolveMine(data.players,{linkedName:'Ana López'}).player.events.length,1);
 assert.equal(M.resolveMine(data.players,{linkedName:'No registrado'}).status,'missing');
});
test('No incorpora la Copa a un nombre de identidad ambigua',()=>{
 const data=M.build({liga1:{ambiguousKeys:['Juan Pérez'],sources:[],records:[]},copa:{edicion:2026,jugadores:[{nombre:'JUAN PEREZ',rondas:[70,71,72]}]}});
 assert.equal(data.players.length,0);
});
