// Servicio mock (simulado) para pruebas sin gastar créditos de OpenAI

async function analyzeImage(imagePaths) {
  console.log('MODO PRUEBA: Usando datos simulados');
  
  // Convertir a array si no lo es (mantener compatibilidad)
  const paths = Array.isArray(imagePaths) ? imagePaths : [imagePaths];
  console.log(`Simulando análisis de ${paths.length} imagen(es)`);
  
  // Simular delay de OpenAI
  await new Promise(resolve => setTimeout(resolve, 2000));
  
  // Generar datos aleatorios para prueba
  const categorias = ['Muebles', 'Muñecos', 'Electrodomésticos'];
  const tipos = {
    'Muebles': ['silla', 'mesa', 'escritorio', 'estante', 'sofá'],
    'Muñecos': ['peluche', 'figura de acción', 'muñeca', 'juguete'],
    'Electrodomésticos': ['licuadora', 'tostadora', 'cafetera', 'ventilador']
  };
  const estados = ['excelente', 'normal', 'deteriorado'];
  const valores = ['común', 'intermedio', 'valioso'];
  const usos = ['sin uso', 'con uso', 'restaurado'];
  const materiales = ['madera', 'plástico', 'metal', 'tela', 'vidrio'];
  const colores = ['negro', 'blanco', 'marrón', 'gris', 'azul', 'rojo'];
  const vendibles = ['bajo', 'medio', 'alto'];
  
  const categoria = categorias[Math.floor(Math.random() * categorias.length)];
  const tipo = tipos[categoria][Math.floor(Math.random() * tipos[categoria].length)];
  const estado = estados[Math.floor(Math.random() * estados.length)];
  const valor_objeto = valores[Math.floor(Math.random() * valores.length)];
  const uso_previo = usos[Math.floor(Math.random() * usos.length)];
  const material = materiales[Math.floor(Math.random() * materiales.length)];
  const color = colores[Math.floor(Math.random() * colores.length)];
  const vendible = vendibles[Math.floor(Math.random() * vendibles.length)];
  
  const precio = Math.floor(Math.random() * 100) + 20;

  return {
    categoria: categoria,
    tipo: tipo,
    estado: estado,
    valor_objeto: valor_objeto,
    material: material,
    color_principal: color,
    vendible: vendible,
    justificacion_vendible: `Este ${tipo} tiene un nivel de vendibilidad ${vendible} basado en la demanda del mercado y material ${material}.`,
    precio_estimado: precio,
    acciones_recomendadas: `Verificar el estado del ${material}, limpiar bien el objeto y tomar fotos desde varios ángulos para la venta.`,
    caracteristicas: {
      descripcion: `${tipo.charAt(0).toUpperCase() + tipo.slice(1)} de ${material} en color ${color}`,
      uso_previo: uso_previo,
      otros_detalles: `Estado general: ${estado}. Producto de prueba simulado.`
    }
  };
}

export { analyzeImage };