import React from 'react';
import 'katex/dist/katex.min.css';
import { renderKatexToHtml } from './latexFormat';

export const ACADEMIC_THEME_STYLES = {
  cyan: {
    h1: 'text-cyan-300 border-cyan-500/30',
    h2: 'text-cyan-200',
    h3: 'text-cyan-200',
    bullet: 'text-cyan-400',
    code: 'bg-white/10 text-cyan-300 border-white/10',
    math: 'bg-cyan-500/10 text-cyan-200 border-cyan-500/25',
    blockMath: 'bg-cyan-950/30 border-cyan-500/30 text-cyan-200',
    tableHead: 'bg-cyan-500/10 text-cyan-200',
  },
  amber: {
    h1: 'text-amber-300 border-amber-500/30',
    h2: 'text-amber-200',
    h3: 'text-amber-300',
    bullet: 'text-amber-400',
    code: 'bg-amber-500/10 text-amber-200 border-amber-500/25',
    math: 'bg-amber-500/10 text-amber-200 border-amber-500/25',
    blockMath: 'bg-amber-950/30 border-amber-500/30 text-amber-200',
    tableHead: 'bg-amber-500/15 text-amber-200',
  },
  violet: {
    h1: 'text-violet-300 border-violet-500/30',
    h2: 'text-violet-200',
    h3: 'text-violet-200',
    bullet: 'text-violet-400',
    code: 'bg-violet-500/15 text-violet-200 border-violet-500/25',
    math: 'bg-violet-500/15 text-violet-200 border-violet-500/25',
    blockMath: 'bg-violet-950/35 border-violet-500/30 text-violet-200',
    tableHead: 'bg-violet-500/15 text-violet-200',
  },
  emerald: {
    h1: 'text-emerald-300 border-emerald-500/30',
    h2: 'text-emerald-200',
    h3: 'text-emerald-200',
    bullet: 'text-emerald-400',
    code: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/25',
    math: 'bg-emerald-500/10 text-emerald-200 border-emerald-500/25',
    blockMath: 'bg-emerald-950/30 border-emerald-500/30 text-emerald-200',
    tableHead: 'bg-emerald-500/15 text-emerald-200',
  },
};

/**
 * Renders inline Markdown (**bold**, *italic*, `code`) AND inline LaTeX math ($...$, \(...\))
 * into crisp, readable academic JSX without any raw symbols.
 */
export function renderInlineAcademicText(text, theme = 'cyan') {
  if (text === null || text === undefined) return text;
  const str = String(text);
  if (!str) return str;

  const palette = ACADEMIC_THEME_STYLES[theme] || ACADEMIC_THEME_STYLES.cyan;
  const parts = [];
  const tokenRegex =
    /(```(?:[a-zA-Z0-9_+#.-]+\\n)?[^`\n]+```|`[^`\n]+`|\$\$[^$\n]+\$\$|\\\((?:(?!\\\))[^\n])+\\\)|\\\[(?:(?!\\\])[^\n])+\\\]|\$\s*(?!\d+(?:\.\d+)?\s+[a-zA-Z])(?:[^$\n]*?(?:\\[a-zA-Z]+|[=^_{}])[^$\n]*?)\s*\$(?!\d)|\$(?!\s)(?:[^$\n]*?[^\s$\\])\$(?!\d)|\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;

  let lastIndex = 0;
  let match;
  let key = 0;

  while ((match = tokenRegex.exec(str)) !== null) {
    if (match.index > lastIndex) {
      parts.push(str.substring(lastIndex, match.index));
    }
    const token = match[0];

    if (token.startsWith('```') && token.endsWith('```') && token.length > 6) {
      const codeInner = token
        .slice(3, -3)
        .replace(/^[a-zA-Z0-9_+#.-]+\\n/, '')
        .replace(/\\n/g, '\n')
        .trim();
      parts.push(
        <pre
          key={key++}
          className={`mt-1.5 p-2 rounded-lg font-mono text-[11px] border whitespace-pre-wrap break-words ${palette.code}`}
        >
          <code>{codeInner}</code>
        </pre>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      const codeInner = token.slice(1, -1);
      // If AI accidentally wrapped a LaTeX math formula inside backticks, typeset it cleanly with KaTeX
      if (/\\(?:frac|dfrac|tfrac|sum|prod|int|sqrt|bar|hat|sigma|mu|alpha|beta|theta|lambda|pi|omega|cdot|times|cap|cup|mid|text|left|right|displaystyle)\b/.test(codeInner)) {
        parts.push(
          <span
            key={key++}
            className="studysquad-math inline-block align-middle mx-0.5 text-white"
            dangerouslySetInnerHTML={{ __html: renderKatexToHtml(codeInner, { displayMode: false }) }}
          />
        );
      } else {
        parts.push(
          <code
            key={key++}
            className={`px-1.5 py-0.5 rounded-md font-mono text-[11px] sm:text-xs border ${palette.code}`}
          >
            {codeInner}
          </code>
        );
      }
    } else if (
      (token.startsWith('$$') && token.endsWith('$$')) ||
      (token.startsWith('\\(') && token.endsWith('\\)')) ||
      (token.startsWith('\\[') && token.endsWith('\\]')) ||
      (token.startsWith('$') && token.endsWith('$'))
    ) {
      const innerRaw =
        token.startsWith('$$') || token.startsWith('\\(') || token.startsWith('\\[')
          ? token.slice(2, -2)
          : token.slice(1, -1);

      if (/^\d[\d,.]*$/.test(innerRaw.trim())) {
        parts.push(token);
      } else {
        const isBlockToken = token.startsWith('$$') || token.startsWith('\\[');
        const katexHtml = renderKatexToHtml(innerRaw, { displayMode: isBlockToken });
        parts.push(
          <span
            key={key++}
            className="studysquad-math inline-block align-middle mx-0.5 text-white"
            dangerouslySetInnerHTML={{ __html: katexHtml }}
          />
        );
      }
    } else if (token.startsWith('***') && token.endsWith('***')) {
      parts.push(
        <strong key={key++} className="font-bold italic text-white">
          {renderInlineAcademicText(token.slice(3, -3), theme)}
        </strong>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-bold text-white">
          {renderInlineAcademicText(token.slice(2, -2), theme)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(
        <em key={key++} className="italic text-neutral-300">
          {renderInlineAcademicText(token.slice(1, -1), theme)}
        </em>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < str.length) {
    parts.push(str.substring(lastIndex));
  }

  return parts.length > 0 ? parts : str;
}
