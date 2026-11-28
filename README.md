# Tiempo en YouTube

Extensión para Firefox y Chrome que guarda en el perfil del navegador el tiempo que pasas en YouTube y lo que ves. Abre el panel desde el icono de la extensión para consultar hoy, los últimos siete días o todo el historial.

## Cargar en Firefox

1. Abre `about:debugging#/runtime/this-firefox` en Firefox.
2. Pulsa **Cargar complemento temporal…** y selecciona `extension/manifest.json`.
3. Vuelve a cargar YouTube si ya lo tenías abierto. Abre **Tiempo en YouTube** desde el menú de extensiones para consultar la actividad.

Firefox retira los complementos temporales al reiniciarse. Una instalación permanente en Firefox estándar requiere una versión firmada por Mozilla.

## Cargar en Chrome

Requiere Chrome 111 o posterior.

1. Ejecuta `python3 scripts/build.py chrome` desde el repo.
2. Abre `chrome://extensions` y activa **Modo de desarrollador**.
3. Pulsa **Cargar descomprimida** y selecciona la carpeta `dist/chrome/`.
4. Vuelve a cargar YouTube si ya lo tenías abierto y abre **Tiempo en YouTube** desde el menú de extensiones.

## Preparar los paquetes

Ejecuta `python3 scripts/build.py` para generar las carpetas `dist/chrome/` y `dist/firefox/` y un ZIP para cada navegador. Ambos paquetes toman su versión de `extension/manifest.json`. El historial se guarda por separado en cada perfil del navegador.

## Cómo se mide el tiempo

- **En YouTube** suma el tiempo en el que la página está visible y tiene el foco, incluidas búsquedas y pausas.
- **Viendo vídeos** suma el tiempo real durante el que avanza la reproducción. Si ves dos minutos de contenido a velocidad 2×, registra aproximadamente un minuto. Se excluyen los saltos, la reproducción en segundo plano y los anuncios identificados por el reproductor.
- Cada vídeo muestra el tiempo acumulado, el formato (vídeo, Short o directo) y la categoría que expone YouTube, como Música o Videojuegos. Si YouTube no proporciona la categoría, aparece **Sin categoría**. Los datos se agrupan por día según la hora local.

La extensión funciona en la web de YouTube y tiene desactivado el acceso a ventanas privadas. Usa los metadatos que ya están disponibles en la página y guarda los datos en el almacenamiento local de la extensión.
