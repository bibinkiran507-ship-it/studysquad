import katex from 'katex';

// Pure LaTeX-to-readable-Unicode fallback + Real KaTeX textbook renderer

export function renderKatexToHtml(raw, { displayMode = false } = {}) {
  if (!raw) return '';
  let expr = String(raw).trim();
  // Normalize accidental double-escaped LaTeX commands from JSON responses (\\frac -> \frac)
  expr = expr.replace(/\\\\(?=[a-zA-Z])/g, '\\');
  // Strip stray outer delimiters if passed directly
  if (
    (expr.startsWith('$$') && expr.endsWith('$$')) ||
    (expr.startsWith('\\(') && expr.endsWith('\\)')) ||
    (expr.startsWith('\\[') && expr.endsWith('\\]'))
  ) {
    expr = expr.slice(2, -2).trim();
  } else if (expr.startsWith('$') && expr.endsWith('$') && expr.length > 2) {
    expr = expr.slice(1, -1).trim();
  }

  // Escape unescaped # and % which cause KaTeX parse errors (e.g. \text{#decode}, 95%)
  expr = expr.replace(/(?<!\\)#/g, '\\#').replace(/(?<!\\)%/g, '\\%');

  // Use full-height display fractions/sums/roots even inside tables & inline formulas (ChatGPT-style clarity)
  if (
    !displayMode &&
    !/\\(?:displaystyle|textstyle|scriptstyle)\b/.test(expr) &&
    /\\(?:frac|dfrac|sum|prod|int|sqrt)\b/.test(expr)
  ) {
    expr = `\\displaystyle ${expr}`;
  }

  try {
    const html = katex.renderToString(expr, {
      displayMode,
      throwOnError: true,
      strict: false,
      trust: false,
      output: 'html',
    });
    return html;
  } catch {
    // Graceful clean fallback instead of ugly red KaTeX error text
    return formatLatexToReadable(expr)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }
}

function readBraceGroup(str, startIdx) {
  if (str[startIdx] !== '{') return null;
  let depth = 0;
  for (let i = startIdx; i < str.length; i++) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: str.slice(startIdx + 1, i), nextIndex: i + 1 };
      }
    }
  }
  return null;
}

const LATEX_SYMBOLS = {
  // Arrows & logic
  '\\implies': '⇒',
  '\\Rightarrow': '⇒',
  '\\iff': '⇔',
  '\\Leftrightarrow': '⇔',
  '\\to': '→',
  '\\rightarrow': '→',
  '\\leftarrow': '←',
  '\\leftrightarrow': '↔',
  '\\mapsto': '↦',
  // Comparisons & relations
  '\\le': '≤',
  '\\leq': '≤',
  '\\ge': '≥',
  '\\geq': '≥',
  '\\ne': '≠',
  '\\neq': '≠',
  '\\approx': '≈',
  '\\simeq': '≃',
  '\\cong': '≅',
  '\\equiv': '≡',
  '\\sim': '~',
  '\\propto': '∝',
  '\\ll': '≪',
  '\\gg': '≫',
  // Arithmetic & operators
  '\\times': '×',
  '\\cdot': '·',
  '\\cdots': '⋯',
  '\\pm': '±',
  '\\mp': '∓',
  '\\div': '÷',
  '\\infty': '∞',
  '\\partial': '∂',
  '\\nabla': '∇',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\int': '∫',
  '\\oint': '∮',
  '\\ell': 'ℓ',
  '\\top': 'ᵀ',
  '\\perp': '⊥',
  '\\circ': '∘',
  '\\bullet': '•',
  '\\star': '⋆',
  '\\ast': '*',
  // Set theory & quantifiers
  '\\in': '∈',
  '\\notin': '∉',
  '\\subset': '⊂',
  '\\subseteq': '⊆',
  '\\supset': '⊃',
  '\\supseteq': '⊇',
  '\\cup': '∪',
  '\\cap': '∩',
  '\\emptyset': '∅',
  '\\varnothing': '∅',
  '\\forall': '∀',
  '\\exists': '∃',
  '\\land': '∧',
  '\\lor': '∨',
  '\\neg': '¬',
  '\\oplus': '⊕',
  '\\otimes': '⊗',
  // Floor / ceiling / brackets
  '\\lfloor': '⌊',
  '\\rfloor': '⌋',
  '\\lceil': '⌈',
  '\\rceil': '⌉',
  '\\langle': '⟨',
  '\\rangle': '⟩',
  '\\lvert': '|',
  '\\rvert': '|',
  '\\vert': '|',
  '\\mid': '|',
  '\\lVert': '‖',
  '\\rVert': '‖',
  '\\Vert': '‖',
  '\\dots': '…',
  '\\ldots': '…',
  '\\vdots': '⋮',
  '\\ddots': '⋱',
  // Greek letters
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\Gamma': 'Γ',
  '\\delta': 'δ',
  '\\Delta': 'Δ',
  '\\epsilon': 'ε',
  '\\varepsilon': 'ε',
  '\\zeta': 'ζ',
  '\\eta': 'η',
  '\\theta': 'θ',
  '\\Theta': 'Θ',
  '\\kappa': 'κ',
  '\\lambda': 'λ',
  '\\Lambda': 'Λ',
  '\\mu': 'μ',
  '\\nu': 'ν',
  '\\xi': 'ξ',
  '\\pi': 'π',
  '\\Pi': 'Π',
  '\\rho': 'ρ',
  '\\sigma': 'σ',
  '\\Sigma': 'Σ',
  '\\tau': 'τ',
  '\\phi': 'φ',
  '\\varphi': 'φ',
  '\\Phi': 'Φ',
  '\\chi': 'χ',
  '\\psi': 'ψ',
  '\\Psi': 'Ψ',
  '\\omega': 'ω',
  '\\Omega': 'Ω',
  // Common math words
  '\\log': 'log',
  '\\ln': 'ln',
  '\\lg': 'lg',
  '\\exp': 'exp',
  '\\lim': 'lim',
  '\\sin': 'sin',
  '\\cos': 'cos',
  '\\tan': 'tan',
  '\\sec': 'sec',
  '\\csc': 'csc',
  '\\cot': 'cot',
  '\\min': 'min',
  '\\max': 'max',
  '\\argmin': 'argmin',
  '\\argmax': 'argmax',
  '\\softmax': 'softmax',
  '\\det': 'det',
  '\\gcd': 'gcd',
  '\\mod': 'mod',
  '\\bmod': 'mod',
  '\\pmod': 'mod',
  '\\deg': 'deg',
  '\\arg': 'arg',
  '\\Pr': 'Pr',
};

