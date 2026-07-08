# 🍬 Bomboné PWA — Guía de Instalación y Despliegue

Una app de gestión de pedidos para tu emprendimiento de chocolates y dulces.
Funciona en **Android**, **iPhone** y **computador** como app instalable.

---

## 📁 Estructura del proyecto

```
bombone-pwa/
├── public/
│   ├── index.html          ← Página principal con splash screen
│   ├── manifest.json       ← Configuración PWA
│   ├── service-worker.js   ← Cache offline
│   └── icons/
│       ├── icon-192.png    ← Icono app (192x192)
│       └── icon-512.png    ← Icono app (512x512)
├── src/
│   ├── index.js            ← Entrada React
│   └── App.jsx             ← App completa
├── package.json
└── README.md
```

---

## 🚀 Opción 1 — Netlify (RECOMENDADA, GRATIS, 5 minutos)

### Paso 1: Instalar dependencias y construir

```bash
# Abre la terminal en la carpeta bombone-pwa
npm install
npm run build
```

Esto crea la carpeta `build/` con la app lista.

### Paso 2: Subir a Netlify

1. Ve a **[netlify.com](https://netlify.com)** y crea cuenta gratis
2. En el dashboard haz clic en **"Add new site" → "Deploy manually"**
3. **Arrastra y suelta** la carpeta `build/` al área de deploy
4. ¡Listo! Netlify te da una URL tipo `https://bombone-abc123.netlify.app`

### Paso 3: Instalar en el teléfono

**Android (Chrome):**
1. Abre la URL en Chrome
2. Aparecerá banner "Añadir a pantalla de inicio"
3. O ve al menú (⋮) → "Instalar app"

**iPhone (Safari — OBLIGATORIO usar Safari):**
1. Abre la URL en Safari
2. Toca el botón compartir (□↑)
3. Selecciona "Añadir a pantalla de inicio"
4. Toca "Añadir"

---

## 🚀 Opción 2 — Vercel (también gratis)

```bash
npm install -g vercel
npm install
npm run build
vercel --prod
```

---

## 🚀 Opción 3 — GitHub Pages (gratis, requiere cuenta GitHub)

```bash
npm install
npm install --save-dev gh-pages
```

Agrega en `package.json`:
```json
"homepage": "https://TU_USUARIO.github.io/bombone",
"scripts": {
  "predeploy": "npm run build",
  "deploy": "gh-pages -d build"
}
```

```bash
npm run deploy
```

---

## 💻 Ejecutar en local (para probar)

```bash
npm install
npm start
```

Abre `http://localhost:3000` en el navegador.

---

## 💾 Almacenamiento de datos

Todos los pedidos se guardan en **localStorage** del navegador/teléfono.
- Los datos **NO se borran** al cerrar la app
- Los datos son **locales** en cada dispositivo
- Para transferir datos entre dispositivos, usa la función de exportar (próximamente)

---

## 📱 Características PWA

✅ Funciona **offline** (sin internet)
✅ Se instala como app nativa
✅ Icono en pantalla de inicio
✅ Pantalla completa sin barras del navegador
✅ Banner automático de instalación en Android

---

## 🛠 Requisitos

- Node.js 16 o superior
- npm 8 o superior

Descarga Node.js en: https://nodejs.org

---

## 🔧 Personalización de precios

Los precios de los productos se pueden cambiar en `src/App.jsx`, busca:

```javascript
const PRODUCTS = [
  { id: 1, name: "Paletas de Chocolate",  icon: "🍫", price: 5000  },
  { id: 2, name: "Oso de Chocolate",      icon: "🐻", price: 12000 },
  { id: 3, name: "Fresas con Chocolate",  icon: "🍓", price: 8000  },
  { id: 4, name: "Galletas de Chocolate", icon: "🍪", price: 6000  },
  { id: 5, name: "Letras de Chocolate",   icon: "🔤", price: 15000 },
];
```

Cambia el valor de `price` según tus precios reales.

---

## ❓ Problemas frecuentes

**"npm no se reconoce como comando"**
→ Instala Node.js desde https://nodejs.org y reinicia la terminal

**"No aparece el banner de instalación"**
→ En iPhone DEBES usar Safari. En Android usa Chrome.

**"Los datos se borraron"**
→ Asegúrate de no limpiar datos del navegador/app

---

Hecho con 💕 para Bomboné
