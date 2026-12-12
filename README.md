# Realidad Aumentada — Presentación de producto en 3D

Experiencia de Realidad Aumentada (seguimiento de imagen) con **MindAR + three.js**, lista para publicar en **GitHub Pages**.

## 🚀 Cómo publicar (1 solo clic)

1. Abre **`subir-a-github.cmd`** (doble clic). El script inicializa el repositorio, lo conecta a `https://github.com/dfran-projects/cuerpo-3d.git` y sube todo con `git push`.
2. Activa **GitHub Pages** en tu repositorio: `Settings → Pages → Source: "Deploy from a branch" → Branch: main → carpeta / (root) → Save`.
3. Abre desde tu celular:
   **https://dfran-projects.github.io/cuerpo-3d/**
   y pulsa **«Iniciar experiencia»**.

> ⚠️ La cámara solo funciona por **HTTPS** (GitHub Pages ya lo es). Abrir el `index.html` por `file://` no da acceso a la cámara.

**Prueba local (antes de publicar):** dentro de esta carpeta ejecuta `python -m http.server 8080` (o `npx serve .`) y abre `http://localhost:8080` desde el celular en la misma red Wi-Fi — `localhost` se considera seguro y la cámara funciona.

## 🖼️ El marcador

El objetivo es **`assets/marcador.png`**: imprímelo o muéstralo en otra pantalla (tablet, monitor) y apúntale con la cámara. Está compilado en **`targets/marcador.mind`** (formato nativo de MindAR).

> ⚠️ **Importante:** el marcador lleva un **borde de textura** (patrón aleatorio blanco/negro) alrededor de tu diseño. Ese borde es necesario: aporta los puntos de anclaje que MindAR necesita para detectar y fijar el modelo. **Usa siempre la versión con borde** (`assets/marcador.png`), no la imagen original sin borde.

Consejos para un buen seguimiento:
- Tamaño real: **10–15 cm** impreso (o grande en pantalla).
- Superficie plana y **bien iluminada**, sin reflejos ni brillos.
- Mantén el marcador **estable** y ocupa al menos ~30 % del encuadre.

## 📁 Estructura

```
.
├── index.html              # Página principal (import map + interfaz)
├── main.js                 # Lógica AR: MindAR + three.js
├── style.css               # Estilos de la interfaz
├── subir-a-github.cmd      # Script de subida a GitHub (1 clic)
├── assets/
│   ├── base_basic_pbr.glb  # Modelo 3D PBR — comprimido (Draco + WebP)
│   ├── logo.jpg            # Logo de la marca (overlay)
│   └── marcador.png        # Imagen a escanear (para imprimir)
└── targets/
    └── marcador.mind       # Target compilado de MindAR
```

## ⚙️ Tecnología

- **[MindAR](https://github.com/hiukim/mind-ar-js)** (image tracking) — v1.2.5
- **[three.js](https://threejs.org/)** — r150 (cargado desde CDN)
- Compresión **Draco** (geometría) + texturas **WebP**: modelo de ~31.9 MB → **~5 MB** (84 % menos), sin pérdida perceptible de geometría ni calidad.

## 🧪 Requisitos de navegador

- **Android**: Chrome 89+ (WebGL + WebRTC)
- **iOS**: Safari 16.4+ (soporte de import maps)
- Conexión **HTTPS** y permiso de cámara

## 🎨 Personalización

- Ruta del modelo: `MODEL_URL` en `main.js`
- Tamaño del modelo sobre el marcador: `TARGET_HEIGHT` en `main.js`
- Iluminación: `addLights()` en `main.js`
- Colores / logo: `style.css` y `assets/logo.jpg`
