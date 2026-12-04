# Reglas para cualquier agente que edite este sitio (Claude, Cursor, Lovable, Codex…)

Sitio estático de KEYS Marketing Digital. Lee también `CLAUDE.md` (historial y datos del negocio).
Si una regla de aquí choca con un pedido explícito de Yeison, manda el pedido; si no, estas reglas mandan.

## 1. Datos: no inventar nada
- No inventar teléfonos, precios, años de experiencia, cifras, garantías, NIT, reseñas, testimonios ni logos de clientes.
- Contacto público: WhatsApp +57 304 555 0119 · Contabilidad e impuestos +57 300 530 1009 (WhatsApp) · keysdigitalsolucion@gmail.com · Instagram @keys_digital_solutions.
- No mencionar Rionegro ni el Oriente Antioqueño (atención remota: Colombia, Estados Unidos y otros países).
- Español neutro con "tú" (sin "vos"). `diagnostico.html` trata de "usted" a propósito.

## 2. Diseño: lo que NO se vuelve a poner (en computador)
- Texto en degradé (`background-clip:text`), resplandores de color (`box-shadow` turquesa/neón), fondo negro puro con turquesa neón (`#35e5d0`, `#2de2c6`).
- Etiquetas pequeñas en mayúsculas encima de cada título ("eyebrow"), píldora de "novedad" arriba del título de portada, h1 gigante.
- Íconos genéricos dentro de cuadritos de color, cintas de logos en bucle (marquee), filas de "3 pasos" con números grandes, grillas de tarjetas idénticas para todo.
- Títulos genéricos de plantilla ("Cómo funciona", "Lo que dicen nuestros clientes", "¿Por qué elegirnos?"). Cada título dice algo concreto de KEYS.
- Un mismo radio para todo. Radios: botones/chips en píldora; marcos de ejemplos 12 px; tarjetas 10 px; botones de ícono 8 px; campos 6 px.
- Paleta: fondo oscuro `#0d1417`, turquesa `#6fd0c2`. Títulos en Bricolage Grotesque; texto corrido en Inter. Fuentes alojadas en `/fonts/` (nunca Google Fonts).
- Capturas reales del producto antes que ilustraciones o íconos.
- Excepción: en celular (≤ 760 px) la vista tipo app usa vidrio, neumorphism y gradient mesh **solo** en `css/app-movil.css`. No llevar esos estilos al computador.

## 3. Técnica
- `index.html` (es) y `en/index.html` (en) son archivos independientes: todo cambio de texto, meta, JSON-LD o estilo se hace en los dos.
- Sin JavaScript inline ni `onclick=`: la CSP lo bloquea. El JS va en `/js/`. Los JSON-LD sí van inline.
- Si cambia un servicio o un ejemplo: actualizar `<noscript>`, JSON-LD `ItemList` (en los dos HTML) y `llms.txt`.
- Imágenes en WebP con `width`, `height`, `loading="lazy"` (salvo la portada) y nombre nuevo si cambian (caché de 1 año). Nunca base64 dentro del HTML.
- Lo importante tiene que leerse sin JavaScript (los robots de ChatGPT, Claude y Perplexity no lo ejecutan).
- Cada página indexable: un solo `<h1>`, `<title>` ≤ 60 caracteres, description ≤ 160, canonical, `og:image`. Las internas (`gracias`, `404`, `baja`, `cuentanos`, `politica-privacidad`) van `noindex`.
- No borrar `robots.txt`, `llms.txt`, `sitemap.xml` ni las reglas de `netlify.toml` (cabeceras, CSP, 404 de archivos internos).
- Nunca poner claves secretas (Supabase service_role, Brevo, Telegram, tokens de Netlify) en el código. Solo la clave publicable va en `config.js`.
- WhatsApp se envía a mano: no automatizar envíos de WhatsApp.
- No usar el agente de IA de Netlify. No publicar (push) sin el OK de Yeison.

## 4. Antes de entregar
- Probar `/`, `/en/`, `/diagnostico.html` y `/mantenimiento-web.html` en celular (390 px) y computador: cero errores de consola y de CSP, sin scroll horizontal.
- Lighthouse móvil: rendimiento ≥ 85, accesibilidad, buenas prácticas y SEO ≥ 97.
- Buscar con `grep` que no quedó ninguno de los patrones de la sección 2 fuera de `css/app-movil.css`.
