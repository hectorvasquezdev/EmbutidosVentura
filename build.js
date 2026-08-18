/* ==========================================================================
   Build de Embutidos Ventura
   Todo vive en esta misma carpeta. Este script LEE:
     negocio.json, productos.json, index.template.html, css/, js/, img/
   y ESCRIBE (genera/sobrescribe):
     index.html, robots.txt, sitemap.xml, embutidos-ventura.html (un solo archivo)

   Uso:  node build.js
   ========================================================================== */
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;

const read = p => fs.readFileSync(p, 'utf8');
const readBin = p => fs.readFileSync(p);

const negocio = JSON.parse(read(path.join(ROOT, 'negocio.json')));
const catalogo = JSON.parse(read(path.join(ROOT, 'productos.json')));
const productos = catalogo.productos;
const CAT = negocio.categorias;

const esc = s => String(s).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => 'S/ ' + n.toFixed(2);

/* Una foto es opcional: solo se muestra si existe img/<nombre>.webp.
   Si no existe, la tarjeta se ve limpia (fondo degradado) en vez de una imagen rota. */
const tieneImg = nombre => fs.existsSync(path.join(ROOT, 'img', nombre + '.webp'));
const imgDisponibles = [...new Set(productos.map(p => p.img))].filter(tieneImg);

/* --- Iconos reutilizados -------------------------------------------------- */
const WSP_PATH = 'M16.04 3C9.37 3 3.98 8.39 3.98 15.06c0 2.24.6 4.36 1.7 6.19L3 29l7.94-2.6a12 12 0 0 0 5.1 1.13h.01c6.66 0 12.06-5.4 12.06-12.06C28.11 8.39 22.71 3 16.04 3zm0 21.94a9.9 9.9 0 0 1-5.05-1.39l-.36-.21-4.71 1.55 1.55-4.59-.24-.38a9.86 9.86 0 0 1-1.5-5.26c0-5.47 4.45-9.92 9.93-9.92 5.47 0 9.92 4.45 9.92 9.92s-4.45 9.28-9.54 9.28zm5.44-7.42c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.65-2.05-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.87 1.22 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.19 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35z';
const iconWsp = (w = 18) =>
  `<svg viewBox="0 0 32 32" width="${w}" height="${w}" fill="currentColor" aria-hidden="true"><path d="${WSP_PATH}"/></svg>`;

/* --- Catalogo pre-renderizado en HTML (clave para SEO) -------------------- */
function renderCatalogo(imgBase, imgExt) {
  return productos.map(p => `      <article class="card" data-id="${p.id}" data-cat="${esc(p.cat)}">
        <button type="button" class="card-media" onclick="openProductModal(${p.id})" aria-label="Ver ficha de ${esc(p.nombre)}">
          <span class="pkg-seal" aria-hidden="true">100%<br>ARTESANAL</span>
          <span class="pkg-top"><span class="mini-logo"><span class="dot"></span>Ventura</span><span>Desde 1988</span></span>
          <span class="pkg-photo-wrap">${tieneImg(p.img) ? `<img class="pkg-photo" src="${imgBase}${p.img}${imgExt}" alt="${esc(p.nombre)} artesanal de Embutidos Ventura, presentación de ${esc(p.unidad)}" width="700" height="520" loading="lazy" decoding="async">` : ''}</span>
          <span class="pkg-band">${esc(p.nombre)}</span>
        </button>
        <div class="card-body">
          <p class="card-cat">${esc(CAT[p.cat] || '')}</p>
          <h3><button type="button" onclick="openProductModal(${p.id})">${esc(p.nombre)}</button></h3>
          <p class="card-desc">${esc(p.resumen)}</p>
          <p class="price">${money(p.precio)} <small>/ ${esc(p.unidad)}</small></p>
          <div class="qty-row">
            <div class="qty-control">
              <button type="button" onclick="changeQty(${p.id},-1)" aria-label="Reducir cantidad de ${esc(p.nombre)}">&minus;</button>
              <span class="qty-val" id="qty-${p.id}">0</span>
              <button type="button" onclick="changeQty(${p.id},1)" aria-label="Aumentar cantidad de ${esc(p.nombre)}">+</button>
            </div>
            <button type="button" class="btn btn-primary btn-sm add-btn" id="addbtn-${p.id}" onclick="addToCart(${p.id})">Agregar</button>
          </div>
        </div>
      </article>`).join('\n');
}

