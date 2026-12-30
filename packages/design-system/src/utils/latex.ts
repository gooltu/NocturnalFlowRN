/** LaTeX maths → readable Unicode text, without a typesetting engine.
 *
 * `\frac{a+b}{2}` → `(a+b)/2`, `x^2` → `x²`, `\sqrt{x}` → `√x`, `\alpha` → `α`,
 * `\le` → `≤`, `\text{km}` → `km`. Good enough for the maths a chat answer
 * holds; real typesetting (KaTeX/MathJax) is a separate, heavier job.
 *
 * Safe on half-written input (a streamed answer): an unclosed `{` runs to the
 * end, an unknown or partial command prints its name. Never throws. */
export function latexToReadable(tex: string): string {
  try {
    const out = new Converter(tex).run();
    return out
      .replace(/[ \t]+/g, ' ')
      .replace(/ ?\n ?/g, '\n')
      .trim();
  } catch {
    return tex;
  }
}

const SYMBOLS: Record<string, string> = {
  // Greek
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η',
  theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', omicron: 'ο',
  pi: 'π', varpi: 'ϖ', rho: 'ρ', varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ',
  phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Upsilon: 'Υ',
  Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  // Operators and relations
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', ast: '∗', star: '⋆', circ: '∘', bullet: '•',
  le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', equiv: '≡', cong: '≅',
  sim: '∼', simeq: '≃', propto: '∝', ll: '≪', gg: '≫', lt: '<', gt: '>',
  infty: '∞', partial: '∂', nabla: '∇', sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬',
  iiint: '∭', oint: '∮', sqrt: '√',
  to: '→', rightarrow: '→', leftarrow: '←', gets: '←', leftrightarrow: '↔', mapsto: '↦',
  Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', implies: '⟹', impliedby: '⟸', iff: '⟺',
  uparrow: '↑', downarrow: '↓', longrightarrow: '⟶', longleftarrow: '⟵',
  in: '∈', notin: '∉', ni: '∋', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
  cup: '∪', cap: '∩', setminus: '∖', emptyset: '∅', varnothing: '∅', forall: '∀', exists: '∃',
  nexists: '∄', neg: '¬', lnot: '¬', land: '∧', wedge: '∧', lor: '∨', vee: '∨', oplus: '⊕', otimes: '⊗',
  perp: '⊥', parallel: '∥', angle: '∠', triangle: '△', degree: '°', prime: '′',
  cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', ddots: '⋱', therefore: '∴', because: '∵',
  hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', aleph: 'ℵ',
  langle: '⟨', rangle: '⟩', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', mid: '|', vert: '|',
  Vert: '‖', lvert: '|', rvert: '|', lVert: '‖', rVert: '‖', backslash: '\\',
  // Spacing
  quad: '  ', qquad: '    ', ' ': ' ', ',': ' ', ';': ' ', ':': ' ', '>': ' ', '!': '',
  // Escaped characters
  '{': '{', '}': '}', '%': '%', $: '$', _: '_', '&': '&', '#': '#',
};

/** Function names printed upright, as words. */
const WORDS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan', 'sinh', 'cosh', 'tanh',
  'log', 'ln', 'lg', 'exp', 'lim', 'liminf', 'limsup', 'max', 'min', 'sup', 'inf', 'det', 'dim',
  'gcd', 'lcm', 'deg', 'arg', 'ker', 'Pr', 'mod', 'bmod',
]);

/** Commands that are only layout and print nothing. */
const IGNORED = new Set([
  'left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'Bigl', 'Bigr', 'biggl', 'biggr',
  'displaystyle', 'textstyle', 'scriptstyle', 'limits', 'nolimits', 'nonumber', 'notag', 'middle',
  'hline', 'centering', 'noindent',
]);

/** One argument, printed as is (its text) — `\text{km}` → `km`. */
const TEXT_COMMANDS = new Set(['text', 'textrm', 'textbf', 'textit', 'mbox', 'operatorname', 'mathrm', 'mathit', 'mathbf', 'boldsymbol', 'mathsf', 'mathtt', 'textnormal', 'emph', 'bm']);

const BLACKBOARD: Record<string, string> = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', P: 'ℙ', E: '𝔼' };

/** Combining accents, for a single base letter. */
const ACCENTS: Record<string, string> = {
  hat: '\u0302', widehat: '\u0302', bar: '\u0304', overline: '\u0305', vec: '\u20d7', dot: '\u0307',
  ddot: '\u0308', tilde: '\u0303', widetilde: '\u0303', acute: '\u0301', grave: '\u0300', check: '\u030c',
  breve: '\u0306', underline: '\u0332',
};

const SUP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ',
  f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', n: 'ⁿ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ',
  s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ', T: 'ᵀ', '′': '′', '∘': '°', '°': '°',
  '*': '*', ' ': '',
};

const SUB: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ',
  k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ',
  ' ': '',
};

function mapAll(s: string, table: Record<string, string>): string | null {
  let out = '';
  for (const ch of s) {
    const m = table[ch];
    if (m === undefined) return null;
    out += m;
  }
  return out;
}

/** "a+b" needs brackets around it in `x/y`; "2", "x" or "√2" don't. */
function atomic(s: string): boolean {
  if ([...s].length <= 1) return true;
  if (/^[0-9.,]+$/.test(s) || /^[A-Za-z]+$/.test(s)) return true;
  if (/^\(.*\)$/.test(s) || /^√\S+$/.test(s)) return true;
  return !/[\s+\-−±·×÷=/<>≤≥,]/.test(s);
}

