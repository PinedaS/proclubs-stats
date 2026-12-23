import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const pairs = ['README', 'CONTRIBUTING', 'docs/architecture'].map((name) => [`${name}.md`, `${name}.es.md`]);

const otherDocs = [
  'AGENTS.md',
  'CLAUDE.md',
  '.github/PULL_REQUEST_TEMPLATE.md',
  ...['collector', 'supabase', 'tools/evaluate-formula'].map((dir) => `${dir}/README.md`),
  ...['auditoria', 'data-audit', 'decision-log', 'decision-log-archive', 'ea-data', 'fingerprints', 'huellas', 'metrics', 'season-3-correction', 'season-change', 'user-guide'].map(
    (name) => `docs/${name}.md`,
  ),
];
const tableDivider = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?\s*$/;
const inlineCode = /(`+)(.+?)\1(?!`)/g;
const link = /\]\(<?([^\s()<>]+)/g;
const reference = /^ {0,3}\[([^\]]+)\]:\s*(?:<([^>]+)>|(\S+))/;
const slug = (title) =>
  title
    .replace(/\[([^[\]]*)\]\([^()]*\)/g, '$1')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}_\- ]/gu, '')
    .replaceAll(' ', '-');

/** Destinos de un documento sin el idioma ni el ancla, que cambian con la traducción. */
const targets = (doc) =>
  doc.links
    .map(({ target }) => (target.startsWith('#') ? '#' : target.split('#')[0].replace('.es.md', '.md')))
    .slice(1)
    .sort();

