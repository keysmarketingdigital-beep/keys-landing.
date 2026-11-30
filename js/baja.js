/* Página de baja de correos: llama a la función pública unsubscribe_contact con el
   token único del contacto que viene en el enlace del correo (?t=...).
   Pide confirmación con un botón para que los antivirus de correo, que abren los
   enlaces solos, no den de baja a nadie sin querer. */
(function () {
  'use strict';
  var CFG = window.KEYS_CONFIG || {};
  var btn = document.getElementById('confirmar');
  var estado = document.getElementById('estado');
  var token = new URLSearchParams(location.search).get('t') || '';
  var UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function msg(t, err) { estado.textContent = t; estado.className = err ? 'err' : ''; }

  if (!UUID.test(token)) {
    btn.hidden = true;
    msg('Este enlace no es válido. Escríbenos y te damos de baja nosotros: keysdigitalsolucion@gmail.com · This link is not valid.', true);
    return;
  }

  btn.addEventListener('click', function () {
    btn.disabled = true;
    msg('Procesando… · Processing…');
    fetch(CFG.SUPABASE_URL + '/rest/v1/rpc/unsubscribe_contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CFG.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + CFG.SUPABASE_ANON_KEY },
      body: JSON.stringify({ p_token: token, p_channel: 'correo' })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (res.ok && res.j === true) {
          btn.hidden = true;
          document.getElementById('titulo').textContent = 'Listo, te diste de baja.';
          document.getElementById('texto').textContent = 'No te volveremos a enviar correos promocionales. Si fue un error, escríbenos por WhatsApp.';
          document.getElementById('texto-en').textContent = "Done, you've been unsubscribed. We won't send you promotional emails again.";
          msg('');
        } else if (res.ok) {
          btn.disabled = false;
          msg('No encontramos este enlace. Escríbenos a keysdigitalsolucion@gmail.com y te damos de baja. · Link not found.', true);
        } else {
          btn.disabled = false;
          msg('No se pudo completar. Intenta de nuevo en un momento. · Something went wrong, please try again.', true);
        }
      })
      .catch(function () {
        btn.disabled = false;
        msg('No se pudo completar. Revisa tu conexión e intenta de nuevo. · Please check your connection and try again.', true);
      });
  });
})();
