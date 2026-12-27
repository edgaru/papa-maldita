# Papa Maldita

**En Google Play:** https://play.google.com/store/apps/details?id=com.fresnosoft.papamaldita

Te pasaron la papa maldita. Sobrevive una vuelta al sartén, ponle tu trampa y pásala.

**Jugar:** https://edgaru.github.io/papa-maldita/ · **Android y iOS:** [Releases](https://github.com/edgaru/papa-maldita/releases)

En español, inglés, chino, hindi, árabe, francés, bengalí, portugués, ruso, indonesio, urdu, alemán y japonés.

![Una papa con siete ojos dentro de un sartén lleno de trampas](img/preview-es.jpg)

## Cómo se juega

- **Toca** (o barra espaciadora) para saltar y **mantén** para saltar más alto.
- **Toca en el aire** para caer de golpe.
- Si sobrevives, dejas una trampa. Solo puedes pasar la papa si también sobrevives a tu trampa.

## Cómo funciona

No hay servidor ni cuentas. El enlace contiene los nombres, las trampas y la jugada con la que
el último jugador ganó. Al abrirlo, el juego repite esa jugada y rechaza la papa si no gana.

| Archivo | Qué hace |
|---|---|
| `js/sim.js` | Motor: física, choques y buscador de jugadas ganadoras |
| `js/codec.js` | Convierte una papa en enlace y la valida al recibirla |
| `js/rules.js` | Cartas, vidas y mensajes |
| `js/lang.js` | Todos los textos, en 13 idiomas |
| `js/i18n.js` | Detecta el idioma y pone datos y plurales |
| `js/render.js` | Dibujo en canvas |
| `js/audio.js` | Música y efectos sintetizados |
| `js/ads.js` | Anuncio voluntario de las apps (AdMob) y permiso de privacidad |
| `js/game.js` | Pantallas y controles |
| `tools/build.js` | Arma `dist/` (sitio, una página por idioma) y `www/` (apps) |
| `tools/arte.html` | Dibuja iconos y carteles con el código del juego |
| `android/`, `ios/` | Apps, con [Capacitor](https://capacitorjs.com) |

Si cambias la física en `js/sim.js`, las papas que ya circulan pueden dejar de validar.

## Desarrollo

El juego es HTML y JavaScript sin dependencias. Con Node 24:

    npm test
    npm run build
    python -m http.server 8123 -d dist

Para las apps, `npm ci` y luego `npm run android` o `npm run ios`. Cómo publicarlas: [PUBLICAR.md](PUBLICAR.md).

Para agregar un idioma, copia un bloque de `js/lang.js` y agrega su código en `LOCALE` (`tools/build.js`).
Las pruebas dicen qué falta.

Fuentes: Knewave y Rubik, con licencia SIL OFL 1.1 (`fonts/`).
