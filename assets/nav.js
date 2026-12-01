(function () {
  'use strict';
  var b = document.querySelector('.mb'), m = document.getElementById('menu');
  if (!b || !m) return;
  function set(open) {
    document.body.classList.toggle('menu-open', open);
    b.setAttribute('aria-expanded', open ? 'true' : 'false');
    b.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  b.addEventListener('click', function () { set(!document.body.classList.contains('menu-open')); });
  m.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') set(false); });
  window.addEventListener('resize', function () { if (window.innerWidth > 900) set(false); });
})();
(function () {
  'use strict';
  // top bar: transparent over the dark header, solid once past it, tucks away while scrolling down
  var n = document.querySelector('nav');
  if (!n) return;
  var top = document.querySelector('.hero,.pg-hd'), last = 0;
  function on() {
    var y = window.scrollY, edge = top ? top.offsetHeight - n.offsetHeight : 8;
    n.classList.toggle('scrolled', y > edge);
    n.classList.toggle('hide', y > last && y > 600 && !document.body.classList.contains('menu-open'));
    last = y;
  }
  on(); window.addEventListener('scroll', on, { passive: true });
})();
