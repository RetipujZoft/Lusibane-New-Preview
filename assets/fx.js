(function () {
  'use strict';
  // Visual effects only. Every effect is optional: if anything here fails, the page still reads and works.
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hero = document.querySelector('.hero,.pg-hd');

  // ---------- intro curtain (once per visit) ----------
  function startHero() { if (hero) hero.classList.add('go'); document.querySelectorAll('.split.hd-now').forEach(function (e) { e.classList.add('go'); }); }
  var seen = false;
  try { seen = sessionStorage.getItem('lsb-intro') === '1'; sessionStorage.setItem('lsb-intro', '1'); } catch (e) { seen = true; }
  if (!reduce && !seen && document.querySelector('.hero')) {
    var pre = document.createElement('div'); pre.className = 'pre'; pre.setAttribute('aria-hidden', 'true');
    pre.innerHTML = '<div class="mono">Lusibane Projects (Pty) Ltd</div><div class="pre-n">Lusibane</div><div class="pre-b"><i></i></div>';
    document.body.appendChild(pre);
    setTimeout(function () { pre.classList.add('out'); setTimeout(startHero, 250); setTimeout(function () { pre.remove(); }, 1200); }, 1000);
  } else {
    requestAnimationFrame(function () { requestAnimationFrame(startHero); });
  }

  // ---------- header picture: show only when the file exists ----------
  var pic = document.querySelector('.hero-pic');
  if (pic) {
    var im = pic.querySelector('img');
    var ok = function () { pic.classList.remove('none'); setTimeout(function () { pic.classList.add('go'); }, 300); };
    if (!im) pic.classList.add('none');
    else if (im.complete && im.naturalWidth) ok();
    else { pic.classList.add('none'); im.addEventListener('load', ok); im.addEventListener('error', function () { pic.classList.add('none'); }); }
  }

  // ---------- line reveals for big headings ----------
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } });
    }, { threshold: 0.2 });
    document.querySelectorAll('.split:not(.hd-now)').forEach(function (e) { io.observe(e); });
  } else {
    document.querySelectorAll('.split').forEach(function (e) { e.classList.add('vis'); });
  }

  // ---------- manifesto: words light up as you read ----------
  var mani = document.querySelector('.mani');
  if (mani) {
    if (reduce) mani.classList.add('static');
    else {
      var words = [];
      (function walk(node) {
        Array.prototype.slice.call(node.childNodes).forEach(function (c) {
          if (c.nodeType === 3) {
            var frag = document.createDocumentFragment();
            c.textContent.split(/(\s+)/).forEach(function (t) {
              if (!t) return;
              if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(t)); return; }
              var s = document.createElement('span'); s.className = 'w'; s.textContent = t; frag.appendChild(s); words.push(s);
            });
            c.parentNode.replaceChild(frag, c);
          } else if (c.nodeType === 1) walk(c);
        });
      })(mani);
      var tick = false;
      var paint = function () {
        tick = false;
        var r = mani.getBoundingClientRect(), vh = innerHeight;
        var p = (vh * 0.85 - r.top) / (r.height + vh * 0.35);
        p = Math.max(0, Math.min(1, p));
        var n = Math.round(p * words.length);
        for (var i = 0; i < words.length; i++) words[i].classList.toggle('on', i < n);
      };
      window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(paint); } }, { passive: true });
      paint();
    }
  }

  // ---------- services: illustration follows the cursor on desktop ----------
  var list = document.querySelector('.svc-wrap');
  if (list && matchMedia('(hover: hover) and (min-width: 961px)').matches && !reduce) {
    var fl = document.createElement('div'); fl.className = 'svc-float'; fl.setAttribute('aria-hidden', 'true');
    var art = document.createElement('div'); art.className = 'art'; fl.appendChild(art); document.body.appendChild(fl);
    var x = 0, y = 0, tx = 0, ty = 0, raf = null;
    var loop = function () { x += (tx - x) * 0.14; y += (ty - y) * 0.14; fl.style.left = x + 'px'; fl.style.top = y + 'px'; raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(loop) : null; };
    list.querySelectorAll('.svc').forEach(function (d) {
      var sm = d.querySelector('summary');
      sm.addEventListener('mouseenter', function (e) {
        if (d.open) return;
        var src = d.querySelector('.svc-body .art'); art.className = src ? src.className : 'art'; art.innerHTML = src ? src.innerHTML : ''; x = tx = e.clientX + 200; y = ty = e.clientY; fl.classList.add('on');
      });
      sm.addEventListener('mousemove', function (e) { tx = e.clientX + 200; ty = e.clientY; if (!raf) raf = requestAnimationFrame(loop); });
      sm.addEventListener('mouseleave', function () { fl.classList.remove('on'); });
      sm.addEventListener('click', function () { fl.classList.remove('on'); });
    });
  }

  // ---------- garden photo slideshow behind the header ----------
  document.querySelectorAll('.hero-slides').forEach(function (box) {
    var imgs = box.querySelectorAll('img'), i = 0;
    if (imgs.length < 2 || reduce) return;
    setInterval(function () {
      if (document.hidden) return;
      imgs[i].classList.remove('on'); i = (i + 1) % imgs.length;
      var n = imgs[i]; n.loading = 'eager'; n.classList.add('on');
      var nx = imgs[(i + 1) % imgs.length]; nx.loading = 'eager';
    }, 6500);
  });
})();
