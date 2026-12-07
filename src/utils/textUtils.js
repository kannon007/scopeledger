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

const ENGLISH_NUMBERS = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20
};

const CHINESE_NUMBERS = {
  一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5,
  六: 6, 七: 7, 八: 8, 九: 9, 十: 10
};

export function parseWrittenNumber(raw, fallback = 0) {
  const s = String(raw || '').trim();
  if (!s) return fallback;

  const digitMatch = s.match(/(\d+(?:\.\d+)?)/);
  if (digitMatch) {
    return Math.round(parseFloat(digitMatch[1]));
  }

  const lower = s.toLowerCase();
  for (const [word, val] of Object.entries(ENGLISH_NUMBERS)) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(lower)) {
      return val;
    }
  }

  const cnMatch = s.match(/([一二两兩三四五六七八九十])/);
  if (cnMatch && CHINESE_NUMBERS[cnMatch[1]] !== undefined) {
    return CHINESE_NUMBERS[cnMatch[1]];
  }

  return fallback;
}

export function formatNextCoNumber(projectKey, prefix = 'CO', existingNumbers = []) {
  const proj = String(projectKey || 'PROJ').trim().toUpperCase();
  const safePrefix = String(prefix || 'CO').trim().toUpperCase();
  const re = new RegExp(`^(?:${proj}-)?${safePrefix}-(\\d+)$`, 'i');
  let maxNum = 0;
  for (const num of existingNumbers || []) {
    const m = String(num || '').trim().match(re);
    if (m) {
      maxNum = Math.max(maxNum, Number(m[1]));
    }
  }
  return `${proj}-${safePrefix}-${String(maxNum + 1).padStart(2, '0')}`;
}

export function countValidWords(text) {
  const str = String(text || '');
  const cjkMatches = str.match(/[\u4e00-\u9fff]/g) || [];
  const cjkWeighted = cjkMatches.length > 0 ? Math.ceil(cjkMatches.length / 1.5) : 0;

  const latinCleaned = str
    .replace(/[\u4e00-\u9fff]+/g, ' ')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim();
  const latinCount = latinCleaned ? latinCleaned.split(/\s+/).filter((w) => w.length > 0).length : 0;

  return latinCount + cjkWeighted;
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

const CJK_STOP_WORDS = new Set([
  '需要', '我们', '可以', '进行', '一个', '这个', '以及', '相关', '功能', '系统',
  '项目', '客户', '需求', '支持', '使用', '通过', '已经', '完成', '包含', '包括',
  '提供', '实现', '开发', '页面', '内容', '范围', '合同', '条款', '要求', '平台'
]);

export function normalizeTokens(text) {
  const str = String(text || '');
  const tokens = new Set();

  // 1. Latin & numeric tokens
  const latinRaw = str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (latinRaw) {
    for (const t of latinRaw.split(/\s+/)) {
      if (t.length >= 2 && !STOP_WORDS.has(t)) {
        tokens.add(t);
      }
    }
  }

  // 2. CJK tokens (full short chunks + 2-char and 3-char sliding n-grams)
  const cjkRuns = str.match(/[\u4e00-\u9fff]{2,}/g) || [];
  for (const run of cjkRuns) {
    if (run.length <= 6 && !CJK_STOP_WORDS.has(run)) {
      tokens.add(run);
    }
    for (let i = 0; i <= run.length - 2; i += 1) {
      const bi = run.slice(i, i + 2);
      if (!CJK_STOP_WORDS.has(bi)) tokens.add(bi);
      if (i <= run.length - 3) {
        const tri = run.slice(i, i + 3);
        if (!CJK_STOP_WORDS.has(tri)) tokens.add(tri);
      }
    }
  }

  return Array.from(tokens);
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

export function buildAdfAuditComment(heading, bullets = []) {
  const content = [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: String(heading || 'ScopeLedger Audit Record'),
          marks: [{ type: 'strong' }]
        }
      ]
    }
  ];

  const cleanBullets = (bullets || []).map((b) => String(b || '').trim()).filter(Boolean);
  if (cleanBullets.length > 0) {
    content.push({
      type: 'bulletList',
      content: cleanBullets.map((line) => ({
        type: 'listItem',
        content: [
          {
            type: 'paragraph',
            content: [{ type: 'text', text: line }]
          }
        ]
      }))
    });
  }

  return {
    type: 'doc',
    version: 1,
    content
  };
}

export function buildClientEmailBrief({ co, contract, audit, issueKey }) {
  if (!co) return null;
  const safeIssue = String(issueKey || co.issue_key || '').trim();
  const summary = String(audit?.audited_summary || safeIssue).trim();
  const contractTitle = String(contract?.confluence_title || 'Signed Statement of Work').trim();
  const clauseCode = String(co.clause_code || audit?.clause_code || 'SOW Scope').trim();
  const excerpt = String(audit?.matched_excerpt || '').trim();
  const totalUsd = formatUsd(co.total_cents);
  const rateUsd = formatUsd(co.rate_cents);
  const hours = Number(co.estimated_hours || 0);
  const buffer = Number(co.risk_buffer_pct ?? 15);
  const roleName = String(co.role_name || 'Senior Engineer').trim();

  const subject = `Change Order #${co.co_number}: ${summary} (${totalUsd})`;

  const lines = [
    'Hi [Client Name],',
    '',
    `Before our team starts work on "${summary}" (${safeIssue}), we flagged that this request falls outside our signed SOW (${contractTitle}) under clause ${clauseCode}.`
  ];

  if (excerpt) {
    lines.push(`Contract reference: "${excerpt}"`);
  }

  lines.push(
    '',
    `Change Order #${co.co_number} Summary:`,
    `- Scope: ${summary} (${safeIssue})`,
    `- Effort & Rate: ${hours}h (${roleName}) x ${rateUsd}/hr + ${buffer}% delivery buffer`,
    `- Fixed Fee: ${totalUsd}`
  );

  if (co.confluence_url) {
    lines.push(`- Full Quote Document: ${co.confluence_url}`);
  }

  lines.push(
    '',
    'Reply "Approved" to confirm this Change Order so our team can move it into development right away.',
    '',
    'Best,',
    '[Your Name]'
  );

  return {
    subject,
    body: lines.join('\n')
  };
}
