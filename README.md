# Navidad 10Minds

Página navideña de 10Minds: un árbol 3D en cubos, en una oficina tecnológica, con logos de lenguajes y frameworks dentro de las esferas.

El árbol empieza apagado. Al encenderlo se puede girar, tocar las esferas y a las perritas, abrir los regalos para leer consejos de programación y colgar hasta 12 esferas propias. También responde la oficina: las computadoras se prenden y apagan, y con siete toques rápidos echan humo; las sillas giran y los servidores tocan un villancico. Las esferas propias se guardan solo en el navegador de cada persona.

Hecha con [Astro](https://astro.build), TypeScript y [three.js](https://threejs.org). El resultado es un sitio estático.

## Comandos

| Comando | Qué hace |
| --- | --- |
| `pnpm install` | Instala las dependencias |
| `pnpm dev` | Abre el sitio en desarrollo, en `http://localhost:4321` |
| `pnpm check` | Revisa los tipos |
| `pnpm test` | Prueba la regla de los toques a las computadoras |
| `pnpm build` | Genera el sitio en `dist/` |
| `pnpm preview` | Muestra el resultado de `pnpm build` |

## Rendimiento

Lo que más cuesta en un celular es la cantidad de piezas que se dibujan, no su tamaño. Por eso `compact()` une todo lo que está quieto en pocas piezas. Si agregas algo que se mueve por su cuenta, márcalo con `moving()` o quedará pegado a lo que tiene alrededor.

## Publicación

Cada `git push` a `master` publica el sitio en GitHub Pages: <https://rodrygo-c-garcia.github.io/chrismas-10minds/>. El flujo está en `.github/workflows/deploy.yml`; antes de publicar corre las pruebas y revisa los tipos, y si algo falla el sitio anterior sigue en línea.

Para publicar en otro lugar, indica la dirección (sin ella, WhatsApp y las redes no muestran la imagen de vista previa) y, si el sitio va en una carpeta, su ruta:

```sh
SITE_URL=https://navidad.ejemplo.org BASE_PATH=/ pnpm build
```

## Dónde cambiar cada cosa

| Quiero cambiar | Archivo |
| --- | --- |
| El título y la descripción | `src/pages/index.astro` |
| Los logos de las esferas | Agrega o quita un SVG en `src/assets/logos/`. Debe tener `width` y `height`. |
| El nombre y la frase de cada tecnología | `src/data/technologies.ts` |
| Los consejos de los regalos | `src/data/tips.ts` |
| Los ladridos | Reemplaza `bark-high.mp3` (negra) o `bark-low.mp3` (dálmata) en `src/assets/sounds/` |
| Los demás sonidos | `src/ui/sound.ts` |
| Los botones y lo que pasa al tocar | `src/ui/app.ts` |
| Las perras | `src/scene/dogs.ts` |
| La señora que trapea | `src/scene/cleaner.ts` |
| El árbol y las luces | `src/scene/tree.ts` |
| La oficina | `src/scene/office.ts` |
| Las computadoras y lo que muestran | `src/scene/computers.ts` |
| Cuántos toques aguanta una computadora | `src/ui/patience.ts` |
| El humo, las chispas y el confeti | `src/scene/effects.ts` |
| El villancico | `src/data/carol.ts` |
| El logo de la punta y "Feliz Navidad" | `src/scene/brand.ts` |
| El giro y el zoom | `src/scene/controls.ts` |
| La calidad en celulares y equipos lentos | `LEVELS` en `src/scene/index.ts` |

`public/og.jpg` es una captura de la página: conviene renovarla si cambia la escena. `design/` guarda el prototipo original y no se publica.

## Créditos

Los créditos que se publican con la página están en `public/creditos.txt`. El ladrido de la dálmata tiene licencia CC BY, que exige mantener esa mención. El de la negra es de dominio público.

Los logos de tecnologías vienen de [devicon](https://devicon.dev) 2.16.0 (MIT, licencia en `src/assets/logos/`). Cada marca pertenece a su dueño.
