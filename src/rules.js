export const RULES = {
  'elided-code': { severity: 'error', message: 'Code was replaced by a comment. Restore the original lines.' },
  'deferred': { severity: 'error', message: 'The work was put off. Finish it or say so in an issue.' },
  'not-implemented': { severity: 'error', message: 'This only throws "not implemented".' },
  'placeholder-value': { severity: 'error', message: 'A made-up value is used as a real one. Read it from configuration.' },
  'simplified': { severity: 'warning', message: 'The comment says that the real implementation is missing.' },
  'placeholder-return': { severity: 'warning', message: 'Returns a made-up value instead of computing it.' },
  'mock-data': { severity: 'warning', message: 'Invented data in code that is not a test.' },
  'empty-catch': { severity: 'warning', message: 'The error disappears without a trace. Handle it, or explain in a comment why it is safe.' },
  'commented-code': { severity: 'warning', message: 'A block of code is commented out. Delete it, version control remembers.' },
  'disabled-lint': { severity: 'warning', message: 'All checks are switched off here. Name the rule or give a reason.' },
};

// Each rule receives a context (see index.js) and yields { rule, start, end } offsets.
export function* allRules(ctx) {
  yield* commentPhrases(ctx);
  if (ctx.isTest) return;
  yield* emptyCatch(ctx);
  yield* notImplemented(ctx);
  yield* placeholderValues(ctx);
  yield* mockData(ctx);
  yield* commentedCode(ctx);
  yield* disabledLint(ctx);
}

// --- What comments admit ------------------------------------------------------------------------------------------

const THING = '(?:code|file|function|method|class|component|implementation|logic|script|module|imports?|functions|methods|handlers|routes|styles|props|fields|tests|cases|template|markup|page)';
const KEPT = "(?:unchanged|(?:is |are |stays? |remains? )?(?:the )?same|as is|as before|omitted|not shown|goes here|here)";
const ELIDED = [
  new RegExp(`^(?:the )?(?:rest|remainder) of (?:the |your |this |my )?(?:existing |original |previous |other )?${THING}(?: \\w+)?(?: ${KEPT})?\\W*$`, 'i'),
  new RegExp(`\\brest of (?:the |your |this )?(?:existing |original )?${THING}\\b(?: \\w+)? (?:remains?|stays?|is|are) (?:unchanged|(?:the )?same|as is|as before)`, 'i'),
  new RegExp(`^(?:the )?(?:existing|previous|original|unchanged|remaining|other|same) (?:\\w+ )?${THING}(?: from (?:above|before))? ?(?:\\(?${KEPT}\\)?|remains? \\w+)?\\W*$`, 'i'),
  new RegExp(`^${THING} (?:omitted|unchanged|truncated|stays the same|remains the same)(?: for (?:brevity|clarity))?\\W*$`, 'i'),
  new RegExp(`(?:^|\\b${THING}\\b.{0,30})(?:omitted|truncated|shortened) for (?:brevity|clarity)\\b`, 'i'),
  /^(?:keep|leave) (?:the )?(?:rest|existing|other|remaining)\b.{0,30}\b(?:as is|unchanged|the same|as before)\W*$/i,
  /(?:остальн|существующ|прежн)\S+ (?:код|част|логик|метод|функци|импорт)\S*(?: \S+)? (?:без изменений|как было|как раньше|как прежде|не меня|не измен|остаётся|остается|остаются)/i,
];
const DOTS = /^(?:\.{3}|…)|(?:\.{3}|…)$/;
const NEEDS_DOTS = 2; // "existing code" alone may be a heading, "... existing code ..." is not

