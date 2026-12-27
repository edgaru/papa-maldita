# Crea la llave de firma de Google Play y la guarda en GitHub. Se corre una sola vez.
# La contraseña la escribes tú; no se muestra ni se guarda en este equipo.
param([string]$Carpeta = (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'papa-maldita-llave'), [string]$Repo = 'edgaru/papa-maldita')
$ErrorActionPreference = 'Stop'
$llave = Join-Path $Carpeta 'papa.keystore'
$keytool = 'C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
if (Test-Path $llave) { throw "Ya existe $llave. No la reemplazo: sin ella no podrias actualizar la app." }

function Get-Texto($s) { (New-Object System.Net.NetworkCredential('', $s)).Password }
$a = Get-Texto (Read-Host 'Contrasena nueva para la llave (8 o mas letras, numeros o signos, sin acentos)' -AsSecureString)
$b = Get-Texto (Read-Host 'Repitela' -AsSecureString)
if ($a -cne $b) { throw 'No coinciden. Vuelve a correr el comando.' }
if ($a -notmatch '^[\x21-\x7E]{8,}$') { throw 'Usa 8 o mas caracteres, sin espacios ni acentos.' }

New-Item -ItemType Directory -Force $Carpeta | Out-Null
$env:PAPA_CLAVE = $a
try {
  & $keytool -genkeypair -keystore $llave -alias papa -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=Papa Maldita' -storepass:env PAPA_CLAVE
  if ($LASTEXITCODE) { throw 'No se pudo crear la llave.' }
} finally { Remove-Item Env:PAPA_CLAVE }

[Convert]::ToBase64String([IO.File]::ReadAllBytes($llave)) | gh secret set ANDROID_KEYSTORE_B64 --repo $Repo
if ($LASTEXITCODE) { throw 'GitHub no guardo la llave.' }
$a | gh secret set ANDROID_KEYSTORE_PASSWORD --repo $Repo
if ($LASTEXITCODE) { throw 'GitHub no guardo la contrasena.' }
gh secret set ANDROID_KEY_ALIAS --repo $Repo --body papa
if ($LASTEXITCODE) { throw 'GitHub no guardo el alias.' }
Write-Host "Listo. Respalda la carpeta $Carpeta y tu contrasena en un lugar seguro."
