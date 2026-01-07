import axios from 'axios';
import * as cheerio from 'cheerio';
import slugify from 'slugify';

async function buscarPrecioMP(producto) {
  try {
    // 1. Construir URL
    // Convertir "silla madera" → "silla-madera" (formato URL)
    //const productoFormateado = producto.toLowerCase().replace(/\s+/g, '-');
    const productoFormateado = slugify(producto, { lower: true, strict: true, trim: true, replacement: '+' });
    const url = `https://listado.mercadolibre.com.ar/${productoFormateado}`;
    
    console.log(`Buscando en Mercado Libre: ${url}`);

    // 2. Hacer request
    // Hacemos una petición HTTP GET a Mercado Libre
    // El User-Agent es importante para que no nos bloqueen
    const response = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/144.0.7559.31 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'es-ES,es;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Ch-Ua': '"Not(A:Brand";v="99", "Google Chrome";v="144", "Chromium";v="144"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"Windows"'
        },
      timeout: 10000 // 10 segundos máximo
    });
    
    // 3. Parsear HTML
    // Cheerio nos permite buscar elementos HTML como con jQuery
    const $ = cheerio.load(response.data);
    
    // 4. Extraer precios
    // Probamos múltiples selectores (ML cambia frecuentemente)
    const precios = [];
    
    // Selector 1: Específico (el más preciso)
    $('.ui-search-item__group--price .andes-money-amount__fraction').each((index, element) => {
      const precioTexto = $(element).text().trim();
      const precioNumero = parseFloat(precioTexto.replace(/\./g, '').replace(',', '.'));
      if (!isNaN(precioNumero) && precioNumero > 0) {
        precios.push(precioNumero);
      }
    });
    
    // Selector 2: Más genérico (fallback)
    if (precios.length === 0) {
      $('.andes-money-amount__fraction').each((index, element) => {
        const precioTexto = $(element).text().trim();
        const precioNumero = parseFloat(precioTexto.replace(/\./g, '').replace(',', '.'));
        if (!isNaN(precioNumero) && precioNumero > 0) {
          precios.push(precioNumero);
        }
      });
    }
    
    // Selector 3: Súper genérico (último recurso)
    if (precios.length === 0) {
      $('.price-tag-fraction').each((index, element) => {
        const precioTexto = $(element).text().trim();
        const precioNumero = parseFloat(precioTexto.replace(/\./g, '').replace(',', '.'));
        if (!isNaN(precioNumero) && precioNumero > 0) {
          precios.push(precioNumero);
        }
      });
    }
    
    console.log(`Precios encontrados: ${precios.length}`);
    
    // 5. Calcular rango
    // Si no encontramos precios, devolver mensaje
    if (precios.length === 0) {
      return 'No se encontraron precios';
    }
    
    // Tomamos los primeros 10 precios (los más relevantes)
    const preciosRelevantes = precios.slice(0, 10);
    
    // Calculamos mínimo y máximo
    const precioMin = Math.min(...preciosRelevantes);
    const precioMax = Math.max(...preciosRelevantes);
    
    // 6. Devolver resultado
    // Formateamos con puntos de miles para pesos argentinos
    const precioMinFormateado = precioMin.toLocaleString('es-AR');
    const precioMaxFormateado = precioMax.toLocaleString('es-AR');
    
    const resultado = `$${precioMinFormateado} - $${precioMaxFormateado}`;
    console.log(`Rango de precios: ${resultado}`);
    
    return resultado;
    
  } catch (error) {
    console.error('Error en scraping:', error.message);
    return 'No disponible';
  }
}

export { buscarPrecioMP as buscarPreciosMercadoLibre };