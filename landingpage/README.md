# Landing Page - Uptime Aurora

Página web de presentación para publicar en internet.

## 🚀 Despliegue Rápido

### 1. Vercel (Recomendado)
1. Crear cuenta en [vercel.com](https://vercel.com)
2. Importar repositorio desde GitHub: `gmolina75/uptime-aurora`
3. En **Output Directory** escribir: `landingpage`
4. Click en **Deploy**

### 2. Netlify
1. Crear cuenta en [netlify.com](https://netlify.com)
2. **New site from Git** → Conectar GitHub
3. Seleccionar repositorio: `gmolina75/uptime-aurora`
4. Build command: *(dejar vacío)*
5. Publish directory: `landingpage`
6. **Deploy site**

### 3. GitHub Pages (automático)

Landing pública: https://portafolio.giancarlomolina.com/uptime-aurora/

El workflow `.github/workflows/pages.yml` publica los cambios de la landing desde `main` utilizando servidores de GitHub, sin runner self-hosted. También puede ejecutarse manualmente desde Actions.

`tools/build-pages.py` prepara únicamente `index.html`, `uptimeaurora.html`, la imagen social y `.nojekyll`. Ajusta las direcciones canónica y de Open Graph para GitHub Pages en la copia publicada; el HTML fuente conserva la configuración de aurorasi.com. No publica el backend, datos, configuración ni el resto del repositorio.

### 4. Despliegue local
```bash
# Servir localmente
npx serve landingpage
# o
python -m http.server 3002 --directory landingpage
# Acceder: http://localhost:3002/uptimeaurora.html
```

## 📁 Estructura

```
landingpage/
├── uptimeaurora.html          # HTML único: estilos, fuentes, iconos y JavaScript incrustados
└── README.md           # Este archivo
```

## 🎨 Personalización

Editando `uptimeaurora.html`:
- **Cambiar el logo**: Modificar el contenido del div `.logo`
- **Actualizar enlaces de GitHub**: Buscar `github.com/gmolina75/uptime-aurora`
- **Modificar descripción**: Meta tags en `<head>`
- **Cambiar colores**: Variables CSS del bloque `<style>` → `:root` (`--primary`, `--secondary`, etc.)

## ✨ Características del Diseño

- Identidad oscura con acentos cian y rosa, tipografía jerarquizada y navegación por secciones.
- Vista ilustrativa del panel con datos de ejemplo, sin conexión a servicios reales.
- Catálogo de funcionalidades existentes y acceso a instalación y documentación.
- Diseño responsive, navegación por teclado y soporte para movimiento reducido.
- Contenido visible sin JavaScript; estilos, fuentes e iconos incrustados, sin dependencias de CDN.

## 🔗 Enlaces Relevantes

- **Repositorio GitHub**: https://github.com/gmolina75/uptime-aurora
- **Documentación completa**: https://github.com/gmolina75/uptime-aurora#readme
- **Changelog**: https://github.com/gmolina75/uptime-aurora/blob/main/CHANGELOG.md

## 📄 Licencia

MIT License - Libre para uso comercial y personal.
## Demo y guía de primer monitor

La sección `#demo` permite seleccionar servicios, filtrar estados, simular una caída o recuperación, pausar y restablecer los datos. La guía `#primer-monitor` incluye un formulario de práctica que añade un monitor HTTP(s) a esa demo. Todos los datos y métricas son ficticios, solo viven en memoria y desaparecen al recargar. No se realizan comprobaciones de red ni se envían alertas.

La interacción vive en el bloque `<script>` de `uptimeaurora.html`, sin archivos adicionales. Sin JavaScript permanecen disponibles el catálogo, los pasos de la guía y la instalación.

Para publicar la landing solo necesitas copiar `uptimeaurora.html`. También puedes abrirlo directamente en el navegador, sin servidor ni conexión para cargar sus recursos visuales.

La dirección de la landing publicada es `/uptimeaurora.html`; configura una redirección en tu alojamiento si quieres servirla también desde `/`.

## Metadatos y vista previa al compartir

La cabecera del HTML define título, descripción, palabras clave, autor, favicon incrustado, Open Graph y Twitter Card. La portada para compartir utiliza `https://aurorasi.com/uptimeaurora-social.png`. Sube el archivo `docs/assets/uptimeaurora-social.png` del repositorio a la raíz pública del sitio, junto al HTML; no se incrusta como base64 porque los lectores de vistas previas necesitan descargar una imagen pública. Esto no añade dependencias visuales al abrir la landing.

Las palabras clave describen el contenido, pero la tarjeta al compartir se configura con las etiquetas Open Graph. Para verificar la vista previa real debes publicar el HTML en una URL accesible sin inicio de sesión; abrir un archivo local no permite comprobar WhatsApp. La presentación final y la caché dependen del servicio que lee el enlace.

URL pública canónica configurada: `https://aurorasi.com/uptimeaurora.html`. Publica el archivo `uptimeaurora.html` en esa dirección. Actualiza juntos `canonical` y `og:url` si cambia la URL.

Para activar la vista previa en producción, publica ambos archivos: `landingpage/uptimeaurora.html` como `/uptimeaurora.html` y `docs/assets/uptimeaurora-social.png` como `/uptimeaurora-social.png`. La imagen pública es exclusiva de la tarjeta al compartir; el diseño, fuentes, iconos, CSS y JavaScript de la landing siguen incrustados en el HTML.