const SUPERSCRIPT_MAP = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  'n': 'ⁿ',
  'i': 'ⁱ',
  'k': 'ᵏ',
  'x': 'ˣ',
  'T': 'ᵀ',
};

const SUBSCRIPT_MAP = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
  'a': 'ₐ',
  'e': 'ₑ',
  'i': 'ᵢ',
  'j': 'ⱼ',
  'k': 'ₖ',
  'm': 'ₘ',
  'n': 'ₙ',
  'o': 'ₒ',
  'p': 'ₚ',
  'r': 'ᵣ',
  's': 'ₛ',
  't': 'ₜ',
  'u': 'ᵤ',
  'v': 'ᵥ',
  'x': 'ₓ',
};

function toUnicodeScript(str, map) {
  let out = '';
  for (const ch of str) {
    if (!map[ch]) return null;
    out += map[ch];
  }
  return out;
}

function readScriptArg(str, startIdx) {
  let cursor = startIdx;
  while (str[cursor] === ' ') cursor++;
  if (cursor >= str.length) return null;
  if (str[cursor] === '{') {
    return readBraceGroup(str, cursor);
  }
  if (str[cursor] === '\\') {
    const cmdMatch = str.slice(cursor).match(/^\\[a-zA-Z]+/);
    if (cmdMatch) {
      return { content: cmdMatch[0], nextIndex: cursor + cmdMatch[0].length };
    }
  }
  return { content: str[cursor], nextIndex: cursor + 1 };
}

