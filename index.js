require('dotenv').config();
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pool = require('./dbconfig');
const { analyzeImage } = require('./services/openaiService');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static('public'));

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

    console.log(`Procesando ${req.files.length} imagen(es)...`);

    const results = [];

    for (const file of req.files) {
      try {
        console.log(`\nAnalizando: ${file.filename}`);
        
        // Analizar imagen con OpenAI
        const analysis = await analyzeImage(file.path);
        console.log('Análisis completado:', analysis);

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

        console.log(`✅ Guardado en BD con ID: ${dbResult.rows[0].id}`);

        results.push({
          success: true,
          filename: file.filename,
          data: analysis
        });

        // Opcional: borrar imagen temporal
        // fs.unlinkSync(file.path);

      } catch (error) {
        console.error(`Error procesando ${file.filename}:`, error);
        results.push({
          success: false,
          filename: file.filename,
          error: error.message
        });
      }
    }

    res.json({
      message: 'Procesamiento completado',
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
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});