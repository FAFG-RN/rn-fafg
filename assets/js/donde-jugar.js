(() => {
  'use strict';
  const search = document.querySelector('#course-search');
  const nearby = document.querySelector('#course-nearby');
  const privacy = document.querySelector('#course-privacy');
  const locationStatus = document.querySelector('#location-status');
  const status = document.querySelector('#result-status');
  const list = document.querySelector('#course-list');
  const normalize = (value) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const text = (value) => typeof value === 'string' ? value.trim() : '';
  const coords = (p) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
  const radians = (degrees) => degrees * Math.PI / 180;
  function distance(from, to) {
    const a = Math.sin(radians(to.lat - from.lat) / 2) ** 2 +
      Math.cos(radians(from.lat)) * Math.cos(radians(to.lat)) * Math.sin(radians(to.lng - from.lng) / 2) ** 2;
    return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, a)));
  }
  function place(course) {
    return [course.city, course.province].filter(Boolean).join(', ');
  }
  function directions(course) {
    if (/^https:\/\/maps\.app\.goo\.gl\/[A-Za-z0-9]+$/.test(course.mapUrl)) return course.mapUrl;
    const query = coords(course) ? course.lat + ',' + course.lng :
      [course.name, course.address, place(course), 'Argentina'].filter(Boolean).join(', ');
    return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
  }
  const number = new Intl.NumberFormat('es-AR', {maximumFractionDigits:1});
  let courses = [], state = 'loading', origin = null;
  function render() {
    list.replaceChildren();
    if (state === 'loading') return;
    if (state === 'error') {
      status.textContent = 'No pudimos cargar las canchas. Revisá tu conexión y volvé a abrir la página.';
      return;
    }
    if (!courses.length) {
      status.textContent = 'Todavía no hay canchas publicadas en el directorio.';
      return;
    }
    const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    const results = courses.filter(c => terms.every(term => c.query.includes(term))).map(course => ({
      course, km: origin && coords(course) ? distance(origin, course) : null
    }));
    results.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity) ||
      a.course.city.localeCompare(b.course.city, 'es-AR') || a.course.name.localeCompare(b.course.name, 'es-AR'));
    status.textContent = results.length === 0 ? 'No encontramos canchas con esa búsqueda. Probá con otra ciudad o provincia.' :
      results.length + (results.length === 1 ? ' cancha' : ' canchas') +
      (origin ? ' · Distancias en línea recta' : '');
    for (const {course, km} of results) {
      const row = document.createElement('li');
      const title = document.createElement('h2');
      title.textContent = course.name;
      const details = document.createElement('p');
      details.textContent = [place(course), course.address, km === null ? '' : number.format(km) + ' km'].filter(Boolean).join(' · ');
      const map = document.createElement('a');
      map.textContent = 'Ver en el mapa ↗';
      map.setAttribute('aria-label', 'Ver en el mapa: ' + course.name);
      map.href = directions(course);
      map.target = '_blank';
      map.rel = 'noopener noreferrer';
      row.append(title, details, map);
      list.append(row);
    }
  }
  search.addEventListener('input', render);
  nearby.addEventListener('click', () => {
    if (origin) {
      origin = null;
      nearby.textContent = '📍 Usar mi ubicación';
      locationStatus.textContent = 'Orden alfabético por ciudad.';
      render();
      return;
    }
    nearby.disabled = true;
    locationStatus.textContent = 'Buscando tu ubicación…';
    navigator.geolocation.getCurrentPosition(({coords: position}) => {
      origin = {lat:position.latitude, lng:position.longitude};
      nearby.disabled = false;
      nearby.textContent = 'Quitar mi ubicación';
      if (search.value) search.value = '';
      locationStatus.textContent = 'Canchas ordenadas desde tu ubicación.';
      render();
    }, () => {
      nearby.disabled = false;
      locationStatus.textContent = 'No se pudo acceder a tu ubicación. Podés buscar por ciudad o provincia.';
    }, {enableHighAccuracy:false, timeout:8000, maximumAge:60000});
  });
  fetch('./data/canchas-directorio.json', {cache:'no-cache'}).then(response => {
    if (!response.ok) throw new Error('HTTP');
    return response.json();
  }).then(data => {
    if (!Array.isArray(data)) throw new Error('Formato de directorio');
    courses = data.filter(row => row && text(row.name) && text(row.city) && text(row.province)).map(row => {
      const c = {name:text(row.name), city:text(row.city), province:text(row.province), address:text(row.address), lat:row.lat, lng:row.lng, mapUrl:text(row.mapUrl)};
      c.query = normalize([c.name, c.city, c.province].join(' '));
      return c;
    });
    if (navigator.geolocation && courses.some(coords)) nearby.hidden = privacy.hidden = false;
    state = 'ready';
    render();
  }).catch(() => { state = 'error'; render(); });
})();
