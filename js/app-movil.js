/* Vista de celular tipo app (≤ 760 px): tab bar, bottom sheet, FAB, snackbar,
   pull to refresh, swipe actions en preguntas y parallax en la portada.
   Estilos en css/app-movil.css. Sirve para / y /en/ (idioma por <html lang>). */
(function () {
  'use strict';
  var mq = window.matchMedia ? matchMedia('(max-width:760px)') : null;
  if (!mq) return;
  var EN = (document.documentElement.lang || 'es').slice(0, 2) === 'en';
  var BASE = EN ? '../' : '';
  var reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var T = EN ? {
    home: 'Home', services: 'Services', examples: 'Examples', contact: 'Contact', more: 'More',
    talk: 'How would you like to talk?', waG: 'WhatsApp · General', waGs: '+57 304 555 0119',
    waA: 'WhatsApp · Accounting and taxes', waAs: '+57 300 530 1009', chat: 'Chat with Kandy (AI)', chats: 'Instant replies, in your language',
    mail: 'Email', ig: 'Instagram', menu: 'Menu', opening: 'Opening WhatsApp…', refreshing: 'Refreshing…',
    swipeHint: 'Tip: swipe a question to the left to ask us on WhatsApp.', ask: 'Ask on WhatsApp', fab: 'Contact us',
    waGmsg: 'Hi, I would like information about your services', waAmsg: 'Hi, I would like information about accounting and taxes', askMsg: 'Hi, I have a question: ',
    links: [['#porque', 'Why KEYS'], ['#web', 'Website'], ['#agenda', 'Online booking'], ['#contable', 'Accounting'], ['../diagnostico.html', 'Business check'], ['#como', 'How we work'], ['#equipo', 'Team'], ['#faq', 'FAQ'], ['../', 'Español']]
  } : {
    home: 'Inicio', services: 'Servicios', examples: 'Ejemplos', contact: 'Contacto', more: 'Más',
    talk: '¿Cómo prefieres hablar?', waG: 'WhatsApp · Atención general', waGs: '304 555 0119',
    waA: 'WhatsApp · Contabilidad e impuestos', waAs: '300 530 1009', chat: 'Chatea con Kandy (IA)', chats: 'Te responde al instante, en tu idioma',
    mail: 'Correo', ig: 'Instagram', menu: 'Menú', opening: 'Abriendo WhatsApp…', refreshing: 'Actualizando…',
    swipeHint: 'Tip: desliza una pregunta a la izquierda para preguntarnos por WhatsApp.', ask: 'Preguntar por WhatsApp', fab: 'Contáctanos',
    waGmsg: 'Hola, quiero información sobre sus servicios', waAmsg: 'Hola, quiero información sobre contabilidad e impuestos', askMsg: 'Hola, tengo una pregunta: ',
    links: [['#porque', 'Por qué KEYS'], ['#web', 'Página web'], ['#agenda', 'Agenda en línea'], ['#contable', 'Contabilidad'], ['diagnostico.html', 'Diagnóstico'], ['#como', 'Cómo trabajamos'], ['#equipo', 'Equipo'], ['#faq', 'Preguntas'], ['en/', 'English']]
  };
  var IC = {
    home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
    play: '<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M10 9l5 2.5-5 2.5z"/><path d="M8 21h8"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/>',
    more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
    plus: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M9 12h6M12 9v6"/>',
    ref: '<path d="M21 12a9 9 0 1 1-2.6-6.4"/><path d="M21 4v5h-5"/>'
  };
  function svg(k) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + IC[k] + '</svg>'; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function wa(num, msg) { return 'https://wa.me/' + num + '?text=' + encodeURIComponent(msg); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  var started = false;
  function start() {
    if (started || !mq.matches) return;
    started = true;

    /* ---------- snackbar ---------- */
    var snack = el('div', 'am-snack'); snack.setAttribute('role', 'status'); snack.setAttribute('aria-live', 'polite');
    document.body.appendChild(snack);
    var sT;
    function toast(msg, ms) { snack.textContent = msg; snack.classList.add('on'); clearTimeout(sT); sT = setTimeout(function () { snack.classList.remove('on'); }, ms || 2600); }
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href*="wa.me/"]');
      if (a && mq.matches) toast(T.opening, 1800);
    });

    /* ---------- bottom sheet ---------- */
    var scrim = el('div', 'am-scrim'); var sheet = el('div', 'am-sheet');
    sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.tabIndex = -1;
    document.body.appendChild(scrim); document.body.appendChild(sheet);
    var lastFocus = null;
    function openSheet(html, label) {
      lastFocus = document.activeElement;
      sheet.innerHTML = '<span class="am-grab" aria-hidden="true"></span>' + html;
      sheet.setAttribute('aria-label', label);
      scrim.classList.add('on'); sheet.classList.add('on');
      setTimeout(function () { var f = sheet.querySelector('a,button'); (f || sheet).focus(); }, 60);
    }
    function closeSheet() {
      sheet.classList.remove('on'); scrim.classList.remove('on'); sheet.style.transform = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    scrim.addEventListener('click', closeSheet);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet.classList.contains('on')) closeSheet(); });
    sheet.addEventListener('click', function (e) {
      var t = e.target.closest('[data-chat],a[href^="#"],a[href$=".html"],a[href="en/"],a[href="../"]');
      if (!t) return;
      if (t.hasAttribute('data-chat')) { closeSheet(); var b = document.getElementById('kc-btn'); if (b) b.click(); return; }
      closeSheet();
    });
    // arrastrar hacia abajo para cerrar
    var sy = null, sdy = 0;
    sheet.addEventListener('touchstart', function (e) { if (sheet.scrollTop > 0) return; sy = e.touches[0].clientY; sdy = 0; sheet.style.transition = 'none'; }, { passive: true });
    sheet.addEventListener('touchmove', function (e) { if (sy == null) return; sdy = Math.max(0, e.touches[0].clientY - sy); sheet.style.transform = 'translateY(' + sdy + 'px)'; }, { passive: true });
    sheet.addEventListener('touchend', function () { if (sy == null) return; sheet.style.transition = ''; if (sdy > 90) closeSheet(); else sheet.style.transform = ''; sy = null; });

    function contactSheet() {
      openSheet('<h3>' + T.talk + '</h3><div class="am-list">' +
        '<a href="' + wa('573045550119', T.waGmsg) + '" target="_blank" rel="noopener"><span>' + T.waG + '<small>' + T.waGs + '</small></span><span class="go">›</span></a>' +
        '<a href="' + wa('573005301009', T.waAmsg) + '" target="_blank" rel="noopener"><span>' + T.waA + '<small>' + T.waAs + '</small></span><span class="go">›</span></a>' +
        '<button type="button" data-chat><span>' + T.chat + '<small>' + T.chats + '</small></span><span class="go">›</span></button>' +
        '</div><div class="am-row am-list"><a href="mailto:keysdigitalsolucion@gmail.com">' + T.mail + '</a><a href="https://www.instagram.com/keys_digital_solutions/" target="_blank" rel="noopener me">' + T.ig + '</a></div>', T.talk);
    }
    function menuSheet() {
      openSheet('<h3>' + T.menu + '</h3><div class="am-list">' + T.links.map(function (l) {
        return '<a href="' + l[0] + '"' + (/\.html$|\/$/.test(l[0]) ? '' : '') + '><span>' + l[1] + '</span><span class="go">›</span></a>';
      }).join('') + '</div>', T.menu);
    }
    document.querySelectorAll('[data-am-contact]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); contactSheet(); }); });

    /* ---------- tab bar ---------- */
    var tabs = [['#inicio', T.home, 'home'], ['#porque', T.services, 'grid'], ['#ejemplos', T.examples, 'play'], ['#contacto', T.contact, 'chat'], ['', T.more, 'more']];
    var bar = el('nav', 'am-tab'); bar.setAttribute('aria-label', EN ? 'Main sections' : 'Secciones principales');
    tabs.forEach(function (t) {
      var x;
      if (t[0]) { x = el('a', '', svg(t[2]) + '<span>' + t[1] + '</span>'); x.href = t[0]; x.setAttribute('data-sec', t[0].slice(1)); }
      else { x = el('button', '', svg(t[2]) + '<span>' + t[1] + '</span>'); x.type = 'button'; x.setAttribute('aria-haspopup', 'dialog'); x.addEventListener('click', menuSheet); }
      bar.appendChild(x);
    });
    document.body.appendChild(bar);
    var hero = document.querySelector('.hxv'); if (hero && !hero.id) hero.id = 'inicio';
    var secs = ['inicio', 'porque', 'ejemplos', 'contacto'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
    function spy() {
      var y = window.scrollY + innerHeight * 0.35, cur = 'inicio';
      secs.forEach(function (s) { if (s.offsetTop <= y) cur = s.id; });
      bar.querySelectorAll('a').forEach(function (a) { var on = a.getAttribute('data-sec') === cur; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    }

    /* ---------- FAB ---------- */
    var fab = el('button', 'am-fab', svg('plus')); fab.type = 'button'; fab.setAttribute('aria-label', T.fab); fab.setAttribute('aria-haspopup', 'dialog');
    fab.addEventListener('click', contactSheet);
    document.body.appendChild(fab);

    /* ---------- parallax en la portada ---------- */
    var media = document.querySelector('.hxv-media'), heroTx = document.querySelector('.hxv-in');
    var ticking = false;
    function onScroll() {
      if (ticking) return; ticking = true;
      requestAnimationFrame(function () {
        ticking = false; spy();
        if (reduce || !hero || !media) return;
        var y = window.scrollY, h = hero.offsetHeight;
        if (y > h) return;
        media.style.transform = 'translate3d(0,' + (y * 0.35).toFixed(1) + 'px,0)';
        if (heroTx) heroTx.style.opacity = String(Math.max(0, 1 - y / (h * 0.9)).toFixed(3));
      });
    }
    addEventListener('scroll', onScroll, { passive: true }); onScroll();

    /* ---------- pull to refresh ---------- */
    var ptr = el('div', 'am-ptr', svg('ref')); ptr.setAttribute('aria-hidden', 'true'); document.body.appendChild(ptr);
    var py = null, pd = 0, pulling = false;
    document.addEventListener('touchstart', function (e) {
      if (window.scrollY > 0 || sheet.classList.contains('on') || e.target.closest('.swr,#kc-panel')) { py = null; return; }
      py = e.touches[0].clientY; pd = 0; pulling = false;
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (py == null) return;
      pd = e.touches[0].clientY - py;
      if (pd <= 0 || window.scrollY > 0) { ptr.style.opacity = 0; return; }
      pulling = true;
      var d = Math.min(pd * 0.5, 90);
      ptr.style.opacity = Math.min(1, d / 60);
      ptr.style.transform = 'translateY(' + (d - 60) + 'px) rotate(' + (d * 4) + 'deg)';
    }, { passive: true });
    document.addEventListener('touchend', function () {
      if (py == null) return; py = null;
      if (pulling && pd * 0.5 >= 70) {
        ptr.classList.add('go'); ptr.style.transform = 'translateY(16px)'; toast(T.refreshing, 1500);
        setTimeout(function () { location.reload(); }, 600);
      } else { ptr.style.opacity = 0; ptr.style.transform = ''; }
      pulling = false;
    });

    /* ---------- swipe actions en preguntas ---------- */
    var faqs = document.querySelectorAll('#faq details');
    faqs.forEach(function (d) {
      var q = (d.querySelector('summary') || {}).textContent || '';
      var w = el('div', 'swr'); d.parentNode.insertBefore(w, d); w.appendChild(d);
      var a = el('a', 'swa', T.ask); a.href = wa('573045550119', T.askMsg + q); a.target = '_blank'; a.rel = 'noopener'; a.tabIndex = -1;
      w.insertBefore(a, d);
      var x0 = null, y0 = 0, dx = 0, horiz = null, open = false;
      d.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; horiz = null; d.style.transition = 'none'; }, { passive: true });
      d.addEventListener('touchmove', function (e) {
        if (x0 == null) return;
        var mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
        if (horiz == null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) horiz = Math.abs(mx) > Math.abs(my);
        if (!horiz) return;
        dx = Math.max(-120, Math.min(0, mx + (open ? -112 : 0)));
        d.style.transform = 'translateX(' + dx + 'px)';
      }, { passive: true });
      d.addEventListener('touchend', function () {
        if (x0 == null) return; x0 = null; d.style.transition = '';
        if (!horiz) return;
        open = dx < -56; d.style.transform = open ? 'translateX(-112px)' : '';
        a.tabIndex = open ? 0 : -1;
      });
      d.addEventListener('click', function (e) { if (open) { e.preventDefault(); open = false; d.style.transform = ''; a.tabIndex = -1; } });
    });
    if (faqs.length && !store('keys_swipe_hint')) {
      var fs = document.getElementById('faq');
      if (fs && 'IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { toast(T.swipeHint, 4200); store('keys_swipe_hint', '1'); io.disconnect(); } }, { threshold: .3 });
        io.observe(fs);
      }
    }
  }
  start();
  if (mq.addEventListener) mq.addEventListener('change', start); else if (mq.addListener) mq.addListener(start);
})();
