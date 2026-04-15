import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
import pool from './dbconfig.js';

// Para usar __dirname en ES6 modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// CAMBIAR ESTA LÍNEA PARA USAR MOCK O REAL
const USE_MOCK = false; // Cambiar a false para usar créditos de OpenAI

// Dynamic import para servicios
const { analyzeImage } = USE_MOCK 
  ? await import('./services/mockOpenaiService.js')
  : await import('./services/openaiService.js');

// Importar servicio de scraping
import { buscarPreciosMercadoLibre } from './services/scrapingService.js';

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Ruta explícita para la página principal
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Crear carpeta uploads si no existe
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Configurar multer para subir imágenes
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const folder = `uploads/producto_${req.body.productoIndex}`;
    
    if (!fs.existsSync(folder)) {
      fs.mkdirSync(folder, { recursive: true });
    }

    cb(null, folder);
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + '-' + Math.random().toString(36).substr(2, 9) + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png|webp/;
    const mimetype = filetypes.test(file.mimetype);
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Solo se permiten imágenes (jpeg, jpg, png, webp)'));
  }
});

// Ruta para probar la conexión a la DB
app.get('/api/test-db', async (req, res) => {
  try {
    const result = await pool.query('SELECT NOW()');
    res.json({ success: true, time: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/objetos', async (req, res) => {
  try {
    const query = `SELECT o.id,
        o.imagen_url,
        c.nombre as categoria,
        o.tipo,
        o.estado,
        o.valor_objeto,
        o.material,
        o.color_principal,
        o.vendible,
        o.justificacion_vendible,
        o.precio_estimado,
        o.precio_referencia_mercado,
        o.acciones_recomendadas,
        o.fecha_analisis
      FROM objetos o
      JOIN categorias c ON o.categoria_id = c.id
      ORDER BY o.fecha_analisis DESC
    `;
    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});  

// Función para obtener categoria_id
async function getCategoriaId(categoriaNombre) {
  const result = await pool.query(
    'SELECT id FROM categorias WHERE nombre = $1',
    [categoriaNombre]
  );
  return result.rows[0]?.id || null;
}

// Ruta para analizar múltiples imágenes
app.post('/api/analyze-images', upload.array('images', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No se recibieron imágenes' });
    }

    console.log(`\n${'='.repeat(50)}`);
    console.log(`Procesando ${req.files.length} imagen(es)...`);
    console.log(`Modo: ${USE_MOCK ? 'PRUEBA (Mock)' : 'REAL (OpenAI)'}`);
    console.log('='.repeat(50));

    const results = [];

    for (const file of req.files) {
      try {
        console.log(`\nAnalizando: ${file.filename}`);
        
        // 1. Analizar imagen con OpenAI (o Mock)
        const analysis = await analyzeImage(file.path);
        console.log('Análisis de IA completado:', analysis);

        // 2. Buscar precios en Mercado Libre con scraping
        console.log('Buscando precios en Mercado Libre...');
        const precioReferencia = await buscarPreciosMercadoLibre(analysis.tipo);
        console.log('Scraping completado:', precioReferencia);

        // 3. Obtener categoria_id
        const categoriaId = await getCategoriaId(analysis.categoria);
        
        if (!categoriaId) {
          throw new Error(`Categoría no encontrada: ${analysis.categoria}`);
        }

        // Guardar en la base de datos
        const insertQuery = `
          INSERT INTO objetos (
            categoria_id, tipo, imagen_url, estado, valor_objeto, material, color_principal,
            vendible, justificacion_vendible, precio_estimado, precio_referencia_mercado,
            acciones_recomendadas, caracteristicas
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          RETURNING id
        `;

        // Combinar resultados: precio estimado (IA) + precio referencia (scraping)
        const precioEstimado = analysis.precio_estimado;

        const dbResult = await pool.query(insertQuery, [
          categoriaId,
          analysis.tipo,
          JSON.stringify([file.filename]), // JSONB array (aunque sea una sola imagen)
          analysis.estado,
          analysis.valor_objeto,
          analysis.material,
          analysis.color_principal,
          analysis.vendible,
          analysis.justificacion_vendible,
          precioEstimado,
          precioReferencia,
          analysis.acciones_recomendadas,
          JSON.stringify(analysis.caracteristicas)
        ]);

        console.log(`Guardado en BD con ID: ${dbResult.rows[0].id}`);

        results.push({
          success: true,
          filename: file.filename,
          data: analysis
        });

      } catch (error) {
        console.error(`Error procesando ${file.filename}:`, error);
        results.push({
          success: false,
          filename: file.filename,
          error: error.message
        });
      }
    }

    console.log(`\n${'='.repeat(50)}`);
    console.log(`Exitosos: ${results.filter(r => r.success).length}`);
    console.log(`Fallidos: ${results.filter(r => !r.success).length}`);
    console.log('='.repeat(50) + '\n' );

    res.json({
      message: 'Procesamiento completado',
      mode: USE_MOCK ? 'mock' : 'real',
      total: req.files.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      results
    });

  } catch (error) {
    console.error('Error general:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/upload-producto', upload.array('images'), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No se recibieron imágenes' });
    }
    
    const productoIndex = req.body.productoIndex;
    const paths = req.files.map(file => file.path);
    
    console.log(`✅ Producto ${productoIndex}: ${paths.length} imagen(es) subida(s)`);
    
    res.json({ productoIndex, paths });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/analyze-all', async (req, res) => {
  try {
    const { productos } = req.body;
    
    if (!productos || productos.length === 0) {
      return res.status(400).json({ error: 'No se recibieron productos para analizar' });
    }

    console.log(`\n${'='.repeat(50)}`);
    console.log(`Analizando ${productos.length} producto(s)...`);
    console.log(`Modo: ${USE_MOCK ? 'PRUEBA (Mock)' : 'REAL (OpenAI)'}`);
    console.log('='.repeat(50));

    const results = [];

    for (const producto of productos) {
      try {
        const { index: productoIndex, paths } = producto;
        
        console.log(`\nProducto ${productoIndex}: ${paths.length} imagen(es)`);
        
        // 1. Analizar TODAS las imágenes del producto juntas
        const analysis = await analyzeImage(paths);
        console.log('Análisis de IA completado:', analysis);

        // 2. Buscar precios en Mercado Libre
        console.log('Buscando precios en Mercado Libre...');
        const precioReferencia = await buscarPreciosMercadoLibre(analysis.tipo);
        console.log('Scraping completado:', precioReferencia);

        // 3. Obtener categoria_id
        const categoriaId = await getCategoriaId(analysis.categoria);
        
        if (!categoriaId) {
          throw new Error(`Categoría no encontrada: ${analysis.categoria}`);
        }

        // 4. Guardar en la base de datos con JSONB array de imágenes
        const insertQuery = `
          INSERT INTO objetos (
            categoria_id, tipo, imagen_url, estado, valor_objeto, material, color_principal,
            vendible, justificacion_vendible, precio_estimado, precio_referencia_mercado,
            acciones_recomendadas, caracteristicas
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
          RETURNING id
        `;

        const dbResult = await pool.query(insertQuery, [
          categoriaId,
          analysis.tipo,
          JSON.stringify(paths), // JSONB array de todas las imágenes
          analysis.estado,
          analysis.valor_objeto,
          analysis.material,
          analysis.color_principal,
          analysis.vendible,
          analysis.justificacion_vendible,
          analysis.precio_estimado,
          precioReferencia,
          analysis.acciones_recomendadas,
          JSON.stringify(analysis.caracteristicas)
        ]);

        console.log(`✅ Producto ${productoIndex} guardado en BD con ID: ${dbResult.rows[0].id}`);

        results.push({
          success: true,
          productoIndex: productoIndex,
          numImagenes: paths.length,
          data: {
            ...analysis,
            precio_referencia_mercado: precioReferencia
          }
        });

      } catch (error) {
        console.error(`❌ Error procesando producto ${producto.index}:`, error);
        results.push({
          success: false,
          productoIndex: producto.index,
          error: error.message
        });
      }
    }

    console.log(`\n${'='.repeat(50)}`);
    console.log(`Exitosos: ${results.filter(r => r.success).length}`);
    console.log(`Fallidos: ${results.filter(r => !r.success).length}`);
    console.log('='.repeat(50) + '\n');

    res.json({
      message: 'Análisis completado',
      mode: USE_MOCK ? 'mock' : 'real',
      total: productos.length,
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length,
      results
    });

  } catch (error) {
    console.error('Error general:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`\n${'='.repeat(50)}`);
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
  console.log(`Modo: ${USE_MOCK ? 'PRUEBA (Mock Data)' : 'PRODUCCIÓN (OpenAI Real)'}`);
  console.log('='.repeat(50) + '\n');
});