import fs from 'fs';
import path from 'path';

const ACADEMY_ROOT = path.join(process.cwd(), '../../docs/academy');

export function readAcademyMarkdown(...segments: string[]): string | null {
  const filePath = path.join(ACADEMY_ROOT, ...segments);
  try {
    return fs.readFileSync(filePath, 'utf-8');
  } catch {
    return null;
  }
}

function isTableRow(line: string): boolean {
  const t = line.trim();
  return t.startsWith('|') && t.endsWith('|') && t.includes('|');
}

function isTableSeparator(line: string): boolean {
  return /^\|[\s\-:|]+\|$/.test(line.trim());
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((c) => c.trim());
}

function renderTable(rows: string[][]): string {
  if (rows.length < 2) return '';
  const [header, ...body] = rows;
  const headHtml = header.map((c) => `<th>${inlineFormat(c)}</th>`).join('');
  const bodyHtml = body
    .map(
      (row) =>
        `<tr>${row.map((c) => `<td>${inlineFormat(c)}</td>`).join('')}</tr>`,
    )
    .join('');
  return `<div class="academy-table-wrap"><table class="academy-table"><thead><tr>${headHtml}</tr></thead><tbody>${bodyHtml}</tbody></table></div>`;
}

/** Markdown → HTML for academy docs (headings, lists, tables, code, links). */
export function markdownToHtml(md: string): string {
  const lines = md.split('\n');
  const out: string[] = [];
  let inCode = false;
  let codeLang = '';
  let codeBuf: string[] = [];
  let inUl = false;
  let tableBuf: string[][] = [];

  const flushUl = () => {
    if (inUl) {
      out.push('</ul>');
      inUl = false;
    }
  };

  const flushTable = () => {
    if (tableBuf.length > 0) {
      out.push(renderTable(tableBuf));
      tableBuf = [];
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (inCode) {
      if (line.startsWith('```')) {
        inCode = false;
        out.push(
          `<pre class="academy-code" data-lang="${escapeHtml(codeLang)}"><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`,
        );
        codeBuf = [];
        codeLang = '';
      } else {
        codeBuf.push(line);
      }
      continue;
    }

    if (line.startsWith('```')) {
      flushUl();
      flushTable();
      inCode = true;
      codeLang = line.slice(3).trim();
      codeBuf = [];
      continue;
    }

    if (isTableRow(line)) {
      flushUl();
      if (isTableSeparator(line)) continue;
      tableBuf.push(parseTableRow(line));
      continue;
    } else {
      flushTable();
    }

    if (line.startsWith('### ')) {
      flushUl();
      out.push(`<h3 class="academy-h3">${inlineFormat(line.slice(4))}</h3>`);
      continue;
    }
    if (line.startsWith('## ')) {
      flushUl();
      out.push(`<h2 class="academy-h2">${inlineFormat(line.slice(3))}</h2>`);
      continue;
    }
    if (line.startsWith('# ')) {
      flushUl();
      out.push(`<h1 class="academy-h1">${inlineFormat(line.slice(2))}</h1>`);
      continue;
    }
    if (line.match(/^- \[[ x]\]/)) {
      if (!inUl) {
        out.push('<ul class="academy-checklist">');
        inUl = true;
      }
      const checked = line.includes('[x]');
      const text = line.replace(/^- \[[ x]\] /, '');
      out.push(
        `<li><input type="checkbox" disabled ${checked ? 'checked' : ''} aria-hidden="true" /> <span>${inlineFormat(text)}</span></li>`,
      );
      continue;
    }
    if (line.startsWith('- ')) {
      if (!inUl) {
        out.push('<ul class="academy-list">');
        inUl = true;
      }
      out.push(`<li>${inlineFormat(line.slice(2))}</li>`);
      continue;
    }
    if (line.startsWith('> ')) {
      flushUl();
      out.push(`<blockquote class="academy-quote">${inlineFormat(line.slice(2))}</blockquote>`);
      continue;
    }
    if (line.trim() === '') {
      flushUl();
      continue;
    }
    if (line.startsWith('---')) {
      flushUl();
      out.push('<hr class="academy-hr" />');
      continue;
    }
    flushUl();
    out.push(`<p class="academy-p">${inlineFormat(line)}</p>`);
  }

  flushUl();
  flushTable();
  return out.join('\n');
}

function inlineFormat(text: string): string {
  let s = escapeHtml(text);
  s = s.replace(/`([^`]+)`/g, '<code class="academy-inline-code">$1</code>');
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" class="academy-link">$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  return s;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
