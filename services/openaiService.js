const OpenAI = require('openai');
const fs = require('fs');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function analyzeImage(imagePath) {
  try {
    // Leer la imagen y convertirla a base64
    const imageBuffer = fs.readFileSync(imagePath);
    const base64Image = imageBuffer.toString('base64');
    const imageDataUrl = `data:image/jpeg;base64,${base64Image}`;

    const prompt = `Analiza esta imagen de un objeto que se quiere vender. Devuelve ÚNICAMENTE un objeto JSON con la siguiente estructura (sin texto adicional):

{
  "categoria": "Muebles | Muñecos | Electrodomésticos",
  "tipo": "nombre específico del objeto (ej: silla, mesa, peluche, etc.)",
  "estado": "nuevo | usado | deteriorado",
  "material": "material principal del objeto",
  "color_principal": "color predominante",
  "vendible": "bajo | medio | alto",
  "justificacion_vendible": "explicación del nivel de vendibilidad (demanda, estado, facilidad de venta)",
  "precio_estimado_min": número (precio mínimo estimado en dólares),
  "precio_estimado_max": número (precio máximo estimado en dólares),
  "acciones_recomendadas": "consejos para verificar autenticidad, aumentar valor o aspectos importantes a revisar antes de vender",
  "caracteristicas": {
    "descripcion": "descripción detallada del objeto",
    "otros_detalles": "cualquier detalle adicional relevante"
  }
}

Importante:
- Sé preciso con la categoría (solo usa: Muebles, Muñecos o Electrodomésticos)
- Nivel vendible:
  * "alto": Objeto en buen estado, muy demandado, fácil de vender
  * "medio": Objeto vendible pero con menor demanda o requiere ajustes
  * "bajo": Difícil de vender, poco demandado o mal estado
- El precio estimado debe ser realista basado en el estado del objeto
- Las acciones recomendadas deben ser específicas y útiles para el vendedor`;

    const response = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageDataUrl } }
          ]
        }
      ],
      max_tokens: 1000,
      response_format: { type: "json_object" }
    });

    const analysis = JSON.parse(response.choices[0].message.content);
    return analysis;

  } catch (error) {
    console.error('Error en análisis de OpenAI:', error);
    throw new Error('Error al analizar la imagen con OpenAI');
  }
}

module.exports = { analyzeImage };