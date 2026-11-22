# Landing Page - Uptime Aurora

Página web de presentación para publicar en internet.

## Uso

### 1. Vercel (recomendado)
1. Crear cuenta en [vercel.com](https://vercel.com)
2. Conectar el repositorio `gmolina75/uptime-aurora`
3. Configurar el directorio de salida como `landingpage`
4. Deploy automático

### 2. Netlify
1. Crear cuenta en [netlify.com](https://netlify.com)
2. New site from Git → Conectar repositorio
3. Build command: *(dejar vacío)*
4. Publish directory: `landingpage`

### 3. GitHub Pages
1. Ir a Settings → Pages
2. Branch: `main`
3. Directory: `/landingpage` (esto requiere mover index.html a root o usar workflow)

### 4. Despliegue local
```bash
# Servir localmente
npx serve landingpage
# o
python -m http.server 3002 --directory landingpage
# Acceder: http://localhost:3002
```

## Estructura

```
landingpage/
├── index.html          # Landing page principal
└── README.md           # Este archivo
```

## Características

- Diseño responsive con gradientes modernos
- Animaciones de entrada al hacer scroll
- Enlace directo a GitHub
- Badges de licencia MIT
- Sin dependencias externas (solo CDN para Font Awesome)

## Personalización

Editando `index.html`:
- Cambiar el logo: modificar el contenido del div `.logo`
- Actualizar el enlace de GitHub: buscar `github.com/gmolina75/uptime-aurora`
- Cambiar descripción: meta tags en `<head>`