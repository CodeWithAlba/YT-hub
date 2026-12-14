import type { Flow, Size } from './types'

// Las checklists de cada tipo de vídeo (acordadas en la fase 0)
export const FLOWS: Record<Flow, { name: string; size: Size }[]> = {
  grabado: [
    { name: 'Revisar y marcar clips', size: 'tarde' },
    { name: 'Plan del vídeo', size: 'ratito' },
    { name: 'Rough cut', size: 'tarde' },
    { name: 'Voz en off', size: 'ratito' },
    { name: 'Música y texto', size: 'tarde' },
    { name: 'Pasada final', size: 'ratito' },
    { name: 'Miniatura, título y descripción', size: 'ratito' },
    { name: 'Programar', size: 'ratito' },
  ],
  nuevo: [
    { name: 'Plan y lista de planos', size: 'ratito' },
    { name: 'Grabar', size: 'tarde' },
    { name: 'Revisar y marcar clips', size: 'tarde' },
    { name: 'Rough cut', size: 'tarde' },
    { name: 'Voz en off', size: 'ratito' },
    { name: 'Música y texto', size: 'tarde' },
    { name: 'Pasada final', size: 'ratito' },
    { name: 'Miniatura, título y descripción', size: 'ratito' },
    { name: 'Programar', size: 'ratito' },
  ],
  short: [
    { name: 'Elegir o grabar el clip', size: 'ratito' },
    { name: 'Montar en vertical con texto', size: 'ratito' },
    { name: 'Título y programar', size: 'ratito' },
  ],
}

// Criterio de "suficiente" de cada paso: modo inicios, hecho > perfecto
export const ENOUGH: Record<string, string> = {
  'Revisar y marcar clips': 'Sabes qué clips valen. No hace falta verlo todo dos veces.',
  'Plan del vídeo': 'Gancho, 3 bloques y cierre en cuatro líneas.',
  'Plan y lista de planos': 'Qué cuentas y una lista corta de planos por bloque.',
  'Grabar': 'Tienes material para los 3 bloques. Lo bonito es extra.',
  'Rough cut': 'La historia se entiende de principio a fin. Feo vale.',
  'Voz en off': 'Se entiende y suena a ti. Una toma buena basta.',
  'Música y texto': 'Música en las transiciones y los textos que hacen falta.',
  'Pasada final': 'Audio que se oye bien y nada roto. No es perfeccionar.',
  'Miniatura, título y descripción': 'Imagen bonita + 2-3 palabras, título que alguien buscaría.',
  'Programar': 'Subido y programado para el domingo. ¡Hecho!',
  'Elegir o grabar el clip': 'Un momento que se entiende solo en pocos segundos.',
  'Montar en vertical con texto': 'Vertical, un texto que enganche y sin marca de agua.',
  'Título y programar': 'Título corto y programado.',
}
