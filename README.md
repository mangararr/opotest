# MiTest — proyecto local para Visual Studio Code y GitHub Pages

Aplicación estática HTML/CSS/JavaScript. No requiere Node.js, backend ni dependencias para ejecutarse.

## Abrir en tu ordenador

1. Descomprime la carpeta del proyecto en una ubicación permanente, por ejemplo `Documentos/Proyectos/mitest-plataforma`.
2. Abre Visual Studio Code.
3. Selecciona **Archivo → Abrir carpeta...** y elige `mitest-plataforma`.
4. Para probarla, usa la extensión **Live Server** (recomendado) y pulsa **Go Live**. No abras `index.html` directamente como `file://`, porque `fetch()` necesita un servidor local.

## Publicar y conectar con GitHub

1. Crea un repositorio en GitHub.
2. En VS Code abre Terminal → New Terminal.
3. Ejecuta estos comandos desde la carpeta del proyecto (sustituye la URL):

```bash
git init
git add .
git commit -m "Primera versión de MiTest"
git branch -M main
git remote add origin https://github.com/TU-USUARIO/mitest-plataforma.git
git push -u origin main
```

4. Para los siguientes cambios:

```bash
git add .
git commit -m "Describe el cambio"
git push
```

5. Activa GitHub Pages en **Settings → Pages → Deploy from a branch → main → /(root)**.

## Organizar grupos, test y preguntas

El banco inicial se encuentra en `datos/banco.json`. Desde Administración puedes crear grupos (por ejemplo Tema 1), crear test y añadir preguntas con tantas opciones como necesites. También puedes editar, duplicar y eliminar test.

Los cambios hechos desde el panel de administración se guardan en el almacenamiento local del navegador. Para trasladarlos al proyecto y publicarlos:

1. Abre Administración → Importar / exportar.
2. Pulsa **Exportar banco.json**.
3. Copia el archivo descargado a la carpeta `datos/` de tu proyecto, sustituyendo el anterior.
4. Revisa los cambios en VS Code.
5. Ejecuta `git add .`, `git commit -m "Actualiza banco de preguntas"` y `git push`.

También puedes importar un `banco.json` desde el panel.

## Acceso mediante contraseña: limitación de GitHub Pages

La pantalla de contraseña incluida es una barrera básica del lado del cliente. La contraseña se configura en Administración → Acceso y se guarda en el navegador. No equivale a autenticación segura: el código y los archivos JSON publicados siguen siendo descargables e inspeccionables, y los datos del banco contienen las respuestas correctas.

**No uses esta protección para información confidencial ni para exámenes que necesiten impedir que los usuarios inspeccionen las respuestas.** En GitHub Pages no existe un mecanismo de contraseña de servidor integrado. Para proteger realmente todo el sitio, habría que poner una capa de autenticación delante del sitio (por ejemplo, Cloudflare Access con dominio y configuración compatibles) o migrar a un servicio con autenticación/backend. Además, la contraseña local configurada en un navegador no se sincroniza automáticamente con los demás visitantes.

## Datos e historial

- Los resultados se guardan en `localStorage` del navegador y dispositivo del usuario.
- El banco se guarda localmente tras editarlo en el panel; exporta `banco.json` para incorporarlo al repositorio.
- Los archivos publicados en un repositorio público son accesibles públicamente.
- Mantén copias de seguridad del banco antes de importaciones o cambios grandes.

## Funcionalidades actuales

- Pantalla de entrada con contraseña local opcional.
- Grupos y temas.
- Panel de administración visual.
- Crear, editar, duplicar y eliminar test.
- Añadir/eliminar preguntas y opciones de respuesta.
- Marcar respuesta correcta y añadir explicación.
- Penalización configurable por test.
- Modo de test con corrección al finalizar.
- Historial y estadísticas locales.
- Importación y exportación del banco JSON.
