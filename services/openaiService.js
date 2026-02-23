import OpenAI from 'openai';
import fs from 'fs';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Función auxiliar para esperar
const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function analyzeImage(imagePaths, retries = 3) {
  try {
    // Convertir imagePaths a array si viene una sola ruta
    const paths = Array.isArray(imagePaths) ? imagePaths : [imagePaths];
    
    // Leer todas las imágenes y convertirlas a base64
    const imageDataUrls = paths.map(imagePath => {
      const imageBuffer = fs.readFileSync(imagePath);
      const base64Image = imageBuffer.toString('base64');
      return `data:image/jpeg;base64,${base64Image}`;
    });

    const prompt = `Analiza ${paths.length > 1 ? 'estas ' + paths.length + ' imágenes del mismo objeto' : 'esta imagen del objeto'}. ${paths.length > 1 ? 'Las imágenes muestran diferentes ángulos/vistas del mismo producto.' : ''} Es un objeto de antigüedades que se quiere vender. Devuelve ÚNICAMENTE un objeto JSON con la siguiente estructura (sin texto adicional):

{
  "categoria": "Muebles | Muñecos | Electrodomésticos",
  "tipo": "nombre específico del objeto (ej: silla, mesa, peluche, etc.)",
  "estado": "excelente | normal | deteriorado",
  "valor_objeto": "común | intermedio | valioso",
  "material": "material principal del objeto",
  "color_principal": "color predominante",
  "vendible": "bajo | medio | alto",
  "justificacion_vendible": "explicación del nivel de vendibilidad basada en la demanda del mercado y facilidad de venta",
  "precio_estimado": número (tu estimación como experto en pesos argentinos ARS),
  "acciones_recomendadas": "consejos para verificar autenticidad, aumentar valor o aspectos importantes a revisar antes de vender",
  "caracteristicas": {
    "descripcion": "descripción detallada del objeto",
    "uso_previo": "sin uso | con uso | restaurado",
    "otros_detalles": "cualquier detalle adicional relevante"
  }
}

Importante:
- Sé preciso con la categoría (solo usa: Muebles, Muñecos o Electrodomésticos)
- Estado físico del objeto:
  * "excelente": Sin daños visibles, conservado perfectamente
  * "normal": Uso normal, desgaste leve esperado para su edad
  * "deteriorado": Daños visibles, roturas, manchas importantes o mal estado general
- Valor del objeto (independiente del estado):
  * "valioso": Objeto fino, de colección, antigüedad de valor, marca reconocida o material premium
  * "intermedio": Objeto de calidad media, interesante para cierto público
  * "común": Objeto ordinario, sin características especiales de valor
- Nivel vendible (basado en demanda del mercado):
  * "alto": Muy demandado, fácil de vender
  * "medio": Vendible pero con menor demanda o requiere ajustes
  * "bajo": Difícil de vender, poco demandado
- El precio estimado debe ser realista basado en el estado y valor del objeto
- Las acciones recomendadas deben ser específicas y útiles para el vendedor`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            // Agregar todas las imágenes al contenido
            ...imageDataUrls.map(url => ({
              type: "image_url",
              image_url: { url }
            }))
          ]
        }
      ],
      max_tokens: 1000,
      response_format: { type: "json_object" }
    });

    const analysis = JSON.parse(response.choices[0].message.content);
    return analysis;

  } catch (error) {
    // Si es rate limit (429) y quedan reintentos, esperar y reintentar
    if (error?.status === 429 && retries > 0) {
      const waitMs = error?.headers?.['retry-after-ms'] 
        ? parseInt(error.headers['retry-after-ms']) + 500 
        : 10000; // Esperar lo que dice OpenAI + 500ms extra, o 10 segundos por defecto
      
      console.log(`⚠️ Rate limit alcanzado. Esperando ${waitMs / 1000} segundos antes de reintentar... (intentos restantes: ${retries})`);
      await sleep(waitMs);
      return analyzeImage(imagePaths, retries - 1);
    }

    console.error('Error en análisis de OpenAI:', error);
    throw new Error('Error al analizar la imagen con OpenAI');
  }
}

export { analyzeImage };