require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pool = require('./dbconfig');

// CAMBIAR ESTA LÍNEA PARA USAR MOCK O REAL
const USE_MOCK = true; // Cambia a false cuando tengas créditos de OpenAI

const { analyzeImage } = USE_MOCK 
  ? require('./services/mockOpenaiService')
  : require('./services/openaiService');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

// Crear carpeta uploads si no existe
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Configurar multer para subir imágenes
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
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
    console.log(`Modo: ${USE_MOCK ? '⚠️ PRUEBA (Mock)' : '✅ REAL (OpenAI)'}`);
    console.log('='.repeat(50));

    const results = [];

    for (const file of req.files) {
      try {
        console.log(`\n📸 Analizando: ${file.filename}`);
        
        // Analizar imagen con OpenAI (o Mock)
        const analysis = await analyzeImage(file.path);
        console.log('✅ Análisis completado:', analysis);

        // Obtener categoria_id
        const categoriaId = await getCategoriaId(analysis.categoria);
        
        if (!categoriaId) {
          throw new Error(`Categoría no encontrada: ${analysis.categoria}`);
        }

        // Guardar en la base de datos
        const insertQuery = `
          INSERT INTO objetos (
            categoria_id, tipo, imagen_url, estado, material, color_principal,
            vendible, justificacion_vendible, precio_estimado, precio_referencia_mercado,
            acciones_recomendadas, caracteristicas
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
          RETURNING id
        `;

        const precioReferencia = `$${analysis.precio_estimado_min} - $${analysis.precio_estimado_max}`;
        const precioPromedio = (analysis.precio_estimado_min + analysis.precio_estimado_max) / 2;

        const dbResult = await pool.query(insertQuery, [
          categoriaId,
          analysis.tipo,
          file.filename,
          analysis.estado,
          analysis.material,
          analysis.color_principal,
          analysis.vendible,
          analysis.justificacion_vendible,
          precioPromedio,
          precioReferencia,
          analysis.acciones_recomendadas,
          JSON.stringify(analysis.caracteristicas)
        ]);

        console.log(`💾 Guardado en BD con ID: ${dbResult.rows[0].id}`);

        results.push({
          success: true,
          filename: file.filename,
          data: analysis
        });

      } catch (error) {
        console.error(`❌ Error procesando ${file.filename}:`, error);
        results.push({
          success: false,
          filename: file.filename,
          error: error.message
        });
      }
    }

    console.log(`\n${'='.repeat(50)}`);
    console.log(`✅ Exitosos: ${results.filter(r => r.success).length}`);
    console.log(`❌ Fallidos: ${results.filter(r => !r.success).length}`);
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

app.listen(PORT, () => {
  console.log(`\n${'='.repeat(50)}`);
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`);
  console.log(`Modo: ${USE_MOCK ? '⚠️ PRUEBA (Mock Data)' : '✅ PRODUCCIÓN (OpenAI Real)'}`);
  console.log('='.repeat(50) + '\n');
});