// Genera un proyecto .guion sintético para probar guiones largos.
// Uso: node scripts/generate-long-script.js [paginas] [archivo.guion]
const fs = require('fs');
const path = require('path');

const pages = Math.max(1, parseInt(process.argv[2], 10) || 300);
const out = path.resolve(process.argv[3] || `GuionLargo-${pages}.guion`);

// Espejo de estimateBlockLines() de src/app.js para acertar el número de páginas.
function estimate(b) {
  const t = b.text || '';
  const perLine = b.type === 'dialogue' ? 35 : (b.type === 'character' || b.type === 'parenthetical' ? 25 : 60);
  const lines = t.includes('\n') ? t.split('\n').length : Math.max(1, Math.ceil(t.length / perLine));
  const spacing = b.type === 'scene' ? 2 : b.type === 'character' ? 1 : b.type === 'parenthetical' ? 0 : b.type === 'dialogue' ? 1 : 2;
  return lines + spacing;
}

const script = [];
let lines = 0;
const target = pages * 48;
let i = 0;
while (lines < target) {
  const patterns = [
    { type: 'scene', text: `INT. ${['CAFÉ', 'OFICINA', 'CALLE', 'ESTACIÓN', 'CASA'][i % 5]} - ${i % 2 ? 'DÍA' : 'NOCHE'}` },
    { type: 'action', text: 'La cámara recorre el lugar mientras los personajes se preparan para lo que viene. Todo está en silencio y la luz cambia de golpe.' },
    { type: 'character', text: ['ANA', 'LUIS', 'MARTA', 'VICENTE'][i % 4] },
    { type: 'parenthetical', text: 'con cautela' },
    { type: 'dialogue', text: 'Creía que esto no iba a pasar nunca, pero llevo tiempo pensando que teníamos que hablar antes de que fuera demasiado tarde.' },
    { type: 'action', text: 'Se aparta un paso. El ruido de fondo crece y obliga a repetir la pregunta.' },
    { type: 'dialogue', text: 'No es lo mismo saberlo que decirlo en voz alta. Aun así, creo que es hora de que lo hablemos con calma.' },
    { type: 'transition', text: 'CORTE A:' }
  ];
  const p = patterns[i % patterns.length];
  const block = { id: 'b' + (100000 + i), type: p.type, text: p.text };
  script.push(block);
  lines += estimate(block);
  i++;
}

const project = {
  cover: { title: `Guion de prueba (${pages} páginas)`, author: 'Generado automáticamente', genre: 'Prueba de rendimiento', contact: '', date: '' },
  tag: 'Prueba de carga para GuionLab',
  syn: 'Proyecto sintético para medir el comportamiento de la aplicación con guiones extensos.',
  tpl: '3', beats: {}, world: {}, worldMode: 'fantasy',
  chars: [], locs: [], scenes: [], treat: '',
  script, notes: [], vers: [], collab: false, writers: []
};

fs.writeFileSync(out, JSON.stringify(project), 'utf8');
console.log(`Creado ${out}`);
console.log(`Bloques: ${script.length}`);
console.log(`Líneas estimadas: ${lines} (~${pages} páginas)`);
console.log(`Tamaño: ${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
