const fs = require('fs');
const path = require('path');

function safeFileName(s) {
  const base = String(s || 'Proyecto').replace(/[\\/:*?"<>|]/g, '').replace(/[. ]+$/g, '').trim();
  // Nombres reservados de Windows (con o sin extensión).
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(base)) return 'Proyecto';
  return base || 'Proyecto';
}

function isValidProjectPath(p) {
  if (typeof p !== 'string' || !p.trim()) return false;
  const ext = path.extname(p).toLowerCase();
  return ext === '.guion' || ext === '.json';
}

function extractProjectArg(argv, existsFn = fs.existsSync) {
  if (!Array.isArray(argv)) return null;
  for (let i = argv.length - 1; i >= 1; i--) {
    const arg = argv[i];
    if (!arg || arg.startsWith('-')) continue;
    if ((arg.toLowerCase().endsWith('.guion') || arg.toLowerCase().endsWith('.json')) && existsFn(arg)) {
      return arg;
    }
  }
  return null;
}

// Escritura atómica: se escribe en un temporal y se renombra, de modo que un
// corte de luz nunca deje un .guion a medias.
function writeProjectFileAtomic(target, data, fsMod = fs) {
  const tmp = target + '.tmp_' + process.pid + '_' + Date.now();
  try {
    fsMod.writeFileSync(tmp, data, 'utf8');
    fsMod.renameSync(tmp, target);
  } catch (err) {
    try {
      if (fsMod.existsSync(tmp)) fsMod.unlinkSync(tmp);
    } catch (e) {}
    throw err;
  }
}

module.exports = {
  safeFileName,
  isValidProjectPath,
  extractProjectArg,
  writeProjectFileAtomic
};
