# MiTest — aplicación de test para GitHub Pages

Aplicación estática construida con HTML, CSS y JavaScript. No necesita backend ni dependencias.

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub, por ejemplo `aplicacion-test`.
2. Sube el contenido de esta carpeta a la raíz del repositorio.
3. En GitHub abre **Settings → Pages**.
4. En **Build and deployment**, selecciona **Deploy from a branch**.
5. Selecciona la rama `main` y la carpeta `/ (root)`, y guarda.
6. Espera a que GitHub publique el sitio. La dirección será similar a `https://TU-USUARIO.github.io/aplicacion-test/`.

## Añadir preguntas

1. Duplica `datos/test_001.json` y ponle otro nombre, por ejemplo `test_002.json`.
2. Edita el título, descripción, preguntas y respuestas.
3. Añade el test a `datos/categorias.json`.

### Formato de cada pregunta

- `id`: identificador único dentro del test.
- `pregunta`: texto de la pregunta.
- `opciones`: lista de respuestas.
- `correcta`: índice de la respuesta correcta empezando por cero (0 = primera opción).
- `explicacion`: explicación opcional que aparece en la corrección.

### Penalización

En cada test puedes configurar:

```json
"penalizacion": {
  "activa": true,
  "valor": 0.25
}
```

Si `activa` es `false`, no se descuentan puntos. Si es `true`, se resta `valor` por cada error. Las preguntas en blanco no penalizan. La puntuación mínima es cero y la nota se calcula sobre el total de preguntas.

## Funciones incluidas

- Modo examen y modo estudio (la corrección se muestra al finalizar en ambos).
- Selección de cantidad de preguntas.
- Penalización configurable por test.
- Corrección automática con explicación.
- Historial y estadísticas guardados en `localStorage` del navegador.

## Limitaciones importantes

- Los resultados se guardan únicamente en el navegador y dispositivo donde se realizan los test; no se sincronizan entre dispositivos ni usuarios.
- Los archivos JSON del repositorio son públicos si el repositorio es público. Por tanto, las respuestas correctas también pueden inspeccionarse desde el navegador. Esta solución es adecuada para autoestudio, no para exámenes de alta seguridad.
- El modo estudio y el modo examen comparten corrección al finalizar, según la configuración inicial elegida. Se puede ampliar después para mostrar feedback inmediato en modo estudio.
- La selección de 10/20/30 preguntas toma las primeras preguntas del archivo; se puede ampliar para selección aleatoria.
