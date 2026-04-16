# Venta de Inmuebles / Análisis de Antigüedades con IA

Este es un prototipo funcional diseñado para analizar objetos, antigüedades e inmuebles usando Inteligencia Artificial, y juntar los resultados de una API con precios del mercado en tiempo real (webscraping a mercado libre para extraer precios).  Hice este proyecto para resolver un problema presentado por mi papá. Junto a mis tíos deben vaciar la casa de mis abuelos y hay muchos objetos que pueden ser vendidos, sin embargo, cuando mi papa le sacaba foto y se la mandaba a chatgpt para que le de recomendaciones de si vender eso o no, tenia un limite por día y no podia preguntarle más. Por eso, el me propuso este proyecto para poder mandarle muchas fotos de un mismo producto a una IA que analice las imagenes, les extraiga distintas características, y se muestren en pantalla en forma de tabla/cards.

## Arquitectura del Proyecto (Backend)

La aplicación está construida sobre **Node.js + Express** en el lado del servidor. El código respeta el principio de "separación de responsabilidades" (Separation of Concerns), dividiendo la lógica principal en "servicios" dedicados dentro de la carpeta `/services` (uno exclusivo para la IA y otro para buscar precios).

### Tecnologías utilizadas
- **Core:** Node.js (ES Modules), Express.
- **Base de Datos:** PostgreSQL (alojada en Neon DB) mediante la librería `pg`.
- **Procesamiento de Imágenes:** Multer (para la subida local/temporal de archivos).
- **Servicios Externos:**
  - **OpenAI (GPT-4o-mini):** Usado con capacidad "Vision" para analizar fotos de productos, identificar estado, categoría y emitir una valuación experta.
  - **Web Scraping:** Usando las librerías `axios` y `cheerio`, el backend lee automáticamente el HTML de Mercado Libre para extraer precios de referencia. Para armar la URL de búsqueda, se usa la librería `slugify` (que convierte textos como "Silla de Madera" a formato de link "silla-de-madera").
- **Frontend:** Vanilla JS, HTML y CSS (Servido directamente desde el backend a través de la carpeta `/public`).

### Estructura de Directorios (Backend Focus)
- `/index.js`: Punto de entrada de la API. Orquesta los endpoints, middleware y servidor estático.
- `/dbconfig.js`: Configura el connection pool de PostgreSQL apuntando a Neon.
- `/services/openaiService.js`: Modula y encapsula toda la interacción con la API de ChatGPT Vision. Formatea los prompts y los resultados en JSON rígido.
- `/services/scrapingService.js`: Motor de extracción de precios paralelos para Mercado Libre.
- `/services/mockOpenaiService.js`: Interfaz de simulación para desarrollo local o demos sin consumo de cuota de OpenAI.

### Endpoints Principales
* `GET /api/objetos`: Obtiene todo el listado de análisis guardado en PostgreSQL.
* `POST /api/upload-producto`: Recibe las fotos (multipart/form-data) mediante Multer para almacenamiento temporal continuo antes del análisis final.
* `POST /api/analyze-all`: Es el flujo principal (pipeline) de la aplicación de principio a fin:
  1. Lee las fotos guardadas temporalmente en el disco local `/uploads`.
  2. Las convierte a texto (codificación Base64) para poder enviarlas a la API de OpenAI por internet y realizar la tasación.
  3. Toma el tipo de objeto detectado por la IA y hace una búsqueda con Web Scraping (un robot automático) dentro de la página Mercado Libre.
  4. Combina el precio estimado dado por la IA con los precios reales extraídos de Mercado Libre.
  5. Guarda toda la información combinada y unificada en la base de datos PostgreSQL.
 
## Estructura de la base de datos (Neon)
<img width="1283" height="435" alt="image" src="https://github.com/user-attachments/assets/efb03074-a69e-403d-a622-9ef32e716439" />
<img width="1363" height="515" alt="image" src="https://github.com/user-attachments/assets/a417760c-5ebb-4fca-801a-13214166bb0c" />
<img width="1350" height="439" alt="image" src="https://github.com/user-attachments/assets/b960a162-b67a-4d41-bda3-0f50b02c0412" />
<img width="1325" height="546" alt="image" src="https://github.com/user-attachments/assets/f34afe85-358f-4873-8cab-3584a05ec43a" />

## Configuración para ejecutarlo en la compu del colegio
**Variables de entorno requeridas:**
Crear un archivo `.env` en la raíz copiando la estructura de `.env.example`:

```env
PORT=3000
DATABASE_URL=postgresql://user:pass@host/nombre_db
OPENAI_API_KEY=sk-contraseña-
```

Luego ejecutar:
```bash
npm install
npm start
```