export function inspect(markdown) {
  const headings = [];
  const anchors = new Set();
  const tables = [];
  const blocks = [];
  const links = [];
  const lines = markdown.replaceAll('\r\n', '\n').split('\n');
  let fence;
  let previous = '';
  let tableRows = 0;

  function addHeading(level, title) {
    headings.push(level);
    const base = slug(title);
    let anchor = base;
    for (let suffix = 1; anchors.has(anchor); suffix++) anchor = `${base}-${suffix}`;
    anchors.add(anchor);
  }

  for (const [index, line] of lines.entries()) {
    if (fence) {
      fence.lines.push(line);
      if (new RegExp(`^ *${fence.marker}{${fence.length},}\\s*$`).test(line)) {
        // Los diagramas y esquemas se traducen: solo se compara su tamaño. El resto del código debe ser igual.
        const translatable = /^\s*(?:`{3,}|~{3,})\s*(?:mermaid)?\s*$/.test(fence.lines[0]);
        blocks.push(translatable ? `${fence.lines[0].trim()} ${fence.lines.length}` : fence.lines.join('\n'));
        fence = undefined;
      }
      continue;
    }

    if (tableRows && (!line.includes('|') || !line.trim())) {
      tables.push(tableRows);
      tableRows = 0;
    }
    if (tableRows) tableRows++;
    else if (previous.includes('|') && tableDivider.test(line)) tableRows = 1; // La cabecera cuenta, el separador no.

    const opening = line.match(/^ *(?:(?:[-+*]|\d+\.) +)?(`{3,}|~{3,})(.*)$/);
    if (opening) {
      fence = { marker: opening[1][0], length: opening[1].length, lines: [line] };
      previous = '';
      continue;
    }

    const heading = line.match(/^ {0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) addHeading(heading[1].length, heading[2]);
    else if (previous.trim() && /^ {0,3}(=+|-+)\s*$/.test(line) && !/^\s*[-*#]/.test(previous)) {
      addHeading(line.trim()[0] === '=' ? 1 : 2, previous.trim());
    }

    const prose = line.replace(inlineCode, '$2');
    const addLink = (target) => links.push({ target, line: index + 1 });
    // Se conservan los rótulos de código dentro de enlaces, pero se ignoran los ejemplos de Markdown.
    const linkText = line.replace(inlineCode, (match, _ticks, label, offset) => (line[offset - 1] === '[' && line[offset + match.length] === ']' ? label : ''));
    for (const match of linkText.matchAll(link)) addLink(match[1]);
    const definition = linkText.match(reference);
    if (definition) addLink(definition[2] ?? definition[3]);
    for (const match of linkText.matchAll(/<(?:a|img)\b[^>]*?\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) addLink(match[1]);
    for (const match of linkText.matchAll(/<a\b[^>]*?\b(?:id|name)\s*=\s*["']([^"']+)["']/gi)) anchors.add(match[1]);
    previous = prose;
  }
  if (tableRows) tables.push(tableRows);
  return { firstLine: lines[0], headings, anchors, tables, blocks, links, unclosedFence: Boolean(fence) };
}

export function checkDocs(root, documentPairs = pairs, additionalDocs = otherDocs) {
  const issues = [];
  const inspected = new Map();
  const get = (file) => {
    if (!inspected.has(file)) inspected.set(file, inspect(readFileSync(path.join(root, file), 'utf8')));
    return inspected.get(file);
  };
  const exists = (file) => existsSync(path.join(root, file));

  for (const [en, es] of documentPairs) {
    if (!exists(en) || !exists(es)) continue;
    const english = get(en);
    const spanish = get(es);
    if (english.firstLine !== `**English** | [Español](${path.posix.relative(path.posix.dirname(en), es)})`) issues.push(`${en}: selector incorrecto`);
    if (spanish.firstLine !== `[English](${path.posix.relative(path.posix.dirname(es), en)}) | **Español**`) issues.push(`${es}: selector incorrecto`);
    if (JSON.stringify(targets(english)) !== JSON.stringify(targets(spanish))) issues.push(`${en} / ${es}: difieren los enlaces`);
    for (const [field, description] of [
      ['headings', 'niveles de títulos'],
      ['tables', 'filas de las tablas'],
      ['blocks', 'bloques de código'],
    ]) {
      if (JSON.stringify(english[field]) !== JSON.stringify(spanish[field])) issues.push(`${en} / ${es}: difieren los ${description}`);
    }
  }

  for (const file of new Set([...documentPairs.flat(), ...additionalDocs])) {
    if (!exists(file)) {
      issues.push(`${file}: archivo ausente`);
      continue;
    }
    const doc = get(file);
    if (doc.unclosedFence) issues.push(`${file}: bloque de código sin cerrar`);
    for (const { target, line } of doc.links) {
      if (/^(?:[a-z][\w+.-]*:|\/\/)/i.test(target)) continue;
      const [pathname, fragment] = target.split('#', 2);
      const location = `${file}:${line}: ${target}`;
      try {
        const name = decodeURIComponent(pathname.split('?')[0]);
        const destination = name ? path.posix.normalize(name.startsWith('/') ? name.slice(1) : path.posix.join(path.posix.dirname(file), name)) : file;
        if (destination === '..' || destination.startsWith('../') || !exists(destination)) {
          issues.push(`${location}: destino inexistente`);
        } else if (fragment) {
          const id = decodeURIComponent(fragment);
          const extension = path.extname(destination);
          const isLine = /^L[1-9]\d*(?:-L[1-9]\d*)?$/.test(id);
          const isFile = statSync(path.join(root, destination)).isFile();
          if (extension === '.md' && isFile && get(destination).anchors.has(id)) continue;
          if (isLine && isFile) {
            const count = readFileSync(path.join(root, destination), 'utf8').trimEnd().split('\n').length;
            const [start, end = start] = id.match(/\d+/g).map(Number);
            if (start <= end && end <= count) continue;
          }
          issues.push(`${location}: ancla inexistente`);
        }
      } catch (error) {
        if (!(error instanceof URIError)) throw error;
        issues.push(`${location}: codificación inválida`);
      }
    }
  }
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const issues = checkDocs(fileURLToPath(new URL('../..', import.meta.url)));
  if (issues.length) {
    console.error(issues.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('Documentación: estructura y enlaces correctos.');
  }
}