/* --- Preguntas frecuentes ------------------------------------------------- */
const FAQS = [
  ['¿Hacen delivery? ¿A qué zonas?',
   `Sí. Actualmente entregamos en ${negocio.envios.cobertura}. Escríbenos por WhatsApp con tu distrito y te confirmamos la cobertura.`],
  ['¿Cuánto cuesta el envío?',
   `${negocio.envios.costoEnvio}. Al enviarnos tu pedido te confirmamos el costo exacto antes de que lo apruebes.`],
  ['¿Hay pedido mínimo?',
   `El pedido mínimo para delivery es de ${negocio.envios.pedidoMinimo}. Para compras menores puedes recogerlas directamente en el local.`],
  ['¿En cuánto tiempo llega mi pedido?',
   `Entre ${negocio.envios.tiempoEntrega} desde que confirmas el pedido, según tu zona y disponibilidad.`],
  ['¿Qué formas de pago aceptan?',
   `Aceptamos ${negocio.envios.metodosPago}.`],
  ['¿Venden al por mayor a bodegas o restaurantes?',
   'Sí. Manejamos precios especiales por volumen. Escríbenos por WhatsApp indicando qué productos y qué cantidades necesitas y te enviamos una cotización.'],
];

const renderFaq = () => FAQS.map(([q, a], i) => `      <div class="faq-item">
        <h3><button type="button" class="faq-q" aria-expanded="false" aria-controls="faq-${i}" onclick="toggleFaq(this)">
          <span>${esc(q)}</span><span class="plus" aria-hidden="true">+</span>
        </button></h3>
        <div class="faq-a" id="faq-${i}" data-open="false">${esc(a)}</div>
      </div>`).join('\n');