const DEFERRED = [
  /\b(?:implement|finish|complete|fill (?:this )?in)\b(?: \w+){0,4} later\W*$/i,
  /\b(?:TODO|FIXME)\b\W{0,3}(?:implement\b(?!.*\bbetter\b)|finish\b|complete (?:this|the)|fill (?:this )?in|add (?:actual|real|proper|your|the actual)\b|replace with (?:actual|real)\b)/i,
  /\b(?:your|actual|real)(?: \w+)? (?:code|logic|implementation|api call|query|function) (?:goes |would go |will go )?here\b/i,
  /^(?:the )?(?:implementation|logic|code) (?:goes|would go|will go|to be added|to come|coming soon|pending)\b/i,
  /^(?:(?:this is )?not (?:yet )?implemented(?: yet)?|to be implemented|implement me|stub)\W*$/i,
  /\bleft as an exercise\b/i,
  /TODO\W{0,3}(?:реализ|добавить реальн|дописать|доделать)/i,
  /(?:реализ\S+|дописать|доделать|добавить)(?: \S+){0,3} (?:позже|потом)\W*$/i,
  /здесь (?:будет|должн\S+ быть) (?:ваш|реальн|настоящ|логика|реализация)/i,
  /ваш\S* (?:код|логик\S+) (?:здесь|сюда)/i,
];