export function formatLatexToReadable(raw) {
  if (!raw) return '';
  let s = String(raw).trim();

  // Normalize accidental double-escaped LaTeX commands from JSON responses (\\frac -> \frac)
  s = s.replace(/\\\\(?=[a-zA-Z])/g, '\\');
  // Convert norm delimiter \| before general escape handling
  s = s.replace(/\\\|/g, '‖');
  // Remove display style, sizing, and layout directives that carry no mathematical meaning
  s = s.replace(
    /\\(?:displaystyle|textstyle|scriptstyle|scriptscriptstyle|limits|nolimits|left|right|middle|bigl|bigr|bigm|big|Bigl|Bigr|Bigm|Big|biggl|biggr|biggm|bigg|Biggl|Biggr|Biggm|Bigg|strut|mathstrut)\b/g,
    ''
  );
  // Remove \hspace{...}, \vspace{...}, \phantom{...} commands with brace arguments
  s = s.replace(/\\(?:hspace|vspace|phantom|vphantom|hphantom)\s*\{[^{}]*\}/g, ' ');
  // Remove negative thin space \! completely (keeps exp\!\left( -> exp()
  s = s.replace(/\\!/g, '');
  // Convert positive spacing commands (\, \; \: \quad \qquad \enspace \thinspace \ ) to space
  s = s.replace(/\\(?:qquad|quad|enspace|thinspace|medspace|thickspace|,|;|:|\s)/g, ' ');
  // Normalize \dfrac and \tfrac to \frac
  s = s.replace(/\\[dt]frac\b/g, '\\frac');
  // Escaped literal braces/percents/underscores
  s = s.replace(/\\([{}%&$#_])/g, '$1');

  // Unwrap wrapper commands like \text{...}, \mathrm{...}, \mathbf{...}, \mathbb{...}, \mathcal{...}
  const unwrapCmd =
    /\\(?:text|textrm|textbf|textit|texttt|mbox|hbox|emph|mathrm|mathbf|mathit|mathbb|mathcal|mathsf|mathtt|boldsymbol|bm|operatorname|boxed|hat|bar|vec|tilde|overline|underline)\s*\{/g;
  let guard = 0;
  while (unwrapCmd.test(s) && guard < 30) {
    guard++;
    unwrapCmd.lastIndex = 0;
    const m = unwrapCmd.exec(s);
    if (!m) break;
    const braceStart = m.index + m[0].length - 1;
    const grp = readBraceGroup(s, braceStart);
    if (!grp) break;
    s = s.slice(0, m.index) + grp.content + s.slice(grp.nextIndex);
  }

  // Format big operators with bounds: \sum_{i=1}^{N} -> ∑(i=1→N), \prod_{n=1}^{N} -> ∏(n=1→N)
  const bigOpRegex = /\\(sum|prod|int)(?![a-zA-Z])/;
  guard = 0;
  while (bigOpRegex.test(s) && guard < 15) {
    guard++;
    const m = bigOpRegex.exec(s);
    if (!m) break;
    const opSym = m[1] === 'sum' ? '∑' : m[1] === 'prod' ? '∏' : '∫';
    let cursor = m.index + m[0].length;
    let lower = null;
    let upper = null;

    for (let pass = 0; pass < 2; pass++) {
      let probe = cursor;
      while (s[probe] === ' ') probe++;
      if (s[probe] === '_' && lower === null) {
        const arg = readScriptArg(s, probe + 1);
        if (!arg) break;
        lower = formatLatexToReadable(arg.content);
        cursor = arg.nextIndex;
      } else if (s[probe] === '^' && upper === null) {
        const arg = readScriptArg(s, probe + 1);
        if (!arg) break;
        upper = formatLatexToReadable(arg.content);
        cursor = arg.nextIndex;
      } else {
        break;
      }
    }

    let formattedOp = opSym;
    if (lower && upper) {
      formattedOp = `${opSym}(${lower}→${upper}) `;
    } else if (lower) {
      formattedOp = `${opSym}(${lower}) `;
    } else if (upper) {
      formattedOp = `${opSym}(→${upper}) `;
    }
    const leadSpace = m.index > 0 && !/[\s(+-]/.test(s[m.index - 1]) ? ' ' : '';
    s = s.slice(0, m.index) + leadSpace + formattedOp + s.slice(cursor);
  }

  // Convert \frac{a}{b} -> a/b or (a)/(b)
  guard = 0;
  while (s.includes('\\frac') && guard < 20) {
    guard++;
    const idx = s.indexOf('\\frac');
    let cursor = idx + 5;
    while (s[cursor] === ' ') cursor++;
    const num = readBraceGroup(s, cursor);
    if (!num) break;
    let cursor2 = num.nextIndex;
    while (s[cursor2] === ' ') cursor2++;
    const den = readBraceGroup(s, cursor2);
    if (!den) break;
    const nClean = formatLatexToReadable(num.content);
    const dClean = formatLatexToReadable(den.content);
    const nWrapped =
      /[+\-\s]/.test(nClean) && !(nClean.startsWith('(') && nClean.endsWith(')'))
        ? `(${nClean})`
        : nClean;
    const dWrapped =
      /[+\-\s]/.test(dClean) && !(dClean.startsWith('(') && dClean.endsWith(')'))
        ? `(${dClean})`
        : dClean;
    const nextChar = s[den.nextIndex] || '';
    const needsFracParens = /[a-zA-Z∑∏∫\\]/.test(nextChar);
    const fracStr = needsFracParens ? `(${nWrapped}/${dWrapped}) ` : `${nWrapped}/${dWrapped}`;
    s = s.slice(0, idx) + fracStr + s.slice(den.nextIndex);
  }

  // Convert \binom{n}{k} -> C(n, k)
  guard = 0;
  while (s.includes('\\binom') && guard < 15) {
    guard++;
    const idx = s.indexOf('\\binom');
    let cursor = idx + 6;
    while (s[cursor] === ' ') cursor++;
    const top = readBraceGroup(s, cursor);
    if (!top) break;
    let cursor2 = top.nextIndex;
    while (s[cursor2] === ' ') cursor2++;
    const bot = readBraceGroup(s, cursor2);
    if (!bot) break;
    s =
      s.slice(0, idx) +
      `C(${formatLatexToReadable(top.content)}, ${formatLatexToReadable(bot.content)})` +
      s.slice(bot.nextIndex);
  }

  // Convert \sqrt[n]{x} or \sqrt{x} -> √(x)
  guard = 0;
  while (s.includes('\\sqrt') && guard < 15) {
    guard++;
    const idx = s.indexOf('\\sqrt');
    let cursor = idx + 5;
    while (s[cursor] === ' ') cursor++;
    let rootPrefix = '√';
    if (s[cursor] === '[') {
      const closeBracket = s.indexOf(']', cursor);
      if (closeBracket !== -1) {
        const rootDeg = s.slice(cursor + 1, closeBracket).trim();
        rootPrefix =
          rootDeg === '3' ? '∛' : `${toUnicodeScript(rootDeg, SUPERSCRIPT_MAP) || rootDeg}√`;
        cursor = closeBracket + 1;
        while (s[cursor] === ' ') cursor++;
      }
    }
    const arg = readBraceGroup(s, cursor);
    if (!arg) break;
    const inner = formatLatexToReadable(arg.content);
    const formatted = inner.length === 1 ? `${rootPrefix}${inner}` : `${rootPrefix}(${inner})`;
    s = s.slice(0, idx) + formatted + s.slice(arg.nextIndex);
  }

  // Replace known LaTeX symbol commands
  s = s.replace(/\\[a-zA-Z]+/g, (cmd) => {
    if (Object.prototype.hasOwnProperty.call(LATEX_SYMBOLS, cmd)) {
      return LATEX_SYMBOLS[cmd];
    }
    return cmd.slice(1);
  });

  // Convert superscripts ^{...} or ^x
  guard = 0;
  while (s.includes('^') && guard < 30) {
    guard++;
    const idx = s.indexOf('^');
    if (idx === -1 || idx === s.length - 1) break;
    if (s[idx + 1] === '{') {
      const grp = readBraceGroup(s, idx + 1);
      if (!grp) break;
      const inner = formatLatexToReadable(grp.content);
      const uni = toUnicodeScript(inner, SUPERSCRIPT_MAP);
      const rep = uni || (inner.length === 1 ? `\uE000${inner}` : `\uE000(${inner})`);
      s = s.slice(0, idx) + rep + s.slice(grp.nextIndex);
    } else {
      const ch = s[idx + 1];
      const uni = SUPERSCRIPT_MAP[ch];
      s = s.slice(0, idx) + (uni || `\uE000${ch}`) + s.slice(idx + 2);
    }
  }
  s = s.replace(/\uE000/g, '^');

  // Convert subscripts _{...} or _x
  guard = 0;
  while (s.includes('_') && guard < 30) {
    guard++;
    const idx = s.indexOf('_');
    if (idx === -1 || idx === s.length - 1) break;
    if (s[idx + 1] === '{') {
      const grp = readBraceGroup(s, idx + 1);
      if (!grp) break;
      const inner = formatLatexToReadable(grp.content);
      const uni = inner.length <= 2 ? toUnicodeScript(inner, SUBSCRIPT_MAP) : null;
      const nextChar = s[grp.nextIndex] || '';
      const trailSpace = !uni && /^[a-zA-Z0-9]+$/.test(inner) && /[a-zA-Z]/.test(nextChar) ? ' ' : '';
      const rep = uni || (/^[a-zA-Z0-9]+$/.test(inner) ? `\uE001${inner}${trailSpace}` : `\uE001(${inner})`);
      s = s.slice(0, idx) + rep + s.slice(grp.nextIndex);
    } else {
      const ch = s[idx + 1];
      const uni = SUBSCRIPT_MAP[ch];
      s = s.slice(0, idx) + (uni || `\uE001${ch}`) + s.slice(idx + 2);
    }
  }
  s = s.replace(/\uE001/g, '_');

  return s
    .replace(/[{}]/g, '')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
