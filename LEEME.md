# Embutidos Ventura — sitio web

Todo el proyecto está en esta única carpeta: no hay subcarpetas técnicas
separadas. Ábrela y ahí está todo — datos, estilos, lógica y el script que
arma la página.

## Lo primero: 3 cosas antes de publicar

Abre **`negocio.json`** y reemplaza:

1. `whatsapp.numero` → tu número real, formato `51987654321` (código de país, sin `+`, sin espacios)
2. `whatsapp.numeroVisible` y `negocio.telefono` → el mismo número, formato legible
3. `negocio.direccion` → tu dirección real

Luego ejecuta `node build.js`. Si el número sigue siendo el de ejemplo, el build te avisa.

---

## Cómo cambiar precios y productos

Todo el catálogo está en **`productos.json`**. No hace falta tocar código.

Para cambiar un precio, cambia el número:

```json
{ "id": 1, "nombre": "Jamón Inglés", "precio": 18.90, ... }
```

Para añadir un producto, copia un bloque completo, cambia el `id` (debe ser único) y ajusta los campos. El campo `img` es el nombre del archivo en `img/` sin extensión.

Después de cualquier cambio: ejecuta `node build.js`.

---

## Estructura

```
negocio.json              ← EDITA AQUÍ: teléfono, dirección, horarios, envíos
productos.json             ← EDITA AQUÍ: catálogo, precios, descripciones

css/styles.css             estilos
js/app.js                  lógica (carrito, buscador, ficha)
img/*.webp                 imágenes de producto
index.template.html        plantilla (la usa build.js para generar index.html)
build.js                   ← ejecuta esto: node build.js

index.html                 ← GENERADO. Este archivo + css/, js/, img/, robots.txt
robots.txt                    y sitemap.xml son lo que subes al hosting.
sitemap.xml
embutidos-ventura.html     ← GENERADO: un solo .html, para previsualizar o enviar por correo
```

`css/`, `js/` e `img/` no se "compilan" ni se copian a otro lado: son los
mismos archivos que sirve el sitio, así que se editan directo ahí.

## Build

```bash
node build.js
```

Regenera **`index.html`**, **`robots.txt`**, **`sitemap.xml`** y **`embutidos-ventura.html`**
a partir de `negocio.json`, `productos.json` e `index.template.html`.

Para publicar, sube toda la carpeta a tu hosting (o, como mínimo: `index.html`,
`css/`, `js/`, `img/`, `robots.txt`, `sitemap.xml` — no hace falta subir
`index.template.html`, `build.js`, `negocio.json`, `productos.json` ni
`embutidos-ventura.html`, esos son solo para editar y regenerar el sitio).

**No edites `index.html`, `robots.txt`, `sitemap.xml` ni `embutidos-ventura.html`
a mano** — se sobrescriben por completo en cada `node build.js`.

---

## Cómo cambiar las fotos de producto

Reemplaza los archivos de `img/` manteniendo el nombre. Antes de hacerlo,
conviértelos a WebP y redimensiona a 700×520 px:

```bash
# ImageMagick
convert foto.jpg -resize 700x520^ -gravity center -extent 700x520 -quality 82 img/jamones.webp
```

Si quieres una imagen distinta por producto (en vez de una por categoría),
añade el archivo a `img/` y pon su nombre en el campo `img` del producto.

**Recomendación:** las imágenes actuales son ilustraciones de ejemplo.
Fotos reales de tus productos son lo que más va a mejorar las ventas.

---

## Configuración del servidor

Para que la optimización funcione, activa compresión y caché.

**Nginx:**

```nginx
gzip on;
gzip_types text/html text/css application/javascript image/svg+xml;

location ~* \.(webp|css|js|woff2)$ {
  add_header Cache-Control "public, max-age=31536000, immutable";
}

add_header X-Content-Type-Options "nosniff" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header X-Frame-Options "DENY" always;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

**Apache (`.htaccess`):**

```apache
<IfModule mod_deflate.c>
  AddOutputFilterByType DEFLATE text/html text/css application/javascript
</IfModule>
<IfModule mod_expires.c>
  ExpiresActive On
  ExpiresByType image/webp "access plus 1 year"
  ExpiresByType text/css "access plus 1 year"
  ExpiresByType application/javascript "access plus 1 year"
</IfModule>
Header always set X-Content-Type-Options "nosniff"
Header always set X-Frame-Options "DENY"
```

---

## Aún pendiente

- **Número de WhatsApp real** (sin esto no se puede vender)
- **Dirección y teléfono reales**
- **Fotos reales de producto**
- **`img/og-cover.jpg`** (1200×630 px) — es la imagen que aparece cuando alguien
  comparte el enlace por WhatsApp. Sin ella, el enlace sale sin imagen.
- **Redes sociales**: en `negocio.json` están en `null`, por lo que los iconos
  no aparecen. Pon la URL real cuando las tengas.
- **Información nutricional**: se retiró la de ejemplo porque era inventada.
  Si quieres incluirla, necesitas un análisis de laboratorio real — en Perú la
  información nutricional en etiquetado está regulada.
- **Testimonios**: se retiraron los inventados. Cuando tengas reseñas reales
  (con permiso del cliente), se pueden añadir.

---

## Qué se corrigió respecto a la versión anterior

Medido con Chromium bajo Slow 4G + CPU 4× en móvil de 390 px:

| Métrica | Antes | Después |
|---|---:|---:|
| HTML descargado | 6 046 ms | 214 ms |
| LCP | 2 104 ms | 728 ms |
| Load completo | 6 328 ms | 690 ms |
| Bytes transferidos | 1 205 KB | 122 KB |
| Productos visibles sin JS | 0 | 12 |
| Contraste del botón WhatsApp | 1.98:1 ❌ | 7.67:1 ✅ |
| Objetivos táctiles < 24 px | 13 | 0 |
| Foco al abrir la ficha | se perdía | va al diálogo y vuelve |
| Carrito al recargar | se perdía | se conserva |
