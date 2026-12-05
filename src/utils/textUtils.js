import crypto from 'node:crypto';

export function extractPlainTextFromAdf(node) {
  if (!node) return '';
  if (typeof node === 'string') return node.trim();
  if (Array.isArray(node)) {
    return node.map(extractPlainTextFromAdf).filter(Boolean).join('\n').trim();
  }
  if (typeof node !== 'object') return String(node);

  if (node.type === 'text') {
    return node.text || '';
  }
  if (node.type === 'hardBreak') {
    return '\n';
  }
  if (node.type === 'mention') {
    return node.attrs?.text || '';
  }
  if (node.type === 'inlineCard') {
    return node.attrs?.url || '';
  }
  if (Array.isArray(node.content)) {
    const isBlock = [
      'doc',
      'paragraph',
      'heading',
      'bulletList',
      'orderedList',
      'listItem',
      'blockquote',
      'codeBlock',
      'table',
      'tableRow',
      'tableCell',
      'tableHeader'
    ].includes(node.type);
    const sep = isBlock ? '\n' : '';
    const joined = node.content.map(extractPlainTextFromAdf).filter((s) => s !== '').join(sep);
    return joined;
  }
  return '';
}

export function normalizePlainText(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function countValidWords(text) {
  const cleaned = String(text || '')
    .replace(/[^a-zA-Z0-9\u4e00-\u9fff]+/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((w) => w.length > 0).length;
}

export function sha256Hex(str) {
  return crypto.createHash('sha256').update(String(str || ''), 'utf8').digest('hex');
}

export function formatUsd(cents) {
  const numeric = Number(cents || 0);
  const dollars = numeric / 100;
  return '$' + dollars.toLocaleString('en-US', {
    minimumFractionDigits: dollars % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  });
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function stripHtml(html) {
  return String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n/g, '\n')
    .trim();
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'our',
  'are', 'was', 'were', 'will', 'shall', 'must', 'can', 'not', 'all', 'any',
  'new', 'add', 'build', 'create', 'update', 'implement', 'feature', 'request',
  'project', 'client', 'team', 'user', 'users', 'system', 'support', 'need',
  'needs', 'should', 'using', 'based', 'across', 'including', 'also', 'more',
  'excluded', 'explicitly', 'included', 'scope', 'phase', 'change', 'order',
  'automated', 'fixed', 'fee', 'additional', 'deliver', 'requires', 'approved',
  'production', 'external', 'custom', 'data', 'management', 'agency', 'contract',
  'work', 'out', 'two', 'three', 'one', 'prior', 'further', 'before', 'after'
]);

export function normalizeTokens(text) {
  const raw = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!raw) return [];
  return Array.from(
    new Set(
      raw
        .split(/\s+/)
        .filter((t) => t.length >= 2 && !STOP_WORDS.has(t))
    )
  );
}

export function makeAdfDoc(paragraphs) {
  const list = Array.isArray(paragraphs) ? paragraphs : [String(paragraphs || '')];
  return {
    type: 'doc',
    version: 1,
    content: list.map((text) => ({
      type: 'paragraph',
      content: [{ type: 'text', text: String(text) }]
    }))
  };
}
