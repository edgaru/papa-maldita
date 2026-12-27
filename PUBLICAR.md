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

## Ficha de las tiendas

- **Nombre, descripción corta y larga** en 13 idiomas: `title`, `desc` e `intro` en `js/lang.js`. Las pruebas vigilan que quepan.
- **Imágenes** en `tienda/`: icono de 1024, gráfico de Google Play por idioma y capturas en español e inglés.
  El icono de 512 es `img/icon-512.png`.
- **Privacidad:** https://edgaru.github.io/papa-maldita/privacy.html. El juego no recopila datos.

## Cambiar de dominio

Cambia `homepage` en `package.json` y `data-home` en `index.html`. Hazlo antes de un lanzamiento grande: cada enlace
que se comparte lleva la dirección dentro. Además, GitHub Pages
[no permite usarse para un negocio en línea](https://docs.github.com/pages/getting-started-with-github-pages/github-pages-limits).
