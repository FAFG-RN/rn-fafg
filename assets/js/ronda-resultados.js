/* Exportación privada desde la ronda finalizada; no modifica la ronda ni el Live Score. */
(function (root) {
  const perPage = 8;
  const holes = Array.from({ length: 18 }, (_, i) => i);
  const playedValue = n => Number.isInteger(n) && n > 0 ? n : null;
  const score = n => n == null ? '—' : String(n);
  const difference = n => n > 0 ? '+' + n : n === 0 ? 'E' : String(n);
  const footer = 'Tarjeta digital informal · No constituye resultado oficial FAFG.';
  function model(round, rows) {
    if (round.estado !== 'finalizada') return null;
    const pars = holes.map(i => playedValue(round.pares?.[i]));
    return {
      title: round.nombre || 'Ronda con amigos',
      course: round.cancha || 'Cancha sin configurar',
      par: pars.reduce((a, b) => a + b, 0),
      pars,
      rows: rows.map((j, i) => ({
        ...j,
        strokes: holes.map(h => playedValue(j.strokes?.[h])),
        position: j.npt ? '—' : String(i + 1),
      })),
    };
  }
  const total = j => j.npt ? 'NPT' : j.played ? String(j.total) : '—';
  const relative = j => j.npt || !j.played ? '—' : difference(j.diff);
  function subtotal(values) {
    const recorded = values.filter(v => v != null);
    if (!recorded.length) return '—';
    return String(recorded.reduce((a, b) => a + b, 0)) + (recorded.length < values.length ? '*' : '');
  }
  const cardTotal = j => j.npt || !j.played ? total(j) : total(j) + (j.played < 18 ? '*' : '');
  function summary(m) {
    const blocks = [m.pars.slice(0, 9), m.pars.slice(9)];
    return ['FAFG · ' + m.title, 'Tarjeta hoyo por hoyo · Ronda finalizada',
      m.course + ' · 18 hoyos · Par ' + m.par,
      'Par 1–9: ' + blocks[0].map(score).join(' | '),
      'Par 10–18: ' + blocks[1].map(score).join(' | '), '',
      ...m.rows.flatMap(j => [
        (j.npt ? '' : j.position + '. ') + j.name + ' · Línea ' + j.line +
          ' · ± par: ' + relative(j),
        'Hoyos 1–9: ' + j.strokes.slice(0, 9).map(score).join(' | ') + ' · Subtotal: ' + subtotal(j.strokes.slice(0, 9)),
        'Hoyos 10–18: ' + j.strokes.slice(9).map(score).join(' | ') + ' · Subtotal: ' + subtotal(j.strokes.slice(9)) + ' · Total 18: ' + cardTotal(j), '',
      ]), '— = sin golpe registrado · * Parcial · NPT = no presentó tarjeta', footer].join('\n');
  }
  function pages(m) {
    return Array.from({ length: Math.ceil(m.rows.length / perPage) }, (_, i) => m.rows.slice(i * perPage, (i + 1) * perPage));
  }
  async function images(m) {
    const chunks = pages(m), files = [];
    for (let index = 0; index < chunks.length; index++) {
      const rows = chunks[index], canvas = document.createElement('canvas');
      const block = 112 + rows.length * 59;
      canvas.width = 1200; canvas.height = 265 + block * 2 + 56;
      const g = canvas.getContext('2d');
      g.fillStyle = '#edf4fb'; g.fillRect(0, 0, canvas.width, canvas.height);
      g.fillStyle = '#102c53'; g.fillRect(0, 0, 1200, 206);
      function text(value, x, y, size, color, maxWidth, align = 'left') {
        g.fillStyle = color; g.font = '600 ' + size + 'px system-ui, sans-serif';
        g.textAlign = align; g.fillText(String(value), x, y, maxWidth);
      }
      text('FAFG · TARJETA HOYO POR HOYO', 38, 48, 31, '#fff', 1124);
      text(m.title, 38, 99, 37, '#fff', 1124);
      text(m.course + ' · 18 hoyos · Par ' + m.par, 38, 144, 27, '#fff', 1124);
      text('Ronda finalizada · ' + m.rows.length + ' jugadores · Página ' + (index + 1) + '/' + chunks.length, 38, 182, 24, '#fff', 1124);
      [0, 9].forEach((start, group) => {
        const top = 225 + group * (block + 19);
        const cols = Array.from({length: 9}, (_, i) => 352 + i * 64);
        g.fillStyle = '#143454'; g.fillRect(24, top, 1152, 64);
        text('Jugador · Línea', 38, top + 41, 25, '#fff', 275);
        text(group ? 'Subt. 10–18' : 'Subt. 1–9', 979, top + 41, 21, '#fff', 107, 'center');
        if (group) text('Total 18', 1097, top + 41, 22, '#fff', 100, 'center');
        cols.forEach((x, i) => text(start + i + 1, x, top + 41, 26, '#fff', 54, 'center'));
        text('Par', 38, top + 96, 23, '#385671', 120);
        cols.forEach((x, i) => text(score(m.pars[start + i]), x, top + 96, 23, '#385671', 54, 'center'));
        rows.forEach((j, i) => {
          const y = top + 112 + i * 59;
          g.fillStyle = i % 2 ? '#dcebf7' : '#fff'; g.fillRect(24, y, 1152, 59);
          text(j.name + ' · L' + j.line, 38, y + 39, 26, '#143454', 273);
          cols.forEach((x, h) => text(score(j.strokes[start + h]), x, y + 39, 28, '#143454', 54, 'center'));
          text(subtotal(j.strokes.slice(start, start + 9)), 979, y + 39, 26, '#143454', 84, 'center');
          if (group) text(cardTotal(j), 1097, y + 39, 28, '#143454', 95, 'center');
        });
      });
      text('— = sin golpe registrado · * Parcial · NPT = no presentó tarjeta', 38, canvas.height - 51, 22, '#385671', 1124);
      text(footer, 38, canvas.height - 20, 22, '#385671', 1124);
      const blob = await new Promise((resolve, reject) => canvas.toBlob(b => b ? resolve(b) : reject(Error('No se pudo generar la imagen')), 'image/png'));
      files.push(new File([blob], 'FAFG-tarjeta-' + (index + 1) + '.png', { type: 'image/png' }));
    }
    return files;
  }
  root.FAFGResults = { model, summary, pages, images };
})(typeof window === 'undefined' ? globalThis : window);