/* --- Datos estructurados -------------------------------------------------- */
function renderSchema() {
  const base = negocio.negocio.dominio;
  const local = {
    '@context': 'https://schema.org',
    '@type': 'FoodEstablishment',
    '@id': base + '/#negocio',
    name: negocio.negocio.nombre,
    description: 'Embutidos artesanales elaborados en Lima desde 1988 con recetas propias.',
    foundingDate: negocio.negocio.fundacion,
    url: base + '/',
    image: base + '/img/logo.webp',
    telephone: negocio.negocio.telefono,
    servesCuisine: 'Embutidos artesanales',
    priceRange: 'S/ 11 - S/ 23',
    address: {
      '@type': 'PostalAddress',
      streetAddress: negocio.negocio.direccion,
      addressLocality: negocio.negocio.ciudad,
      addressCountry: negocio.negocio.pais,
    },
    openingHoursSpecification: [{
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      opens: '08:00', closes: '18:00',
    }],
  };

  const items = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Catálogo de Embutidos Ventura',
    numberOfItems: productos.length,
    itemListElement: productos.map((p, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      item: {
        '@type': 'Product',
        name: p.nombre,
        description: p.descripcion,
        category: CAT[p.cat],
        image: base + '/img/' + p.img + '.webp',
        brand: { '@type': 'Brand', name: negocio.negocio.nombre },
        offers: {
          '@type': 'Offer',
          price: p.precio.toFixed(2),
          priceCurrency: 'PEN',
          availability: 'https://schema.org/InStock',
          seller: { '@id': base + '/#negocio' },
        },
      },
    })),
  };

  const faq = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map(([q, a]) => ({
      '@type': 'Question', name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };

  return [local, items, faq]
    .map(o => `<script type="application/ld+json">${JSON.stringify(o)}</script>`)
    .join('\n');
}

/* --- Redes sociales (solo si hay URL real) -------------------------------- */
function renderRedes() {
  const iconos = {
    facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.4h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1"/></svg>',
    tiktok: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16 3v3.2a5 5 0 0 0 4 3.4v3.1a8 8 0 0 1-4-1.4v5.4a6 6 0 1 1-6-6c.3 0 .7 0 1 .1v3.2a2.8 2.8 0 1 0 2 2.7V3z"/></svg>',
  };
  const activas = Object.keys(iconos).filter(k => negocio.redes[k]);
  if (!activas.length) return '';
  return '<div class="footer-social">' + activas.map(k =>
    `<a href="${esc(negocio.redes[k])}" target="_blank" rel="noopener" aria-label="${k[0].toUpperCase() + k.slice(1)} de Embutidos Ventura">${iconos[k]}</a>`
  ).join('') + '</div>';
}

/* --- Ensamblado ----------------------------------------------------------- */
function construir({ inline }) {
  const imgBase = inline ? '__IMG__' : 'img/';
  const imgExt = inline ? '' : '.webp';

  let html = read(path.join(ROOT, 'index.template.html'));
  const css = read(path.join(ROOT, 'css/styles.css'));
  const js = read(path.join(ROOT, 'js/app.js'));

  // Mapa nombre -> URL usable por el JS del navegador (carrito, ficha, sugeridos).
  // En el archivo unico no hay carpeta img/, asi que aqui se embebe como data URI.
  const imgUrls = {};
  for (const nombre of imgDisponibles) {
    imgUrls[nombre] = inline
      ? 'data:image/webp;base64,' + readBin(path.join(ROOT, 'img', nombre + '.webp')).toString('base64')
      : imgBase + nombre + imgExt;
  }

  const datos = {
    productos,
    categorias: CAT,
    whatsapp: { numero: negocio.whatsapp.numero },
    negocio: { nombre: negocio.negocio.nombre },
    imgUrls,
    textos: {
      beneficioEcommerce: 'Arma tu pedido aquí y coordina la entrega directo por WhatsApp. Te confirmamos disponibilidad, precio final, costo de envío y coordinamos el pago y la entrega.',
      conservacion: 'Conservar en refrigeración entre 0 °C y 4 °C, en su empaque original, y consumir según la fecha indicada en el envase. Una vez abierto, mantener refrigerado y consumir en el menor tiempo posible.',
    },
  };
  const datosScript = `<script>window.VENTURA=${JSON.stringify(datos)};</script>`;

  const catnav = Object.keys(CAT).map(k =>
    `<button type="button" class="catnav-btn" data-cat="${k}" aria-current="false">${esc(CAT[k])}</button>`).join('\n      ');
  const footerCats = Object.keys(CAT).map(k =>
    `<li><a href="#productos">${esc(CAT[k])}</a></li>`).join('');

  const heroImg = tieneImg('principal');

  const rep = {
    '{{DOMINIO}}': negocio.negocio.dominio,
    '{{IMGBASE}}': imgBase,
    '{{IMGEXT}}': imgExt,
    '{{CATALOGO}}': renderCatalogo(imgBase, imgExt),
    '{{HERO_PRELOAD}}': heroImg ? `<link rel="preload" as="image" href="${imgBase}principal${imgExt}" fetchpriority="high">` : '',
    '{{HERO_IMG}}': heroImg ? `<img class="hero-product-img" src="${imgBase}principal${imgExt}" alt="Embutidos artesanales elaborados por Embutidos Ventura en Lima" width="700" height="520" fetchpriority="high" decoding="async">` : '',
    '{{CATNAV}}': catnav,
    '{{FOOTER_CATS}}': footerCats,
    '{{FAQ}}': renderFaq(),
    '{{SCHEMA}}': renderSchema(),
    '{{REDES}}': renderRedes(),
    '{{ICON_WSP}}': iconWsp(28),
    '{{ICON_WSP_SM}}': iconWsp(18),
    '{{TELEFONO}}': negocio.negocio.telefono,
    '{{TEL_VISIBLE}}': negocio.whatsapp.numeroVisible,
    '{{TEL_LINK}}': negocio.negocio.telefono.replace(/[^\d+]/g, ''),
    '{{DIRECCION}}': negocio.negocio.direccion,
    '{{CIUDAD}}': negocio.negocio.ciudad,
    '{{HORARIO}}': negocio.negocio.horario,
    '{{HORARIO_CORTO}}': negocio.negocio.horarioCorto,
    '{{CSS}}': inline ? `<style>${css}</style>` : '<link rel="stylesheet" href="css/styles.css">',
    '{{JS}}': inline ? `${datosScript}\n<script>${js}</script>`
                     : `${datosScript}\n<script src="js/app.js" defer></script>`,
  };

  for (const [k, v] of Object.entries(rep)) html = html.split(k).join(v);

  if (inline) {
    // Sustituir marcadores __IMG__nombre por data URI WebP
    html = html.replace(/__IMG__([a-z-]+)/g, (_, nombre) => {
      const b64 = readBin(path.join(ROOT, 'img', nombre + '.webp')).toString('base64');
      return 'data:image/webp;base64,' + b64;
    });
    // El preload de una data URI no aporta nada: se elimina
    html = html.replace(/<link rel="preload" as="image" href="data:image\/webp;base64,[^"]*"[^>]*>\n?/, '');
  }
  return html;
}

/* --- Escritura --------------------------------------------------------------
   css/, js/ e img/ ya viven en su lugar final: no se transforman, solo se
   referencian desde index.html. Lo unico que se genera es lo siguiente: */
fs.writeFileSync(path.join(ROOT, 'index.html'), construir({ inline: false }));
// El archivo unico es solo para previsualizar/enviar por correo: no hace falta en el hosting.
if (!process.env.VERCEL) {
  fs.writeFileSync(path.join(ROOT, 'embutidos-ventura.html'), construir({ inline: true }));
}

const dominio = negocio.negocio.dominio;
fs.writeFileSync(path.join(ROOT, 'robots.txt'),
  `User-agent: *\nAllow: /\n\nSitemap: ${dominio}/sitemap.xml\n`);
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${dominio}/</loc>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`);

/* --- Informe -------------------------------------------------------------- */
const kb = n => (n / 1024).toFixed(1) + ' KB';
const sz = p => fs.statSync(p).size;
const imgFiles = fs.readdirSync(path.join(ROOT, 'img'));
const imgTotal = imgFiles.reduce((a, f) => a + sz(path.join(ROOT, 'img', f)), 0);

console.log('\nBuild completado. Archivos listos para subir al hosting:\n');
console.log('  index.html          ' + kb(sz(path.join(ROOT, 'index.html'))));
console.log('  css/styles.css      ' + kb(sz(path.join(ROOT, 'css/styles.css'))));
console.log('  js/app.js           ' + kb(sz(path.join(ROOT, 'js/app.js'))));
console.log('  img/ (' + imgFiles.length + ' archivo' + (imgFiles.length === 1 ? '' : 's') + ')       ' + kb(imgTotal));
console.log('  robots.txt + sitemap.xml');
console.log('  TOTAL               ' + kb(sz(path.join(ROOT, 'index.html')) + sz(path.join(ROOT, 'css/styles.css')) + sz(path.join(ROOT, 'js/app.js')) + imgTotal));
if (!process.env.VERCEL) {
  console.log('\n  embutidos-ventura.html  ' + kb(sz(path.join(ROOT, 'embutidos-ventura.html'))) + '  (un solo archivo, para previsualizar o enviar por correo — no subir al hosting)');
}

if (negocio.whatsapp.numero === '51999999999') {
  console.log('\n  AVISO: el numero de WhatsApp sigue siendo el de ejemplo.');
  console.log('  Editalo en negocio.json antes de publicar.\n');
}
