/* ==========================================================================
   Embutidos Ventura — logica de la tienda
   Los datos (productos, precios, telefono) viven en data/*.json y el build
   los inyecta en window.VENTURA. Este archivo no contiene datos de negocio.
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.VENTURA || {};
  var PRODUCTS = DATA.productos || [];
  var CAT = DATA.categorias || {};
  var WSP = (DATA.whatsapp && DATA.whatsapp.numero) || '';
  var NOMBRE = (DATA.negocio && DATA.negocio.nombre) || 'Embutidos Ventura';
  var IMG_URLS = DATA.imgUrls || {};
  function imgUrl(nombre) { return Object.prototype.hasOwnProperty.call(IMG_URLS, nombre) ? IMG_URLS[nombre] : null; }

  var CART_KEY = 'ventura_cart_v1';
  var ANNOUNCE_KEY = 'ventura_announce_dismissed_v1';

  /* --- Almacenamiento seguro ---------------------------------------------
     localStorage lanza excepcion en modo incognito de Safari y cuando el
     usuario bloquea cookies. Siempre envuelto en try/catch.                */
  var store = {
    get: function (k, fallback) {
      try {
        var v = localStorage.getItem(k);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sin persistencia */ }
    }
  };

  var cart = store.get(CART_KEY, {}) || {};
  var currentFilter = 'todos';
  var searchQuery = '';
  var lastFocused = null;

  var $ = function (s, ctx) { return (ctx || document).querySelector(s); };
  var $$ = function (s, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(s)); };
  var money = function (n) { return 'S/ ' + n.toFixed(2); };
  var byId = function (id) { return PRODUCTS.filter(function (p) { return p.id === id; })[0]; };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  }); };

  /* ======================================================================
     Filtrado del catalogo
     Las 12 tarjetas ya existen en el HTML (renderizadas por el build).
     Filtrar = mostrar/ocultar, no reconstruir el DOM.
     ====================================================================== */
  function applyProductView() {
    var q = searchQuery.trim().toLowerCase();
    var visibles = 0;

    $$('.card').forEach(function (card) {
      var p = byId(parseInt(card.dataset.id, 10));
      if (!p) return;
      var okCat = currentFilter === 'todos' || p.cat === currentFilter;
      var okQ = !q || (p.nombre + ' ' + p.resumen + ' ' + (CAT[p.cat] || '')).toLowerCase().indexOf(q) !== -1;
      var show = okCat && okQ;
      card.hidden = !show;
      if (show) visibles++;
    });

    var nr = $('#noResults');
    if (nr) nr.hidden = visibles > 0;
  }

  /* ======================================================================
     Carrito
     ====================================================================== */
  function cartCount() {
    return Object.keys(cart).reduce(function (a, k) { return a + cart[k]; }, 0);
  }
  function cartTotal() {
    return Object.keys(cart).reduce(function (sum, id) {
      var p = byId(parseInt(id, 10));
      return sum + (p ? p.precio * cart[id] : 0);
    }, 0);
  }

  function readQty(id) {
    var el = $('#qty-' + id) || $('#pdpqty-' + id);
    return el ? parseInt(el.textContent, 10) || 0 : 0;
  }
  function writeQty(id, v) {
    $$('[id="qty-' + id + '"], [id="pdpqty-' + id + '"]').forEach(function (el) { el.textContent = v; });
  }

  window.changeQty = function (id, delta) {
    var v = readQty(id) + delta;
    if (v < 0) v = 0;
    writeQty(id, v);
  };

  window.addToCart = function (id) {
    var v = readQty(id);
    if (v <= 0) v = 1;
    cart[id] = v;
    writeQty(id, v);
    store.set(CART_KEY, cart);
    updateCartUI();
    pulseFab();

    var p = byId(id);
    var live = $('#cartLive');
    if (live && p) live.textContent = p.nombre + ' añadido al pedido. ' + cartCount() + ' productos en total.';

    $$('#addbtn-' + id + ', #pdpadd-' + id).forEach(function (btn) {
      var original = btn.dataset.label || btn.textContent;
      btn.dataset.label = original;
      btn.textContent = 'Agregado ✓';
      btn.classList.add('added');
      setTimeout(function () { btn.textContent = original; btn.classList.remove('added'); }, 1200);
    });
  };

  window.removeFromCart = function (id) {
    delete cart[id];
    store.set(CART_KEY, cart);
    writeQty(id, 0);
    updateCartUI();
  };

  window.cartQtyChange = function (id, delta) {
    var v = (cart[id] || 0) + delta;
    if (v <= 0) { window.removeFromCart(id); return; }
    cart[id] = v;
    store.set(CART_KEY, cart);
    writeQty(id, v);
    updateCartUI();
  };

  function pulseFab() {
    var fab = $('.fab-cart');
    if (!fab) return;
    fab.style.transform = 'scale(1.12)';
    setTimeout(function () { fab.style.transform = ''; }, 180);
  }

  function updateCartUI() {
    var count = cartCount();
    $$('#navCartBadge, #fabCartBadge').forEach(function (b) {
      b.textContent = count;
      b.hidden = count === 0;
    });

    var itemsEl = $('#cartItems');
    var ids = Object.keys(cart);

    if (!ids.length) {
      itemsEl.innerHTML =
        '<div class="cart-empty">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
        '<circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>' +
        '<path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>' +
        '<p>Aún no agregaste productos.<br>Explora el catálogo y arma tu pedido.</p></div>';
    } else {
      itemsEl.innerHTML = ids.map(function (id) {
        var p = byId(parseInt(id, 10));
        if (!p) return '';
        var qty = cart[id];
        var thumbImg = imgUrl(p.img);
        return '<div class="cart-item">' +
          '<div class="thumb">' + (thumbImg ? '<img src="' + thumbImg + '" alt="" width="56" height="56" loading="lazy">' : '') + '</div>' +
          '<div class="cart-item-body">' +
            '<h3>' + esc(p.nombre) + '</h3>' +
            '<div class="sub">' + money(p.precio) + ' / ' + esc(p.unidad) + '</div>' +
            '<div class="cart-item-actions">' +
              '<div class="qty-control">' +
                '<button type="button" onclick="cartQtyChange(' + p.id + ',-1)" aria-label="Quitar una unidad de ' + esc(p.nombre) + '">−</button>' +
                '<span class="qty-val">' + qty + '</span>' +
                '<button type="button" onclick="cartQtyChange(' + p.id + ',1)" aria-label="Añadir una unidad de ' + esc(p.nombre) + '">+</button>' +
              '</div>' +
              '<button type="button" class="remove-x" onclick="removeFromCart(' + p.id + ')">Quitar</button>' +
            '</div>' +
          '</div></div>';
      }).join('');
    }

    $('#cartTotal').textContent = money(cartTotal());
    $('#cartWspBtn').href = buildWhatsAppLink();
  }

  /* ======================================================================
     Enlace de WhatsApp
     ====================================================================== */
  function buildWhatsAppLink(customMessage) {
    var text;
    if (customMessage) {
      text = customMessage;
    } else if (cartCount() === 0) {
      text = 'Hola ' + NOMBRE + ', quisiera más información sobre sus productos.';
    } else {
      var lines = ['Hola ' + NOMBRE + ', quiero hacer el siguiente pedido:', ''];
      Object.keys(cart).forEach(function (id) {
        var p = byId(parseInt(id, 10));
        if (!p) return;
        lines.push('• ' + p.nombre + ' x' + cart[id] + ' (' + money(p.precio) + ' / ' + p.unidad + ') = ' + money(p.precio * cart[id]));
      });
      lines.push('', 'Total estimado: ' + money(cartTotal()), '', 'Quedo atento para coordinar el pago y la entrega. ¡Gracias!');
      text = lines.join('\n');
    }
    return 'https://wa.me/' + WSP + '?text=' + encodeURIComponent(text);
  }

  /* ======================================================================
     Dialogos accesibles (carrito y ficha de producto)
     Mueven el foco al abrir, lo atrapan dentro y lo devuelven al cerrar.
     ====================================================================== */
  var FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';

  function trapFocus(panel) {
    return function (e) {
      if (e.key !== 'Tab') return;
      var f = $$(FOCUSABLE, panel).filter(function (el) { return el.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
  }

  var cartTrap = null, pdpTrap = null;

  window.openCart = function () {
    lastFocused = document.activeElement;
    updateCartUI();
    $('#cartOverlay').dataset.open = 'true';
    var panel = $('#cartPanel');
    panel.dataset.open = 'true';
    panel.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    panel.focus();
    cartTrap = trapFocus(panel);
    document.addEventListener('keydown', cartTrap);
  };

  window.closeCart = function () {
    $('#cartOverlay').dataset.open = 'false';
    var panel = $('#cartPanel');
    panel.dataset.open = 'false';
    panel.setAttribute('aria-hidden', 'true');
    if (!isPdpOpen()) document.body.style.overflow = '';
    if (cartTrap) { document.removeEventListener('keydown', cartTrap); cartTrap = null; }
    if (lastFocused) { lastFocused.focus(); lastFocused = null; }
  };

  function isPdpOpen() { return $('#pdpOverlay').dataset.open === 'true'; }

  function slug(s) {
    return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  window.openProductModal = function (id, push) {
    var p = byId(id);
    if (!p) return;
    if (push !== false) lastFocused = document.activeElement;

    var qty = cart[p.id] || 0;
    var pdpImg = imgUrl(p.img);

    $('#pdpBreadcrumb').innerHTML =
      '<ol><li><a href="#inicio">Inicio</a></li><li><a href="#productos">Productos</a></li>' +
      '<li>' + esc(CAT[p.cat] || '') + '</li><li aria-current="page">' + esc(p.nombre) + '</li></ol>';

    $('#pdpBody').innerHTML =
      '<div class="pdp-media">' +
        '<div class="pdp-img-wrap">' + (pdpImg ? '<img src="' + pdpImg + '" alt="' + esc(p.nombre) + ' de Embutidos Ventura, presentación de ' + esc(p.unidad) + '" width="700" height="520">' : '') + '</div>' +
        (pdpImg ? '' : '<p class="pdp-ref">Foto pendiente — añade la tuya en img/' + esc(p.img) + '.webp.</p>') +
      '</div>' +
      '<div class="pdp-info">' +
        '<span class="card-cat">' + esc(CAT[p.cat] || '') + '</span>' +
        '<h2 id="pdpTitle">' + esc(p.nombre) + '</h2>' +
        '<p class="pdp-price">' + money(p.precio) + ' <small>/ ' + esc(p.unidad) + '</small></p>' +
        '<div class="pdp-buy-row">' +
          '<div class="qty-control">' +
            '<button type="button" onclick="changeQty(' + p.id + ',-1)" aria-label="Reducir cantidad">−</button>' +
            '<span class="qty-val" id="pdpqty-' + p.id + '">' + qty + '</span>' +
            '<button type="button" onclick="changeQty(' + p.id + ',1)" aria-label="Aumentar cantidad">+</button>' +
          '</div>' +
          '<button type="button" class="btn btn-primary" id="pdpadd-' + p.id + '" onclick="addToCart(' + p.id + ')">Agregar a mi carrito</button>' +
        '</div>' +
        '<div class="pdp-accordion">' +
          accItem('desc', 'Descripción del producto', true,
            '<p>' + esc(p.descripcion) + '</p>' +
            '<h3>Cómo prepararlo</h3><p>' + esc(p.preparacion) + '</p>' +
            '<h3>Rendimiento aproximado</h3><p>Presentación de ' + esc(p.unidad) + '. ' + esc(p.rendimiento) + '</p>') +
          accItem('envio', 'Entrega y conservación', false,
            '<h3>Cómo se compra</h3><p>' + esc(DATA.textos.beneficioEcommerce) + '</p>' +
            '<h3>Conservación</h3><p>' + esc(DATA.textos.conservacion) + '</p>') +
        '</div>' +
      '</div>';

    var sugeridos = PRODUCTS.filter(function (x) { return x.cat === p.cat && x.id !== p.id; }).slice(0, 4);
    $('#pdpSuggested').innerHTML = sugeridos.length
      ? '<h2>Productos relacionados</h2><div class="pdp-suggested-grid">' + sugeridos.map(function (s) {
          var sImg = imgUrl(s.img);
          return '<button type="button" class="sugg-card" onclick="openProductModal(' + s.id + ')">' +
            '<span class="sugg-img">' + (sImg ? '<img src="' + sImg + '" alt="" width="700" height="520" loading="lazy">' : '') + '</span>' +
            '<span class="sugg-name">' + esc(s.nombre) + '</span>' +
            '<span class="sugg-price">' + money(s.precio) + '</span></button>';
        }).join('') + '</div>'
      : '';

    var overlay = $('#pdpOverlay'), modal = $('#pdpModal');
    overlay.dataset.open = 'true';
    modal.setAttribute('aria-hidden', 'false');
    modal.scrollTop = 0;
    document.body.style.overflow = 'hidden';
    modal.focus();

    if (!pdpTrap) { pdpTrap = trapFocus(modal); document.addEventListener('keydown', pdpTrap); }

    if (push !== false && window.history && history.pushState) {
      history.pushState({ productId: p.id }, '', '#producto-' + slug(p.nombre));
    }
  };

  function accItem(id, titulo, abierto, contenido) {
    return '<div class="acc-item">' +
      '<h3><button type="button" class="acc-head" aria-expanded="' + abierto + '" aria-controls="acc-' + id + '" onclick="toggleAcc(this)">' +
      '<span>' + titulo + '</span><span class="plus" aria-hidden="true">+</span></button></h3>' +
      '<div class="acc-body" id="acc-' + id + '" data-open="' + abierto + '">' + contenido + '</div></div>';
  }

  window.toggleAcc = function (btn) {
    var open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!open));
    var body = document.getElementById(btn.getAttribute('aria-controls'));
    if (body) body.dataset.open = String(!open);
  };

  window.closeProductModal = function (pop) {
    var overlay = $('#pdpOverlay'), modal = $('#pdpModal');
    overlay.dataset.open = 'false';
    modal.setAttribute('aria-hidden', 'true');
    if (pdpTrap) { document.removeEventListener('keydown', pdpTrap); pdpTrap = null; }
    document.body.style.overflow = '';
    if (lastFocused) { lastFocused.focus(); lastFocused = null; }
    if (pop !== false && location.hash.indexOf('#producto-') === 0 && window.history) {
      history.pushState('', document.title, location.pathname + location.search);
    }
  };

  window.addEventListener('popstate', function (e) {
    if (e.state && e.state.productId) window.openProductModal(e.state.productId, false);
    else if (isPdpOpen()) window.closeProductModal(false);
  });

  /* ======================================================================
     FAQ
     ====================================================================== */
  window.toggleFaq = function (btn) {
    var open = btn.getAttribute('aria-expanded') === 'true';
    btn.setAttribute('aria-expanded', String(!open));
    var body = document.getElementById(btn.getAttribute('aria-controls'));
    if (body) body.dataset.open = String(!open);
  };

  /* ======================================================================
     Barra de progreso — throttle con rAF + transform (sin layout por frame)
     ====================================================================== */
  var bar = null, ticking = false, maxScroll = 1;
  function recalcScroll() {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      if (bar) bar.style.transform = 'scaleX(' + Math.min(1, window.scrollY / maxScroll) + ')';
      ticking = false;
    });
  }

  /* ======================================================================
     Animaciones de entrada
     ====================================================================== */
  function observeReveals() {
    if (!('IntersectionObserver' in window)) {
      $$('.reveal').forEach(function (el) { el.classList.add('visible'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('visible'); io.unobserve(en.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    $$('.reveal:not(.visible)').forEach(function (el) { io.observe(el); });
  }

  /* ======================================================================
     Buscador
     ====================================================================== */
  var debounceTimer;
  function wireSearch(id) {
    var el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('input', function () {
      var val = el.value;
      ['searchInput', 'searchInputMobile'].forEach(function (other) {
        if (other === id) return;
        var o = document.getElementById(other);
        if (o && o.value !== val) o.value = val;
      });
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(function () {
        searchQuery = val;
        applyProductView();
      }, 150);
    });
  }

  /* ======================================================================
     Navegacion movil
     ====================================================================== */
  window.toggleMobileNav = function (btn) {
    var nav = $('#mobileNav');
    var open = nav.dataset.open === 'true';
    nav.dataset.open = String(!open);
    btn.setAttribute('aria-expanded', String(!open));
  };

  window.closeAnnounce = function () {
    $('#announceBar').hidden = true;
    store.set(ANNOUNCE_KEY, true);
  };

  /* ======================================================================
     Arranque
     ====================================================================== */
  function init() {
    bar = $('#progressBar');
    recalcScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', recalcScroll, { passive: true });

    if (store.get(ANNOUNCE_KEY, false)) $('#announceBar').hidden = true;

    var genericLink = buildWhatsAppLink('Hola ' + NOMBRE + ', quisiera más información sobre sus productos.');
    $$('[data-wsp]').forEach(function (el) { el.href = genericLink; });

    var y = $('#year');
    if (y) y.textContent = new Date().getFullYear();

    $('#catNav').addEventListener('click', function (e) {
      var btn = e.target.closest('.catnav-btn');
      if (!btn) return;
      $$('.catnav-btn').forEach(function (b) { b.setAttribute('aria-current', 'false'); });
      btn.setAttribute('aria-current', 'true');
      currentFilter = btn.dataset.cat;
      applyProductView();
      $('#productos').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    wireSearch('searchInput');
    wireSearch('searchInputMobile');

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (isPdpOpen()) window.closeProductModal();
      else if ($('#cartPanel').dataset.open === 'true') window.closeCart();
    });

    updateCartUI();
    applyProductView();
    observeReveals();

    // Abrir ficha si la URL trae #producto-...
    if (location.hash.indexOf('#producto-') === 0) {
      var s = location.hash.replace('#producto-', '');
      var match = PRODUCTS.filter(function (p) { return slug(p.nombre) === s; })[0];
      if (match) window.openProductModal(match.id, false);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
