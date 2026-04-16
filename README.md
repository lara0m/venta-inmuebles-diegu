# 🏠 Venta de Inmuebles / Análisis de Antigüedades con IA

Este es un prototipo funcional diseñado para analizar objetos, antigüedades e inmuebles usando Inteligencia Artificial, y cruzar los resultados de valuación con precios del mercado en tiempo real. 

## 🏗️ Arquitectura del Proyecto (Backend)

La aplicación está construida sobre **Node.js + Express** en el lado del servidor, con una fuerte separación de responsabilidades a través de servicios para la IA y el Web Scraping.

### 🛠️ Stack Tecnológico
- **Core:** Node.js (ES Modules), Express.
- **Base de Datos:** PostgreSQL (alojada en Neon DB) mediante la librería `pg`.
- **Procesamiento de Imágenes:** Multer (para la subida local/temporal de archivos).
- **Servicios Externos:**
  - **OpenAI (GPT-4o-mini):** Usado con capacidad "Vision" para analizar fotos de productos, identificar estado, categoría y emitir una valuación experta.
  - **Web Scraping:** Mediante `axios` y `cheerio` se realiza una búsqueda en tiempo real dentro del listado de Mercado Libre para extraer referencias de precios de mercado según el nombre normalizado (`slugify`) del producto.
- **Frontend:** Vanilla JS, HTML y CSS (Servido directamente desde el backend a través de la carpeta `/public`).

### 📂 Estructura de Directorios (Backend Focus)
- `/index.js`: Punto de entrada de la API. Orquesta los endpoints, middleware y servidor estático.
- `/dbconfig.js`: Configura el connection pool de PostgreSQL apuntando a Neon.
- `/services/openaiService.js`: Modula y encapsula toda la interacción con la API de ChatGPT Vision. Formatea los prompts y los resultados en JSON rígido.
- `/services/scrapingService.js`: Motor de extracción de precios paralelos para Mercado Libre.
- `/services/mockOpenaiService.js`: Interfaz de simulación para desarrollo local o demos sin consumo de cuota de OpenAI.

### 🔌 Endpoints Principales
* `GET /api/objetos`: Obtiene todo el feed de análisis desde PSQL (cargando joins de categoría, imágenes guardadas como arrays JSONB, valuaciones, etc).
* `POST /api/upload-producto`: Recibe `multipart/form-data` con múltiples fotos de un mismo producto usando Multer para almacenamiento temporal.
* `POST /api/analyze-all`: Triggers del pipeline entero.
  1. Toma la/s foto/s del disco local.
  2. B64 -> Manda a OpenAI para metadata y tasación IA.
  3. Toma la "categoría/tipo" generada por la IA y dispara el motor de Scraping hacia MercadoLibre.
  4. Junta el Pricing de IA + el Pricing de ML.
  5. Inserta y persiste el array completo en PostgreSQL.

## 🔐 Configuración para Desarrollo
**Variables de entorno requeridas:**
Deberás crear un archivo `.env` en la raíz copiando la estructura de `.env.example`:

```env
PORT=3000
DATABASE_URL=postgresql://user:pass@host/nombre_db
OPENAI_API_KEY=sk-tu-clave-aqui
```

Luego ejecutar:
```bash
npm install
npm start
```