(() => {
  if (!client) return;
  const byId = id => document.getElementById(id);
  const entry = byId('afo-entry');
  const admin = byId('afo-admin');
  const publish = byId('afo-publish');
  const adminStatus = byId('afo-admin-status');
  const dialog = document.createElement('dialog');
  dialog.id = 'afo-dialog';
  dialog.setAttribute('aria-labelledby', 'afo-title');
  dialog.innerHTML = `
    <header class="afo-hero">
      <button type="button" id="afo-back" class="button secondary">Volver</button>
      <h1 id="afo-title">AFO 2027</h1>
      <p>Del 2 al 4 de abril de 2027</p>
      <p>Hotel Llao Llao · Bariloche</p>
    </header>
    <div class="afo-body">
      <p>Solicitá tu lugar para que la Federación se ponga en contacto con vos. Tu inscripción se confirmará cuando recibamos la seña.</p>
      <button type="button" class="button" id="afo-cta">Quiero mi lugar</button>
      <button type="button" class="button secondary" id="afo-login" hidden>Ingresar a mi cuenta FAFG</button>
      <form id="afo-form" hidden>
        <label>Nombre y apellido<input name="nombre" autocomplete="name" required minlength="3" maxlength="150"></label>
        <label>Correo de tu cuenta FAFG<input name="email" type="email" autocomplete="email" readonly></label>
        <label>Teléfono o WhatsApp (con código de área)<input name="telefono" type="tel" autocomplete="tel" required maxlength="35"></label>
        <button class="button" type="submit">Enviar preinscripción</button>
      </form>
      <p id="afo-response" role="status"></p>
    </div>`;
  document.body.append(dialog);
  const form = byId('afo-form');
  const cta = byId('afo-cta');
  const login = byId('afo-login');
  const response = byId('afo-response');
  const thankYou = '¡Gracias! Ya estás en la lista de preinscripción al AFO 2027. La Federación se va a contactar con vos por teléfono o WhatsApp para indicarte cómo abonar la seña y confirmar tu lugar.';
  let state = {};
  let refreshVersion = 0;
  let session;
  let preview = false;

  async function refresh() {
    const version = ++refreshVersion;
    const {data, error} = await client.rpc('afo_2027_estado');
    if (version !== refreshVersion) return;
    state = error ? {} : data || {};
    entry.hidden = !(state.abierta || state.admin);
    admin.hidden = !state.admin;
    publish.textContent = state.abierta ? 'Cerrar preinscripción' : 'Habilitar para jugadores';
    adminStatus.textContent = state.abierta ? 'Preinscripción abierta' : 'Vista privada de administración';
  }

  function open(isPreview) {
    preview = isPreview;
    form.reset();
    form.hidden = true;
    login.hidden = true;
    cta.hidden = !preview && state.registrada;
    response.textContent = cta.hidden ? thankYou : '';
    if (!dialog.open) dialog.showModal();
  }

  entry.addEventListener('click', () => open(!state.abierta));
  byId('afo-preview').addEventListener('click', () => open(true));
  byId('afo-back').addEventListener('click', () => dialog.close());
  login.addEventListener('click', () => {
    dialog.close();
    document.querySelector('button[data-go="perfil"]')?.click();
  });
  cta.addEventListener('click', () => {
    if (!preview && !session) {
      login.hidden = false;
      response.textContent = 'Ingresá a tu cuenta FAFG para enviar tu preinscripción.';
      return;
    }
    const metadata = session?.user?.user_metadata || {};
    form.elements.nombre.value = metadata.nombre_completo || metadata.full_name || '';
    form.elements.email.value = session?.user?.email || '';
    form.hidden = false;
    login.hidden = true;
    cta.hidden = true;
    response.textContent = preview ? 'Vista previa. El envío es de prueba y no guarda datos.' : '';
    form.elements.telefono.focus();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const {nombre, telefono} = form.elements;
    if (!/^\+?[\d ().-]{8,35}$/.test(telefono.value.trim()) || telefono.value.replace(/\D/g, '').length < 8) {
      response.textContent = 'Revisá el teléfono e incluí el código de área.';
      return;
    }
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      if (!preview) {
        const {error} = await client.rpc('afo_2027_registrar', {p_nombre: nombre.value, p_telefono: telefono.value});
        if (error) {
          response.textContent = 'No pudimos registrar tu solicitud. Revisá tus datos y volvé a intentar mientras la preinscripción esté abierta.';
          return;
        }
        state.registrada = true;
      }
      form.hidden = true;
      response.textContent = preview ? 'Vista previa · ' + thankYou : thankYou;
    } finally {
      button.disabled = false;
    }
  });
  publish.addEventListener('click', async () => {
    const next = !state.abierta;
    if (!window.confirm(next ? '¿Habilitar la preinscripción AFO 2027 para los jugadores?' : '¿Cerrar la preinscripción AFO 2027?')) return;
    publish.disabled = true;
    try {
      const {error} = await client.rpc('afo_2027_publicar', {p_abierta: next});
      if (error) adminStatus.textContent = 'No pudimos cambiar el estado. Volvé a intentar.';
      else await refresh();
    } finally {
      publish.disabled = false;
    }
  });
  byId('afo-sheets-key').addEventListener('click', async event => {
    if (!window.confirm('¿Generar una clave para Google Sheets? Si ya hay una conexión, deberás actualizar su clave.')) return;
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const hex = bytes => Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
      const key = hex(crypto.getRandomValues(new Uint8Array(32)));
      const hash = hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))));
      const {error} = await client.rpc('afo_2027_clave_sheets', {p_hash: hash});
      if (error) {
        adminStatus.textContent = 'No pudimos generar la clave. Volvé a intentar.';
        return;
      }
      byId('afo-key-label').hidden = false;
      byId('afo-key').value = key;
      byId('afo-key').select();
    } finally {
      button.disabled = false;
    }
  });
  byId('afo-export').addEventListener('click', async () => {
    const {data, error} = await client.rpc('afo_2027_listado', {p_token: null});
    if (error) {
      adminStatus.textContent = 'No pudimos descargar el registro.';
      return;
    }
    const columns = ['fecha', 'nombre', 'email', 'telefono', 'ciudad', 'provincia', 'pais'];
    const escaped = value => {
      const cell = String(value ?? '');
      const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(cell) ? "'" + cell : cell;
      return '"' + safe.replaceAll('"', '""') + '"';
    };
    const csv = [columns.join(','), ...data.map(row => columns.map(key => escaped(row[key])).join(','))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], {type: 'text/csv;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'AFO_2027_preinscripciones.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  client.auth.onAuthStateChange((_event, current) => {
    session = current;
    if (!session) {
      ++refreshVersion;
      if (state.admin) entry.hidden = !state.abierta;
      state = {};
      admin.hidden = true;
      byId('afo-key').value = '';
      byId('afo-key-label').hidden = true;
      if (dialog.open && preview) dialog.close();
    }
    setTimeout(refresh, 0);
  });
})();
