/** A deliberately small syntax highlighter: comments, strings, numbers and
 * keywords, which is most of what makes code readable at a glance. One
 * regex pass, no grammar per language, no dependencies. Unknown languages
 * get the shared keyword set; `text`/`plaintext` get none. */

export type CodeTokenKind = 'plain' | 'keyword' | 'string' | 'number' | 'comment';

export interface CodeToken {
  kind: CodeTokenKind;
  text: string;
}

const KEYWORDS = [
  // C family, JS/TS, Java, Kotlin, Swift, Go, Rust, C#
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return',
  'function', 'const', 'let', 'var', 'class', 'extends', 'implements', 'interface', 'type', 'enum',
  'struct', 'import', 'export', 'from', 'as', 'new', 'delete', 'try', 'catch', 'finally', 'throw',
  'throws', 'async', 'await', 'yield', 'typeof', 'instanceof', 'in', 'of', 'this', 'super', 'static',
  'public', 'private', 'protected', 'readonly', 'abstract', 'void', 'int', 'long', 'short', 'float',
  'double', 'char', 'bool', 'boolean', 'string', 'byte', 'unsigned', 'signed', 'final', 'package',
  'func', 'fn', 'pub', 'mut', 'impl', 'trait', 'match', 'where', 'use', 'mod', 'crate', 'self',
  'Self', 'val', 'fun', 'object', 'when', 'is', 'guard', 'defer', 'go', 'chan', 'select', 'range',
  'map', 'namespace', 'using', 'template', 'typename', 'virtual', 'override', 'auto', 'include',
  'true', 'false', 'null', 'nil', 'undefined', 'None', 'True', 'False', 'NaN',
  // Python, Ruby, shell
  'def', 'elif', 'except', 'lambda', 'with', 'pass', 'raise', 'not', 'and', 'or', 'global',
  'nonlocal', 'assert', 'del', 'end', 'then', 'fi', 'done', 'esac', 'echo', 'local', 'begin', 'rescue',
  'ensure', 'unless', 'until', 'module', 'require',
];

const SQL_KEYWORDS = [
  'select', 'from', 'where', 'and', 'or', 'not', 'insert', 'into', 'values', 'update', 'set', 'delete',
  'create', 'table', 'drop', 'alter', 'add', 'join', 'left', 'right', 'inner', 'outer', 'full', 'on',
  'group', 'by', 'order', 'having', 'limit', 'offset', 'as', 'distinct', 'union', 'all', 'case', 'when',
  'then', 'else', 'end', 'null', 'is', 'in', 'like', 'between', 'exists', 'primary', 'key', 'foreign',
  'references', 'index', 'asc', 'desc', 'count', 'sum', 'avg', 'min', 'max', 'with', 'default',
];

const HASH_COMMENT_LANGS = new Set([
  'py', 'python', 'sh', 'bash', 'shell', 'zsh', 'console', 'ruby', 'rb', 'yaml', 'yml', 'toml', 'r',
  'perl', 'pl', 'dockerfile', 'makefile', 'make', 'ini', 'conf', 'powershell', 'ps1', 'elixir', 'ex',
  'nim', 'julia', 'jl', 'coffee', 'graphql', 'gql',
]);
const DASH_COMMENT_LANGS = new Set(['sql', 'mysql', 'postgres', 'postgresql', 'sqlite', 'plsql', 'lua', 'haskell', 'hs', 'elm', 'ada']);
const PLAIN_LANGS = new Set(['', 'text', 'txt', 'plaintext', 'plain', 'output', 'log', 'markdown', 'md']);
const KEYWORDLESS_LANGS = new Set(['json', 'jsonc', 'csv', 'html', 'xml', 'svg', 'css', 'scss', 'less']);

const keywordSet = new Set(KEYWORDS);
const sqlSet = new Set(SQL_KEYWORDS);

function tokenRegex(lang: string): RegExp {
  const comments = [String.raw`\/\/[^\n]*`, String.raw`\/\*[\s\S]*?(?:\*\/|$)`, String.raw`<!--[\s\S]*?(?:-->|$)`];
  if (HASH_COMMENT_LANGS.has(lang)) comments.push(String.raw`#[^\n]*`);
  if (DASH_COMMENT_LANGS.has(lang)) comments.push(String.raw`--[^\n]*`);
  if (lang === 'python' || lang === 'py') comments.unshift(String.raw`"""[\s\S]*?(?:"""|$)`, String.raw`'''[\s\S]*?(?:'''|$)`);
  return new RegExp(
    [
      `(${comments.join('|')})`,
      // Strings run to their closing quote, or the end of the line if unclosed.
      String.raw`("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|` + '`(?:\\\\.|[^`\\\\])*`?)',
      String.raw`(\b(?:0x[\da-fA-F]+|\d[\d_]*(?:\.\d+)?(?:[eE][-+]?\d+)?)\b)`,
      String.raw`([A-Za-z_$][\w$]*)`,
    ].join('|'),
    'g',
  );
}

/** Splits `code` into coloured tokens. Plain runs are merged. */
export function highlightCode(code: string, language = ''): CodeToken[] {
  const lang = language.toLowerCase();
  if (PLAIN_LANGS.has(lang) || code.length > 20000) return [{ kind: 'plain', text: code }];
  const isSql = DASH_COMMENT_LANGS.has(lang) && lang !== 'lua' && lang !== 'haskell' && lang !== 'hs' && lang !== 'elm' && lang !== 'ada';
  const noKeywords = KEYWORDLESS_LANGS.has(lang);
  const tokens: CodeToken[] = [];
  const push = (kind: CodeTokenKind, text: string) => {
    if (!text) return;
    const last = tokens[tokens.length - 1];
    if (last && last.kind === kind) last.text += text;
    else tokens.push({ kind, text });
  };

  const re = tokenRegex(lang);
  let at = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code)) !== null) {
    if (m[0] === '') {
      re.lastIndex++;
      continue;
    }
    push('plain', code.slice(at, m.index));
    if (m[1]) push('comment', m[1]);
    else if (m[2]) push('string', m[2]);
    else if (m[3]) push('number', m[3]);
    else if (m[4]) {
      const word = m[4];
      const isKeyword = !noKeywords && (isSql ? sqlSet.has(word.toLowerCase()) : keywordSet.has(word));
      const isLiteral = noKeywords && (word === 'true' || word === 'false' || word === 'null');
      push(isKeyword || isLiteral ? 'keyword' : 'plain', word);
    }
    at = m.index + m[0].length;
  }
  push('plain', code.slice(at));
  return tokens;
}
