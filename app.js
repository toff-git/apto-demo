/* Menu, slide-in, spring-based rotary wheel, keys, switches and a form that does not submit. */
(function () {
  var stille = matchMedia('(prefers-reduced-motion: reduce)');

  // press feedback on pointer-down (also for elements without :active on touch)
  document.addEventListener('pointerdown', function (e) {
    var t = e.target.closest('.tast, .fase, .knapp, .velg button');
    if (!t) return;
    t.classList.add('trykket');
    var slipp = function () { t.classList.remove('trykket'); window.removeEventListener('pointerup', slipp); window.removeEventListener('pointercancel', slipp); };
    window.addEventListener('pointerup', slipp); window.addEventListener('pointercancel', slipp);
  });

  // mobile menu: panels become a sheet below the header; can be toggled mid-transition
  var hode = document.querySelector('.paneler'), menyknapp = document.querySelector('.menyknapp');
  if (hode && menyknapp) {
    var sett = function (apen) {
      hode.classList.toggle('apen', apen);
      menyknapp.setAttribute('aria-expanded', apen ? 'true' : 'false');
      menyknapp.textContent = apen ? 'Lukk' : 'Meny';
    };
    menyknapp.addEventListener('click', function () { sett(!hode.classList.contains('apen')); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && hode.classList.contains('apen')) { sett(false); menyknapp.focus(); } });
    document.addEventListener('click', function (e) { if (hode.classList.contains('apen') && !hode.contains(e.target)) sett(false); });
  }

  // slide-in elements and sequences that light up
  var deler = document.querySelectorAll('.inn, .sekvens');
  if ('IntersectionObserver' in window) {
    var obs = new IntersectionObserver(function (oppf) {
      oppf.forEach(function (o) {
        if (!o.isIntersecting) return;
        o.target.classList.add(o.target.classList.contains('sekvens') ? 'tent' : 'synlig');
        obs.unobserve(o.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    deler.forEach(function (d) { obs.observe(d); });
  } else {
    deler.forEach(function (d) { d.classList.add('synlig', 'tent'); });
  }

  // ---------- rotary wheel ----------
  // Drags 1:1 from the grab point. On release, velocity is projected and a spring snaps to a day.
  // Spring is critically damped (1.0), slight bounce (0.8) after a flick. Can be grabbed mid-motion.
  document.querySelectorAll('[data-hjul]').forEach(function (boks) {
    var ramme = boks.querySelector('.hjul-ramme'), svg = boks.querySelector('.hjul');
    var ns = 'http://www.w3.org/2000/svg';
    var paa = 14, av = 28, n = 42, steg = 360 / n;
    var vinkel = 0, fart = 0, maal = 0, demping = 1, respons = 0.4, raf = 0, drar = false;
    var historikk = [], grepVinkel = 0, forrigePeker = 0;
    var les = function (navn) { return boks.querySelector('[data-les="' + navn + '"]'); };

    function bue(r1, r2, a0, a1) {
      function p(r, a) { return (r * Math.cos(a)).toFixed(2) + ' ' + (r * Math.sin(a)).toFixed(2); }
      return 'M' + p(r2, a0) + ' A' + r2 + ' ' + r2 + ' 0 0 1 ' + p(r2, a1) + ' L' + p(r1, a1) + ' A' + r1 + ' ' + r1 + ' 0 0 0 ' + p(r1, a0) + 'Z';
    }
    function tegn() {
      n = paa + av; steg = 360 / n;
      var glipe = Math.min(0.012, Math.PI / n * 0.25), mork = boks.classList.contains('mork');
      svg.innerHTML = '';
      for (var i = 0; i < n; i++) {
        var midt = -Math.PI / 2 + i * 2 * Math.PI / n;
        var el = document.createElementNS(ns, 'path');
        el.setAttribute('d', bue(62, 96, midt - Math.PI / n + glipe, midt + Math.PI / n - glipe));
        el.setAttribute('fill', i < paa ? (mork ? '#D99A78' : '#8A3A22') : (mork ? '#2E3438' : '#16191C'));
        if (i >= paa && !mork) el.setAttribute('fill-opacity', '.14');
        svg.appendChild(el);
      }
      boks.querySelector('[data-les="ordning"]').textContent = paa + '/' + av;
      if (les('runde')) les('runde').textContent = n + ' dager';
      if (les('andel')) les('andel').textContent = Math.round(paa / n * 100) + ' %';
      if (les('ut')) les('ut').textContent = (365 / n).toFixed(1).replace('.', ',');
      if (les('timer')) les('timer').textContent = Math.round(365 / n * paa * 12).toLocaleString('nb-NO');
      oppdater();
    }
    function dagIndeks() { return ((Math.round(-vinkel / steg) % n) + n) % n; }
    function oppdater() {
      svg.style.transform = 'rotate(' + vinkel.toFixed(3) + 'deg)';
      var d = dagIndeks(), erPaa = d < paa;
      var tekst = 'Dag ' + (d + 1) + ' av ' + n + ', ' + (erPaa ? 'på jobb' : 'fri');
      var dagEl = les('dag');
      if (dagEl && dagEl.textContent !== tekst) dagEl.textContent = tekst;
      ramme.setAttribute('aria-valuenow', d + 1);
      ramme.setAttribute('aria-valuemax', n);
      ramme.setAttribute('aria-valuetext', tekst);
    }
    function fjaer(t0) {
      var forrige = t0;
      cancelAnimationFrame(raf);
      function tikk(t) {
        var dt = Math.min(0.064, (t - forrige) / 1000); forrige = t;
        var k = Math.pow(2 * Math.PI / respons, 2), c = 4 * Math.PI * demping / respons;
        var deler = 4, h = dt / deler;
        for (var i = 0; i < deler; i++) { fart += (-k * (vinkel - maal) - c * fart) * h; vinkel += fart * h; }
        oppdater();
        if (Math.abs(vinkel - maal) < 0.02 && Math.abs(fart) < 0.5) { vinkel = maal; fart = 0; oppdater(); return; }
        raf = requestAnimationFrame(tikk);
      }
      raf = requestAnimationFrame(tikk);
    }
    function gaaTil(nytt, d) {
      maal = nytt; demping = d || 1;
      if (stille.matches) { cancelAnimationFrame(raf); vinkel = maal; fart = 0; oppdater(); return; }
      fjaer(performance.now());
    }
    function pekerVinkel(e) {
      var r = ramme.getBoundingClientRect();
      return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
    }
    ramme.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      cancelAnimationFrame(raf);           // grabbed mid-motion: start from the wheel's current position
      drar = true; ramme.classList.add('drar');
      ramme.setPointerCapture(e.pointerId);
      forrigePeker = pekerVinkel(e); grepVinkel = vinkel;
      historikk = [{ v: vinkel, t: e.timeStamp }];
    });
    ramme.addEventListener('pointermove', function (e) {
      if (!drar) return;
      var p = pekerVinkel(e), d = p - forrigePeker;
      if (d > 180) d -= 360; else if (d < -180) d += 360;
      forrigePeker = p; vinkel += d;
      historikk.push({ v: vinkel, t: e.timeStamp });
      while (historikk.length > 2 && e.timeStamp - historikk[0].t > 90) historikk.shift();
      oppdater();
    });
    function slipp(e) {
      if (!drar) return;
      drar = false; ramme.classList.remove('drar');
      var a = historikk[0], b = historikk[historikk.length - 1];
      var v = (b && a && b.t > a.t) ? (b.v - a.v) / ((b.t - a.t) / 1000) : 0;   // degrees per second
      if (e && e.timeStamp - (b ? b.t : 0) > 100) v = 0;                          // pointer was held still before release
      var projisert = vinkel + (v / 1000) * 0.998 / (1 - 0.998);
      fart = v;
      gaaTil(Math.round(projisert / steg) * steg, Math.abs(v) > 240 ? 0.8 : 1);
    }
    ramme.addEventListener('pointerup', slipp);
    ramme.addEventListener('pointercancel', slipp);
    ramme.addEventListener('keydown', function (e) {
      var tast = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 7, PageDown: -7 }[e.key];
      if (e.key === 'Home') { e.preventDefault(); gaaTil(Math.round(vinkel / 360) * 360); return; }
      if (!tast) return;
      e.preventDefault();
      gaaTil(Math.round(maal / steg) * steg - tast * steg);
    });
    boks.querySelectorAll('.velg button').forEach(function (b) {
      b.addEventListener('click', function () {
        boks.querySelectorAll('.velg button').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', 'true');
        paa = +b.dataset.paa; av = +b.dataset.av;
        if (stille.matches) {           // soft fade instead of spinning
          svg.classList.add('blink');
          setTimeout(function () { vinkel = maal = 0; tegn(); svg.classList.remove('blink'); }, 110);
          return;
        }
        tegn();
        gaaTil(Math.round((vinkel - 120) / steg) * steg);   // spins from the current position, can be interrupted
      });
    });
    tegn();
  });

  // ---------- keys (modules) ----------
  document.querySelectorAll('[data-taster]').forEach(function (boks) {
    var taster = boks.querySelectorAll('.tast'), disp = boks.querySelector('.modul-display');
    var skift = disp.querySelector('.skift'), tid = 0;
    function velg(t) {
      taster.forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
      var fyll = function () {
        disp.querySelector('[data-felt="navn"]').textContent = t.querySelector('b').textContent;
        disp.querySelector('[data-felt="omraade"]').textContent = t.querySelector('small').textContent;
        disp.querySelector('[data-felt="besk"]').textContent = t.querySelector('.besk').textContent;
        skift.classList.remove('ut');
      };
      clearTimeout(tid);
      if (stille.matches) { fyll(); return; }
      skift.classList.add('ut'); tid = setTimeout(fyll, 80);
    }
    taster.forEach(function (t) { t.addEventListener('click', function () { velg(t); }); });
  });

  // ---------- phase switches (advisory) ----------
  document.querySelectorAll('[data-faser]').forEach(function (boks) {
    var faser = boks.querySelectorAll('.fase'), ut = boks.querySelector('[data-les="omfang"]'), linje = boks.querySelector('[data-les="omfang-linje"]');
    function les() {
      var valgt = [].filter.call(faser, function (f) { return f.getAttribute('aria-pressed') === 'true'; });
      var n = valgt.length;
      ut.textContent = n === 0 ? 'Ingen' : n === 1 ? 'Én rolle' : n === faser.length ? 'Hele løpet' : n + ' faser';
      linje.textContent = n === 0 ? 'Slå på fasene dere trenger hjelp med.' :
        n === faser.length ? 'Fra kravspesifikasjon til opplæring, med én ansvarlig hos Apto.' :
        valgt.map(function (f) { return f.querySelector('b').textContent; }).join(', ') + '.';
    }
    faser.forEach(function (f) {
      f.addEventListener('click', function () { f.setAttribute('aria-pressed', f.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'); les(); });
    });
    les();
  });

  // ---------- switches that filter or toggle ----------
  document.querySelectorAll('[data-filter]').forEach(function (boks) {
    var rader = document.querySelectorAll(boks.getAttribute('data-filter') + ' li'), teller = document.querySelector('[data-les="antall"]');
    boks.addEventListener('change', function (e) {
      var v = e.target.value, antall = 0;
      rader.forEach(function (r) { var vis = v === 'alle' || r.dataset.spor.indexOf(v) > -1; r.hidden = !vis; if (vis) antall++; });
      if (teller) teller.textContent = String(antall).padStart(2, '0');
    });
  });
  document.querySelectorAll('[data-veksle]').forEach(function (boks) {
    boks.addEventListener('change', function (e) {
      document.querySelectorAll('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== e.target.value; });
    });
  });

  // ---------- contact form (does not send anything) ----------
  var skjema = document.getElementById('kontaktskjema');
  if (!skjema) return;
  var kvittering = document.getElementById('kvittering');
  var gjelder = new URLSearchParams(location.search).get('gjelder');
  if (gjelder) {
    var valgt = skjema.querySelector('input[name="gjelder"][value="' + gjelder.replace(/[^a-z]/g, '') + '"]');
    if (valgt) valgt.checked = true;
  }
  var meldinger = {
    navn: 'Skriv navnet ditt.',
    epost: 'Skriv en e-postadresse vi kan svare på, for eksempel navn@firma.no.',
    melding: 'Skriv kort hva du lurer på.'
  };
  function sjekk(felt) {
    var boks = felt.closest('.felt'), feil = boks && boks.querySelector('.feil');
    if (!feil) return true;
    var ok = felt.checkValidity();
    feil.textContent = ok ? '' : (meldinger[felt.name] || 'Fyll ut feltet.');
    felt.setAttribute('aria-invalid', ok ? 'false' : 'true');
    if (ok) boks.removeAttribute('data-feil'); else boks.setAttribute('data-feil', '');
    return ok;
  }
  skjema.querySelectorAll('input[required], textarea[required]').forEach(function (f) {
    f.addEventListener('input', function () { if (f.closest('.felt').hasAttribute('data-feil')) sjekk(f); });
    f.addEventListener('blur', function () { if (f.value) sjekk(f); });
  });
  skjema.addEventListener('submit', function (e) {
    e.preventDefault();
    var forste = null;
    skjema.querySelectorAll('input[required], textarea[required]').forEach(function (f) { if (!sjekk(f) && !forste) forste = f; });
    if (forste) { forste.focus(); return; }
    var navn = skjema.elements.navn.value.trim().split(' ')[0];
    kvittering.querySelector('[data-navn]').textContent = navn ? ', ' + navn : '';
    skjema.hidden = true;
    kvittering.classList.add('vis');
    requestAnimationFrame(function () { requestAnimationFrame(function () { kvittering.classList.add('inne'); }); });
    kvittering.focus();
  });
  document.getElementById('skriv-igjen').addEventListener('click', function () {
    skjema.reset();
    skjema.hidden = false;
    kvittering.classList.remove('vis', 'inne');
    skjema.elements.navn.focus();
  });
})();
