(() => {
  'use strict';
  const box = document.getElementById('copa-republica-2026');
  const host = document.getElementById('copa-republica-content');
  const profile = document.getElementById('profile-name');
  if (!box || !host || !profile) return;
  const url = new URL('../data/copa-republica-2026.json?v=20261208', document.currentScript.src);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const norm = x => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
  const identity = x => norm(x).split(/\s+/).sort().join(' ');
  const score = v => v === null ? '—' : String(v);
  const par = v => v === null ? '—' : v > 0 ? '+' + v : String(v);
  let entries, pending, personal, draw;
  function paintProfile() {
    if (!personal || !entries) return;
    const key = identity(profile.dataset.nombrePlanillas || profile.textContent || '');
    const matches = entries.filter(x => identity(x.nombre) === key);
    personal.replaceChildren();
    if (matches.length !== 1) return;
    const p = matches[0];
    personal.append(
      el('strong', null, 'Mi resultado · Copa ' + p.copa),
      el('span', 'league-muted', p.total === null ? 'Sin total final' : p.puestoCopa + '° en la copa · ' + p.total + ' golpes · ' + par(p.par)),
      el('span', 'league-muted', p.rondas.map((v,i) => 'R' + (i+1) + ': ' + score(v)).join(' · '))
    );
  }
  function select(label, values) {
    const wrap = el('label');
    const input = el('select');
    wrap.append(el('span', null, label), input);
    for (const [value, title] of values) {
      const option = el('option', null, title);
      option.value = value;
      input.append(option);
    }
    return [wrap, input];
  }
  function render() {
    host.replaceChildren();
    host.append(el('h4', null, 'Copa de la República 2026'), el('p','league-muted','6 al 8 de diciembre · Smithfield, Zárate'));
    personal = el('div', 'league-overview copa-personal');
    host.append(personal);
    paintProfile();
    const controls = el('div', 'copa-filtros');
    const [viewLabel, view] = select('Resultados', [['final','Clasificación final'], ['r1','Ronda 1 · 6/12'], ['r2','Ronda 2 · 7/12'], ['r3','Ronda 3 · 8/12']]);
    const [copaLabel, copa] = select('Copa', [['','Todas las copas'], ...['A','B','C'].map(x => [x,'Copa '+x])]);
    const categoryList = ['General','Damas','Juveniles','Senior','Veteranos','Máster'].filter(c => entries.some(x=>x.categoria===c));
    const [categoryLabel, category] = select('Categoría', [['','Todas las categorías'], ...categoryList.map(c => [c,c === 'General' ? 'General (categoría)' : c])]);
    const search = el('input');
    search.type = 'search';
    search.placeholder = 'Apellido o nombre';
    const searchLabel = el('label');
    searchLabel.append(el('span', null, 'Buscar jugador'), search);
    controls.append(viewLabel,copaLabel,categoryLabel,searchLabel);
    const count = el('p', 'league-muted');
    count.setAttribute('aria-live','polite');
    const list = el('div', 'copa-list');
    host.append(controls, count, list, el('p','league-muted league-footnote','Fuente: planilla final de la Copa. NPT: no presentó tarjeta. Estos resultados no modifican el Ranking Nacional.'));
    const byName = new Intl.Collator('es');
    draw = () => {
      const round = ['r1','r2','r3'].indexOf(view.value);
      const byRound = round !== -1;
      const eligible = entries.filter(p => (!copa.value || p.copa === copa.value) && (!category.value || p.categoria === category.value) && (!byRound || typeof p.rondas[round] === 'number'));
      eligible.sort((a,b) => byRound ? a.rondas[round] - b.rondas[round] || byName.compare(a.nombre,b.nombre) :
        (copa.value ? (a.puestoCopa ?? 999)-(b.puestoCopa ?? 999) : (a.puestoGeneral ?? 999)-(b.puestoGeneral ?? 999)) || byName.compare(a.nombre,b.nombre));
      const tokens = norm(search.value).split(/\s+/).filter(Boolean);
      const found = eligible.filter(p=>tokens.every(t=>norm(p.nombre).includes(t)));
      count.textContent = found.length + (found.length===1 ? ' jugador' : ' jugadores') +
        (byRound ? ' con score en Ronda ' + (round + 1) : ' · ' + found.filter(p=>p.total!==null).length + ' con total final');
      list.replaceChildren();
      if (!found.length) { list.append(el('p','league-note','No se encontraron resultados para estos filtros.')); return; }
      for (const p of found) {
        const row = el('details','league-round copa-row');
        const head = el('summary');
        const name = el('span','copa-name');
        const pos = byRound ? null : copa.value ? p.puestoCopa : category.value ? (p.total === null ? null : eligible.indexOf(p)+1) : p.puestoGeneral;
        name.append(el('strong',null,(pos===null ? '' : pos+'° · ') + p.nombre),
          el('small','league-muted','Copa '+p.copa+' · '+p.categoria));
        const label = byRound ? p.rondas[round] + ' golpes' : p.total === null ? 'Sin total' : p.total + ' (' + par(p.par) + ')';
        head.append(name, el('span','league-open copa-score',label));
        const body = el('div','league-round-content copa-detail');
        body.append(el('p',null,p.rondas.map((v,i) => 'R'+(i+1)+': '+score(v)).join(' · ')),
          el('p','league-muted',p.total===null ? 'No completó las tres rondas.' : 'Puesto general: '+p.puestoGeneral+'° · Copa '+p.copa+': '+p.puestoCopa+'° · '+p.total+' golpes ('+par(p.par)+' al par)'));
        row.append(head,body);
        list.append(row);
      }
    };
    for (const input of [view,copa,category]) input.addEventListener('change',draw);
    search.addEventListener('input',draw);
    draw();
  }
  async function open() {
    if (!box.open || pending) return;
    if (entries) { paintProfile(); return; }
    pending = true;
    host.replaceChildren(el('p','league-muted','Cargando resultados de la Copa…'));
    try {
      const response = await fetch(url,{cache:'no-store'});
      if (!response.ok) throw new Error('HTTP '+response.status);
      const data = await response.json();
      if (data.edicion !== 2026 || !Array.isArray(data.jugadores) || !data.jugadores.length) throw new Error('Resultados no disponibles');
      entries = data.jugadores;
      render();
    } catch (error) {
      entries = null;
      const retry = el('button','button secondary','Reintentar');
      retry.type = 'button';
      retry.addEventListener('click',open,{once:true});
      host.replaceChildren(el('p','league-note','No se pudieron cargar los resultados.'),retry);
    } finally {
      pending = false;
    }
  }
  box.addEventListener('toggle',open);
  new MutationObserver(paintProfile).observe(profile,{subtree:true,childList:true,characterData:true});
  open();
})();