const wrap = (raw: string) => {
  const s = raw.trim();
  return atomic(s) ? s : `(${s})`;
};

class Converter {
  private i = 0;
  constructor(private readonly src: string) {}

  run(): string {
    return this.until(null);
  }

  /** Converts until `stop` (a closing `}`) or the end. */
  private until(stop: '}' | null): string {
    let out = '';
    while (this.i < this.src.length) {
      const ch = this.src[this.i];
      if (stop && ch === stop) {
        this.i++;
        return out;
      }
      out += this.token();
    }
    return out;
  }

  /** One token: a command, a group, a script, or a character. */
  private token(): string {
    const ch = this.src[this.i];
    if (ch === '\\') return this.command();
    if (ch === '{') {
      this.i++;
      return this.until('}');
    }
    if (ch === '}') {
      this.i++;
      return '';
    }
    if (ch === '^' || ch === '_') {
      this.i++;
      const arg = this.arg();
      if (!arg) return '';
      const table = ch === '^' ? SUP : SUB;
      const mapped = mapAll(arg, table);
      if (mapped !== null) return mapped;
      // A script that has no Unicode form: x^(iπ), a_(max).
      const s = arg.trim();
      return `${ch}${[...s].length > 1 ? `(${s})` : s}`;
    }
    this.i++;
    if (ch === '&') return ' ';
    if (ch === '~') return ' ';
    if (ch === '-') return '−';
    if (ch === '*') return '·';
    if (ch === "'") return '′';
    return ch;
  }

  /** The next argument: `{…}`, a command, or one character. */
  private arg(): string {
    while (this.src[this.i] === ' ') this.i++;
    if (this.i >= this.src.length) return '';
    const ch = this.src[this.i];
    if (ch === '{') {
      this.i++;
      return this.until('}');
    }
    if (ch === '\\') return this.command();
    this.i++;
    return ch;
  }

  /** The raw text of the next `{…}` argument, unconverted. */
  private rawArg(): string {
    while (this.src[this.i] === ' ') this.i++;
    if (this.src[this.i] !== '{') return this.arg();
    let depth = 0;
    const start = this.i + 1;
    for (; this.i < this.src.length; this.i++) {
      const c = this.src[this.i];
      if (c === '\\') {
        this.i++;
        continue;
      }
      if (c === '{') depth++;
      if (c === '}' && --depth === 0) {
        const text = this.src.slice(start, this.i);
        this.i++;
        return text.replace(/\\([{}%$&#_ ])/g, '$1');
      }
    }
    return this.src.slice(start).replace(/\\([{}%$&#_ ])/g, '$1');
  }

  /** `[…]` optional argument, if there is one. */
  private optionalArg(): string | null {
    if (this.src[this.i] !== '[') return null;
    const end = this.src.indexOf(']', this.i);
    const raw = end === -1 ? this.src.slice(this.i + 1) : this.src.slice(this.i + 1, end);
    this.i = end === -1 ? this.src.length : end + 1;
    return new Converter(raw).run();
  }

  private command(): string {
    this.i++; // the backslash
    if (this.i >= this.src.length) return '';
    let name: string;
    const first = this.src[this.i];
    if (/[A-Za-z]/.test(first)) {
      const m = /^[A-Za-z]+/.exec(this.src.slice(this.i))!;
      name = m[0];
      this.i += name.length;
    } else {
      name = first;
      this.i++;
      if (name === '\\') return '\n';
    }

    if (IGNORED.has(name)) return '';
    if (name === 'begin' || name === 'end') {
      this.rawArg();
      return name === 'end' ? '\n' : '';
    }
    if (TEXT_COMMANDS.has(name)) return this.rawArg();
    if (name === 'mathbb' || name === 'Bbb') {
      const arg = this.rawArg();
      return [...arg].map((c) => BLACKBOARD[c] ?? c).join('');
    }
    if (name === 'frac' || name === 'dfrac' || name === 'tfrac' || name === 'cfrac') {
      const num = this.arg();
      const den = this.arg();
      return `${wrap(num)}/${wrap(den)}`;
    }
    if (name === 'binom' || name === 'dbinom' || name === 'tbinom') {
      const n = this.arg();
      const k = this.arg();
      return `C(${n}, ${k})`;
    }
    if (name === 'sqrt') {
      const index = this.optionalArg();
      const body = this.arg();
      const root = index === '3' ? '∛' : index === '4' ? '∜' : index ? `${mapAll(index, SUP) ?? index}√` : '√';
      return `${root}${wrap(body)}`;
    }
    if (name in ACCENTS) {
      const arg = this.arg();
      return [...arg].length === 1 ? arg + ACCENTS[name] : arg;
    }
    if (name === 'boxed' || name === 'underbrace' || name === 'overbrace' || name === 'phantom') {
      return name === 'phantom' ? (this.arg(), '') : this.arg();
    }
    if (name === 'color' || name === 'textcolor') {
      this.rawArg();
      return name === 'textcolor' ? this.arg() : '';
    }
    if (WORDS.has(name)) return name === 'bmod' ? ' mod ' : `${name}`;
    const symbol = SYMBOLS[name];
    if (symbol !== undefined) {
      // Binary operators and relations read better spaced out.
      return /^[×÷±∓≤≥≠≈≡≅∝→←↔⇒⇐⇔⟹⟸⟺∈∉⊂⊆⊃⊇∪∩]$/.test(symbol) ? ` ${symbol} ` : symbol;
    }
    return name;
  }
}
