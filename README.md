# Portafolio de Archye

Portafolio de desarrollo backend e IA, en español, inglés y portugués de Brasil.

**https://archdev19.github.io/portafolio-web/**

React 19, Vite 8, Three.js (React Three Fiber y Rapier), WebGL y Canvas 2D. Sin servidor: es un sitio estático.

## Desarrollo

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # genera dist/ para /portafolio-web/
```

Cada cambio en `main` se compila y se publica solo (`.github/workflows/deploy.yml`).

## Dónde se cambia cada cosa

| Qué | Archivo |
|---|---|
| Frases de la página | `src/textos/es.js`, `en.js` y `pt.js`: las mismas claves en los tres |
| Enlaces, tecnologías, proyectos y certificados | `src/content.js` |
| Currículum | `public/cv/CV-Archye-Pena-Gomez.pdf` |
| Certificados (imágenes o PDF) | `public/certificados/` |

## Cómo se mantiene fluido

- La presentación carga la página mientras el logo está quieto, así la animación nunca compite con la carga (`src/lib/intro.js`).
- Lo pesado de cada sección se prepara de a una tarea, en los ratos libres del navegador (`src/lib/cola.js`).
- El agujero negro, con más de 3000 puntos por cuadro, se dibuja en un hilo aparte (`src/lib/agujero.worker.js`).
- Las secciones lejanas no se pintan, y toda animación se detiene fuera de la pantalla.
- Con «movimiento reducido» en el sistema, o con el botón de pausa del menú, la página queda quieta.

## Idioma

Se elige según los idiomas del navegador; si ninguno coincide, se usa inglés. El selector del menú guarda la preferencia,
y `?lang=es`, `?lang=en` o `?lang=pt` fuerzan un idioma desde el enlace.
