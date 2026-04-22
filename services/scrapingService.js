import axios from 'axios';

async function buscarPrecioMP(producto) {
  try {
    // 1. Construir URL usando la API oficial pública de Mercado Libre (Sitio: MLA Argentina)
    const query = encodeURIComponent(producto);
    const url = `https://api.mercadolibre.com/sites/MLA/search?q=${query}&limit=10`;
    
    console.log(`Buscando en API Mercado Libre: ${url}`);

    // 2. Hacer request (Mucho más limpio, no requiere Fingir headers ni User-Agents)
    const response = await axios.get(url, { timeout: 10000 });
    
    // 3. Extraer precios del JSON de respuesta
    const resultados = response.data.results;
    
    if (!resultados || resultados.length === 0) {
      return 'No se encontraron precios';
    }
    
    const precios = resultados.map(item => item.price).filter(p => !isNaN(p) && p > 0);
    console.log(`Precios encontrados vía API: ${precios.length}`);
    
    if (precios.length === 0) {
      return 'No se encontraron precios';
    }
    
    // 4. Calcular rango
    const precioMin = Math.min(...precios);
    const precioMax = Math.max(...precios);
    
    // 5. Devolver resultado formateado
    const precioMinFormateado = precioMin.toLocaleString('es-AR');
    const precioMaxFormateado = precioMax.toLocaleString('es-AR');
    
    const resultado = `$${precioMinFormateado} - $${precioMaxFormateado}`;
    console.log(`Rango de precios: ${resultado}`);
    
    return resultado;
    
  } catch (error) {
    console.error('Error usando API de Mercado Libre:', error.message);
    return 'No disponible';
  }
}

export { buscarPrecioMP as buscarPreciosMercadoLibre };