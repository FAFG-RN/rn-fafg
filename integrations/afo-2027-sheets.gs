const AFO_URL = 'https://kkrzqxiomkorxyjlnjqc.supabase.co';
const AFO_PUBLIC_KEY = 'sb_publishable_9BJJ0ZYFX1B6hkmG-wUbhg_llNAeGc5';
const AFO_SHEET_ID = '15jBuNGfmDHBp-OcbKeEOHZFMDtVQ8PCI29gNaDGMOIQ';

function instalarSincronizacionAfo() {
  sincronizarPreinscripcionesAfo();
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction() === 'sincronizarPreinscripcionesAfo') {
      ScriptApp.deleteTrigger(trigger);
    }
  }
  ScriptApp.newTrigger('sincronizarPreinscripcionesAfo').timeBased().everyMinutes(5).create();
}

function sincronizarPreinscripcionesAfo() {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const token = PropertiesService.getScriptProperties().getProperty('AFO_SHEETS_TOKEN');
    if (!token) throw new Error('Falta configurar AFO_SHEETS_TOKEN.');
    const response = UrlFetchApp.fetch(AFO_URL + '/rest/v1/rpc/afo_2027_listado', {
      method: 'post',
      contentType: 'application/json',
      headers: {apikey: AFO_PUBLIC_KEY},
      payload: JSON.stringify({p_token: token}),
      muteHttpExceptions: true
    });
    if (response.getResponseCode() !== 200) {
      throw new Error('Falló la consulta a Supabase. Código ' + response.getResponseCode());
    }
    const rows = JSON.parse(response.getContentText());
    const book = SpreadsheetApp.openById(AFO_SHEET_ID);
    const sheet = book.getSheetByName('Preinscripciones') || book.insertSheet('Preinscripciones');
    const columns = ['fecha', 'nombre', 'email', 'telefono', 'ciudad', 'provincia', 'pais'];
    const previousRows = sheet.getLastRow();
    const safeText = value => {
      const text = String(value ?? '');
      return /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
    };
    const values = [
      ['Fecha (Argentina)', 'Nombre y apellido', 'Correo', 'Teléfono / WhatsApp', 'Ciudad', 'Provincia', 'País'],
      ...rows.map(row => columns.map(key => key === 'fecha'
        ? Utilities.formatDate(new Date(row.fecha), 'America/Argentina/Buenos_Aires', 'dd/MM/yyyy HH:mm:ss')
        : safeText(row[key])))
    ];
    const missingRows = values.length - sheet.getMaxRows();
    if (missingRows > 0) sheet.insertRowsAfter(sheet.getMaxRows(), missingRows);
    sheet.getRange(1, 1, values.length, columns.length).setNumberFormat('@').setValues(values);
    if (previousRows > values.length) {
      sheet.getRange(values.length + 1, 1, previousRows - values.length, columns.length).clearContent();
    }
    sheet.setFrozenRows(1);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}