const SIMPLIFIED = [
  /\bin an? (?:real|actual|production|real-world|proper)[- ](?:world |life )?(?:app|application|implementation|project|system|service|scenario|codebase)\b(?=.{0,60}\b(?:would|should|you|we|use|this|replace|need|call)\b)/i,
  /\bin production,? (?:you|we|this|it)(?:'d| would| should) (?:\w+ )?(?:use|be|call|come|fetch|replace|store|need|want|connect)\b/i,
  /\bfor (?:demo|demonstration|illustration) purposes\b/i,
  /^(?:this is )?(?:an? |just an? )?(?:simplified|simplistic|dummy|mock|placeholder|fake) (?:version|implementation|response|data|logic)\b/i,
  /\bfor now\b.{0,40}\b(?:mock|fake|dummy|hard-?cod|placeholder|stub|simulat)/i,
  /\b(?:mock|hard-?coded?|placeholder|stub|fake|dummy)\b.{0,40}\bfor now\b/i,
  /^simulat(?:e|es|ing) (?:an? |the )?(?:api|network|database|db|backend|server|async)(?: \w+)?(?: (?:call|request|response|delay|latency|query))?\W*$/i,
  /в (?:реальн|настоящ|боев)\S+ (?:приложени|проект|сервис|коде|систем)/i,
  /(?:пока|временн\S+)(?: \S+){0,3} (?:заглушк|захардкож|мок)/i,
  /^(?:это )?(?:временная )?заглушка\W*$/i,
];

const FAKE = /(?<![-\w])(?:placeholder|dummy|mock(?:ed)?|stub(?:bed)?|fake|hard-?coded)\b|заглушк/i;
const RETURNS_LITERAL = /^\s*return\s*(?:\(\s*)?(?:true|false|null|undefined|None|True|False|nil|-?\d|["'`[{])/;

function* commentPhrases(ctx) {
  const { text, comments, isTest } = ctx;
  for (const comment of comments) {
    const raw = text.slice(comment.start, comment.end);
    if (isDoc(raw) || comment.kind === 'directive') continue;
    let offset = comment.start;
    for (const rawLine of raw.split('\n')) {
      const line = stripMarkers(rawLine);
      const at = { start: offset + rawLine.search(/\S|$/), end: offset + rawLine.trimEnd().length };
      offset += rawLine.length + 1;
      if (!line || line.length > 200) continue;
      if (isElided(line)) yield { rule: 'elided-code', ...at };
      else if (DEFERRED.some((pattern) => pattern.test(line))) yield { rule: 'deferred', ...at };
      else if (isTest) continue;
      else if (FAKE.test(line) && returnsLiteral(ctx, comment)) yield { rule: 'placeholder-return', ...at };
      else if (SIMPLIFIED.some((pattern) => pattern.test(line))) yield { rule: 'simplified', ...at };
    }
  }
}

function isElided(line) {
  const dots = DOTS.test(line);
  const words = line.replace(/^(?:\.{3}|…|[-=*[(<\s])+|(?:\.{3}|…|[-=*\])>\s])+$/g, '').trim();
  return ELIDED.some((pattern, i) => pattern.test(words) && (i !== NEEDS_DOTS || dots || /\b(?:unchanged|as before|as is|here|remains?)\W*$/i.test(words)));
}

// `return []; // placeholder` or a comment directly above such a line.
function returnsLiteral({ text, code }, { start, end }) {
  const lineStart = text.lastIndexOf('\n', start - 1) + 1;
  const before = code.slice(lineStart, start);
  if (before.trim()) return RETURNS_LITERAL.test(before);
  const next = text.indexOf('\n', end) + 1;
  return next > 0 && RETURNS_LITERAL.test(code.slice(next, next + 200));
}

const isDoc = (raw) => /^(?:\/\*\*(?!\/)|\/\/[/!])/.test(raw);
const stripMarkers = (line) => line.replace(/^\s*(?:\/\*+|\*+(?!\/)|\/\/+|#+|--+(?!>)|<!--)?\s*/, '').replace(/\s*(?:\*+\/|-->|\]\])?\s*$/, '');

// --- Errors that vanish -------------------------------------------------------------------------------------------

const DELIBERATE_NAME = /^(?:_\w*|ignored?\w*|unused\w*|expected\w*|e?xpected|swallow\w*)$/i;

// Swallowing one specific exception type is usually a decision, swallowing everything usually is not.
const CATCHES_ALL = /^(?:final )?(?:\S*\.)?(?:Exception|Throwable|Error|BaseException|\\Exception|\\Throwable)(?: \$?\w+)?$/;
const TYPED = new Set(['java', 'csharp', 'kotlin', 'scala', 'php', 'c', 'dart']);

function* emptyCatch(ctx) {
  const { code, lang } = ctx;
  const patterns = lang === 'python'
    ? [/^([ \t]*)except(?:[ \t]+(?:Base)?Exception(?:[ \t]+as[ \t]+\w+)?)?[ \t]*:\s*pass[ \t]*$/gm]
    : lang === 'go' ? [/\bif\s+(?:[^{}\n]*;\s*)?err\s*!=\s*nil\s*\{\s*\}/g]
      : [/\bcatch\s*(?:\(([^(){}]*)\))?\s*\{\s*\}/g, /\.catch\s*\(\s*(?:\(\s*(\w*)\s*\)|(\w+))\s*=>\s*\{\s*\}\s*\)/g];
  for (const pattern of patterns) {
    for (const match of code.matchAll(pattern)) {
      const name = (match[1] ?? match[2] ?? '').trim().split(/[\s:]+/).filter(Boolean);
      if (lang !== 'python' && name.some((word) => DELIBERATE_NAME.test(word.replace(/^\$/, '')))) continue;
      if (TYPED.has(lang) && match[1]?.trim() && !CATCHES_ALL.test(match[1].replace(/^\s*\w+\s*:\s*/, '').trim())) continue;
      const start = match.index + (lang === 'python' ? match[1].length : 0);
      const end = match.index + match[0].length;
      if (!hasCommentNear(ctx, start, end)) yield { rule: 'empty-catch', start, end };
    }
  }
}

// A comment inside, on the same lines, or directly above counts as an explanation.
function hasCommentNear({ text, comments }, start, end) {
  const from = text.lastIndexOf('\n', text.lastIndexOf('\n', start - 1) - 1) + 1;
  const to = text.indexOf('\n', end);
  return comments.some((c) => c.start >= from && c.start < (to < 0 ? text.length : to));
}

// --- Functions that only throw ------------------------------------------------------------------------------------

const NOT_YET = /^\W*(?:todo\b|not (?:yet )?implemented\b|method not implemented|implement me|unimplemented|not supported yet|.{0,40}\bnot (?:yet implemented|implemented yet)\b)/i;

function* notImplemented(ctx) {
  const { code, lang, strings } = ctx;
  const message = (from, to) => {
    const string = strings.find((s) => s.start >= from && s.start < to);
    return string ? ctx.text.slice(string.from, string.to) : '';
  };
  if (lang === 'csharp') {
    for (const m of code.matchAll(/\bthrow\s+new\s+(?:System\s*\.\s*)?NotImplementedException\s*\(/g)) {
      // WPF converters are allowed to support one direction only.
      if (!/\bConvertBack\s*\([^)]*\)\s*(?:\{|=>)\s*$/.test(code.slice(Math.max(0, m.index - 300), m.index))) yield { rule: 'not-implemented', start: m.index, end: m.index + m[0].length };
    }
  } else if (lang === 'python') yield* pythonNotImplemented(ctx, message);
  else if (lang === 'rust' || lang === 'kotlin') {
    for (const m of code.matchAll(lang === 'rust' ? /\btodo!\s*[([{]/g : /(?<![.\w])TODO\s*\(/g)) yield { rule: 'not-implemented', start: m.index, end: m.index + m[0].length };
  } else {
    const thrown = lang === 'go' ? /\bpanic\s*\(/g : lang === 'swift' ? /\bfatalError\s*\(/g : /\bthrow\s+(?:new\s+)?(?:\w*Error|\w*Exception)\s*\(/g;
    for (const m of code.matchAll(thrown)) {
      const end = m.index + m[0].length;
      const onlyStatement = /(?:\)|=>|\w)\s*\{\s*$/.test(code.slice(Math.max(0, m.index - 200), m.index)) && /^[^;{}]*;?\s*\}/.test(code.slice(end, end + 300));
      if (onlyStatement && NOT_YET.test(message(end, end + 3))) yield { rule: 'not-implemented', start: m.index, end };
    }
  }
}

// In a class, NotImplementedError is the usual way to mark an abstract method, so it needs a telling message there.
function* pythonNotImplemented({ code }, message) {
  for (const m of code.matchAll(/^([ \t]*)raise[ \t]+NotImplementedError\b[ \t]*\(?/gm)) {
    const start = m.index + m[1].length;
    const end = m.index + m[0].length;
    const reason = m[0].endsWith('(') ? message(end, end + 40) : '';
    const telling = /\btodo\b|implement me|implemented (?:yet|later)|yet implemented|written (?:this )?yet/i.test(reason);
    if (telling || ((!reason || NOT_YET.test(reason)) && isPlainFunctionBody(code, m.index))) yield { rule: 'not-implemented', start, end };
  }
}

// Is the line at `index` the only statement (besides a docstring) of an undecorated top-level function?
function isPlainFunctionBody(code, index) {
  const start = Math.max(code.lastIndexOf('\ndef ', index), code.lastIndexOf('\nasync def ', index), code.startsWith('def ') ? 0 : -1);
  if (start < 0) return false;
  const previous = code.slice(code.lastIndexOf('\n', start - 1) + 1, start);
  if (/^[@)]/.test(previous)) return false;
  let i = code.indexOf('(', start);
  for (let depth = 0; i < index; i++) {
    if (/[([{]/.test(code[i])) depth++;
    else if (/[)\]}]/.test(code[i])) depth--;
    else if (code[i] === ':' && !depth) break;
  }
  return i < index && !code.slice(i + 1, index).replace(/["'\s]/g, '');
}

// --- Values nobody filled in --------------------------------------------------------------------------------------

const SECRET = '(?:api[-_ ]?key|access[-_ ]?key|key|token|secret|password|client[-_ ]?id|project[-_ ]?id|app[-_ ]?id|account[-_ ]?id|domain|username|url|endpoint|email|bucket)';
const PLACEHOLDER = [
  new RegExp(`^(?:sk-|pk_)?(?:your|insert|replace)[-_](?:[a-z0-9]+[-_]){0,3}${SECRET}(?:[-_](?:here|goes[-_]here))?$`, 'i'),
  new RegExp(`^(?:your|insert|enter|add|put)(?:[-_ ][a-z0-9]+){0,4}[-_ ]here$`, 'i'),
  new RegExp(`^[<[{](?:your|insert)[-_ ](?:[a-z0-9]+[-_ ]){0,3}${SECRET}[>\\]}]$`, 'i'),
  /^(?:changeme|change[-_]me|replace[-_]?me)$/i,
  /^(?:sk|pk|ghp|gho|xox[bp])[-_](?:x{4,}|\.{3}|your)/i,
  /^https?:\/\/(?:[\w-]+\.)*(?:example\.(?:com|org|net)|your-?(?:domain|site|app|api|server|company|service)[\w-]*\.\w+)(?=[/:?#]|$)/i,
];
// Hints for the user, comparisons with a known placeholder, and dummy bases for URL parsing are all fine.
const FINE_BEFORE = /(?:[=!]==?|\bnew\s+URL\s*\([^()]*,|\bincludes\s*\(|\bstartsWith\s*\(|\bin\s*[([{]|\b(?:placeholder|example|examples|hint|help|metavar|description|label|title|summary|pattern|xmlns)\w*['"]?\s*[:=]\s*[({[]?)\s*$/i;

function* placeholderValues({ text, code, strings }) {
  for (const { start, end, from, to, plain, kind } of strings) {
    if (!plain || kind === 'regex' || kind === 'char' || kind === 'heredoc' || to - from > 200 || to - from < 6) continue;
    if (!PLACEHOLDER.some((pattern) => pattern.test(text.slice(from, to).trim()))) continue;
    const before = code.slice(Math.max(0, start - 120), start);
    if (FINE_BEFORE.test(before) || /^\s*(?:[=!]==?|(?:,[^\]]*)?\]\s*\.includes\b)/.test(code.slice(end, end + 200))) continue;
    yield { rule: 'placeholder-value', start, end };
  }
}

const FAKE_NAME = '(?:mock|fake|dummy|placeholder)_?(?:data|users?|items?|response|products?|orders?|posts?|results?|records?|list|customers?|messages?|db|database|api_?response)(?![a-z])';

function* mockData({ text, code, lang, comments, strings }) {
  const assigned = lang === 'python' || lang === 'ruby'
    ? new RegExp(`^[ \\t]*(\\w*?${FAKE_NAME}\\w*)[ \\t]*(?::[^=\\n]+)?=[ \\t]*[[{("']`, 'gim')
    : new RegExp(`\\b(?:const|let|var|val|final|static|readonly|:?=)\\s[^=;\\n]{0,60}?\\b(\\w*?${FAKE_NAME}\\w*)\\b[^=;\\n]{0,60}=\\s*(?:new\\b[^;]{0,60})?[[{("'\`]`, 'gi');
  for (const m of code.matchAll(assigned)) yield { rule: 'mock-data', start: m.index + m[0].search(/\S/), end: m.index + m[0].length };
  for (const m of text.matchAll(/lorem ipsum dolor/gi)) {
    const covers = (range) => range.start <= m.index && range.end > m.index;
    if (!comments.some(covers) && !strings.some((s) => s.kind === 'regex' && covers(s))) yield { rule: 'mock-data', start: m.index, end: m.index + m[0].length };
  }
}

// --- Leftovers ----------------------------------------------------------------------------------------------------

const PROGRAMMING = new Set(['jsx', 'ts', 'tsx', 'python', 'csharp', 'java', 'go', 'rust', 'kotlin', 'scala', 'swift', 'dart', 'php', 'ruby', 'c']);
const MIN_LINES = 4;
const EXPLAINS = /\b(?:examples?|e\.g|i\.e|usage|like this|such as|syntax|outputs?|produces|equivalent|format|grammar|pseudo|note|see|becomes|compiles? to|generates?|algorithm|looks like|input|results?)\b|пример|:$/i;

function* commentedCode(ctx) {
  if (!PROGRAMMING.has(ctx.lang)) return;
  for (const run of commentRuns(ctx)) {
    const lines = run.lines.filter(Boolean);
    const codeLines = lines.filter((line) => looksLikeCode(line, ctx.lang));
    if (codeLines.length < MIN_LINES || codeLines.length < lines.length * 0.75) continue;
    if (lines.some((line) => !looksLikeCode(line, ctx.lang) && EXPLAINS.test(line))) continue;
    yield { rule: 'commented-code', start: run.start, end: run.end };
  }
}

// Neighbouring line comments that own their lines, and block comments, as lists of stripped lines.
function* commentRuns({ text, comments }) {
  let run = null;
  for (const comment of comments) {
    const raw = text.slice(comment.start, comment.end);
    const ownLine = !text.slice(text.lastIndexOf('\n', comment.start - 1) + 1, comment.start).trim();
    if (run && !(comment.kind === 'line' && ownLine && /^[^\S\n]*\r?\n[^\S\n]*$/.test(text.slice(run.end, comment.start)))) { yield run; run = null; }
    if (isDoc(raw) || comment.kind === 'directive' || !ownLine) continue;
    if (comment.kind === 'block') yield { start: comment.start, end: comment.end, lines: raw.split('\n').map(stripMarkers) };
    else {
      run ??= { start: comment.start, lines: [] };
      run.end = comment.end;
      run.lines.push(stripMarkers(raw));
    }
  }
  if (run) yield run;
}

function looksLikeCode(line, lang) {
  if (/^[\])}]+[;,)]*$/.test(line)) return true;
  if (/[;{]$/.test(line) && /[=().:[\]<>]|\w\s*\{$|^(?:return|break|continue|import|export|package|use|var|let|const)\b/.test(line)) return true;
  if (/^[\w$.[\]'"]+\s*(?::=|[-+*/|&]?=)\s*\S/.test(line) && !/\s\w+\s\w+\s\w+\s\w+\s\w+$/.test(line)) return true;
  if (/^(?:await )?[\w$]+(?:\.[\w$]+)*\([^)]*\)?.*[,;)]$/.test(line)) return true;
  if (/^(?:const|let|var)\s+[\w${[]+.*=/.test(line) || /^import\s.*['"]|^from\s+[\w.]+\s+import\s/.test(line)) return true;
  if (/^<\/?[A-Za-z][\w.]*(?:\s+[\w-]+=.*)?\/?>/.test(line)) return true;
  if (lang === 'python' && (/^(?:def|class)\s+\w+.*:$/.test(line) || /^(?:if|elif|while|for|with|except)\b.*[=(<>._[].*:$/.test(line) || /^(?:else|try|finally):$/.test(line) || /^(?:return|raise|print)\b\s*[\w."'([]*\)?$/.test(line))) return true;
  return false;
}

const BLANKET = [
  /^eslint-disable(?:-next-line|-line)?$/,
  /^@ts-(?:ignore|nocheck)$/,
  /^type:\s*ignore$/, /^noqa$/i, /^mypy: ignore-errors$/, /^(?:pylint: ?(?:disable=all|skip-file)|flake8: noqa|ruff: noqa|pyright: ignore)$/i,
  /^nolint$/, /^NOSONAR$/, /^rubocop:disable all$/i, /^phpcs:ignoreFile$/, /^#pragma warning disable$/,
];

function* disabledLint(ctx) {
  const { text, code, comments, lang } = ctx;
  for (const [i, { start, end, kind }] of comments.entries()) {
    const raw = text.slice(start, end);
    const body = kind === 'directive' ? raw.trim() : stripMarkers(raw);
    if (!BLANKET.some((pattern) => pattern.test(body))) continue;
    const previous = comments[i - 1];
    const explained = previous && /^\s*$/.test(text.slice(previous.end, start)) && !BLANKET.some((p) => p.test(stripMarkers(text.slice(previous.start, previous.end))));
    if (!explained) yield { rule: 'disabled-lint', start, end };
  }
  if (lang === 'java' || lang === 'rust') {
    for (const m of text.matchAll(/@SuppressWarnings\(\s*"all"\s*\)|#!?\[allow\((?:warnings|clippy::all)\)\]/g)) if (code[m.index].trim()) yield { rule: 'disabled-lint', start: m.index, end: m.index + m[0].length };
  }
}
