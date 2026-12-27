# Publicar Papa Maldita

| Dónde | Cómo sale |
|---|---|
| Web | Sola, con cada cambio que llega a `main` (`.github/workflows/web.yml`) |
| Android y iOS | Al subir una etiqueta `v1.2.3`, o a mano en Actions → Apps → Run workflow |

## Sacar una versión nueva

1. Cambia `version` en `package.json` y guarda el cambio en `main`.
2. Sube la etiqueta con ese número: `git tag v1.0.1` y `git push origin v1.0.1`.
3. Los archivos aparecen en Releases.

Sin los pasos de abajo, el APK sirve para probar y los archivos de tienda salen sin firmar. El APK
de prueba se firma con una llave distinta cada vez: para actualizarlo hay que desinstalar el anterior.

## Google Play

1. Abre una cuenta en [Play Console](https://play.google.com/console/signup). Las cuentas personales nuevas
   deben hacer antes una [prueba cerrada con 12 personas durante 14 días](https://support.google.com/googleplay/android-developer/answer/14151465).
2. Crea la llave de firma. Te pedirá una contraseña: guárdala junto con el archivo, fuera del repositorio.

   ```powershell
   & "C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe" -genkeypair -keystore papa.keystore -alias papa -keyalg RSA -keysize 2048 -validity 10000
   ```

3. Guarda la llave en GitHub:

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\papa.keystore")) | gh secret set ANDROID_KEYSTORE_B64 --repo edgaru/papa-maldita
   ```

   ```powershell
   gh secret set ANDROID_KEYSTORE_PASSWORD --repo edgaru/papa-maldita
   ```

   ```powershell
   gh secret set ANDROID_KEY_ALIAS --repo edgaru/papa-maldita --body papa
   ```

4. Vuelve a correr Apps y sube a Play Console el archivo `papa-maldita-google-play-firmada.aab`.

## App Store

1. Inscríbete en el [Apple Developer Program](https://developer.apple.com/programs/).
2. En App Store Connect crea la app con el identificador `io.github.edgaru.papamaldita`.
3. En Usuarios y acceso → Integraciones, crea una llave de API con rol de administrador y descarga el `.p8`.
4. Guarda cuatro secretos en el repositorio (Settings → Secrets and variables → Actions):
   `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (el contenido del archivo) y `APPLE_TEAM_ID`.
5. Vuelve a correr Apps: firma la app y la sube a TestFlight. Este paso aún no se ha probado, porque necesita la cuenta.

## Anuncios

Las apps ofrecen un anuncio voluntario al perder la última vida: quien lo ve completo revive, una vez por partida.
La web no tiene anuncios. Hoy salen los **de prueba** de Google, que no pagan. Para cobrar:

1. Abre una cuenta en [AdMob](https://admob.google.com) y agrega dos apps, una de Android y una de iPhone.
2. En cada una crea un bloque de anuncios **con recompensa** (*Rewarded*).
3. Cambia los cuatro identificadores de `admob` en `package.json`: `app` lleva `~` y `rewarded` lleva `/`. No son secretos.
4. En AdMob → Privacidad y mensajes, [crea el mensaje para Europa](https://support.google.com/admob/answer/10113207) en los
   idiomas del juego. Sin él, el botón de revivir no aparece allá.
5. No toques tus propios anuncios reales: Google puede suspender la cuenta. Registra antes tu teléfono como
   [dispositivo de prueba](https://support.google.com/admob/answer/9691433).
6. Cuando la app esté en las tiendas, publica el [app-ads.txt](https://support.google.com/admob/answer/9363762) en la raíz de tu
   sitio. Necesita un dominio propio.

Qué declarar en las tiendas:

| Dónde | Qué |
|---|---|
| Play Console → Anuncios | La app contiene anuncios |
| Play Console → ID de publicidad | Sí lo usa, para publicidad |
| Play Console → Público objetivo | De 13 años en adelante. Si incluyes niños aplican [otras reglas](https://support.google.com/googleplay/android-developer/answer/9893335) |
| Play Console → Seguridad de los datos | Lo que lista Google para [su SDK de anuncios](https://developers.google.com/admob/android/privacy/play-data-disclosure) |
| App Store Connect → Privacidad | Lo que lista Google para [iPhone](https://developers.google.com/admob/ios/privacy/data-disclosure) |

## Ficha de las tiendas

- **Nombre, descripción corta y larga** en 13 idiomas: `title`, `desc` e `intro` en `js/lang.js`. Las pruebas vigilan que quepan.
- **Imágenes** en `tienda/`: icono de 1024, gráfico de Google Play por idioma y capturas en español e inglés.
  El icono de 512 es `img/icon-512.png`.
- **Privacidad:** https://edgaru.github.io/papa-maldita/privacy.html. Explica los anuncios de las apps.

## Cambiar de dominio

Cambia `homepage` en `package.json` y `data-home` en `index.html`. Hazlo antes de un lanzamiento grande: cada enlace
que se comparte lleva la dirección dentro. Además, GitHub Pages
[no permite usarse para un negocio en línea](https://docs.github.com/pages/getting-started-with-github-pages/github-pages-limits).
