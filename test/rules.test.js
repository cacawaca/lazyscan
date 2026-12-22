import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isTestPath, scanText } from '../src/index.js';

const rules = (text, path = 'src/a.js') => scanText(text, path).map((f) => f.rule);
const flags = (rule, path, ...samples) => { for (const text of samples) assert.deepEqual(rules(text, path), [rule], text); };
const accepts = (path, ...samples) => { for (const text of samples) assert.deepEqual(rules(text, path), [], text); };

test('elided-code', () => {
  flags('elided-code', 'src/a.js',
    '// ... rest of the code remains unchanged ...', '// Rest of the function stays the same', '/* ... existing code ... */', '// ...existing imports',
    '// (rest of the file unchanged)', '// existing code here', '// Implementation omitted for brevity', '// Keep the rest of the methods as is',
    '// Остальной код без изменений', '// ... остальные методы остаются', 'x = <div>{/* ... other props */}</div>');
  flags('elided-code', 'src/a.py', '# ... rest of the implementation here', '# existing code remains unchanged');
  flags('elided-code', 'src/a.html', '<!-- rest of the page unchanged -->');
  accepts('src/a.js',
    '// The rest of the code assumes that x is sorted', '// existing code', '// Existing functions must keep working after this change', '// load the remaining items ...',
    '// ... and then retry with the same token', '// same code as in parse()', '"... rest of the code unchanged ..."', '`// ... existing code ...`',
    '/** ... existing code ... */', '<p>// ... rest of the code</p>', '// Arguments omitted here use the defaults of the other class');
});

test('deferred', () => {
  flags('deferred', 'src/a.js', '// TODO: implement error handling', '// Implement this later', '// Your logic goes here', '// not implemented yet', '// TODO: add real authentication',
    '// implementation goes here', '// TODO: реализовать проверку', '// Реализуем это позже', '// Здесь будет логика отправки');
  accepts('src/a.js', '// TODO: rename when v2 ships', '// Implements the later stages of the pipeline', '// Servers have not implemented this header', '// TODO: implement this better',
    '// see you later', '// the actual code point', '// add the item later than the others so that it wins');
});

test('simplified and placeholder-return', () => {
  flags('simplified', 'src/a.js', '// In a real application, you would call the API', '// In production, this should use Redis', '// for demo purposes only', '// Simulate API call',
    '// just a mock implementation', '// В реальном приложении тут будет запрос', '// временно возвращаем заглушку');
  flags('placeholder-return', 'src/a.js', 'return true; // placeholder', '// hardcoded for now\nreturn { ok: 1 };', 'return []; // заглушка');
  flags('placeholder-return', 'src/a.py', 'def f():\n    # mock response\n    return {"a": 1}');
  accepts('src/a.js', '// Works the same in production and in development', '// The placeholder is shown when empty\nreturn text;', 'return true; // the user is an admin',
    '// Simulates a click for screen readers', 'return 1; // the no-placeholder pattern', '// In a production system the clock never goes back');
});

test('not-implemented', () => {
  flags('not-implemented', 'src/a.js', 'function f() {\n  throw new Error("Not implemented");\n}', 'const f = () => { throw new Error("TODO: write this") }', 'class A { b() { throw new Error("Method not implemented.") } }');
  flags('not-implemented', 'src/a.py', 'def f(a,\n      b):\n    """Doc."""\n    raise NotImplementedError', 'class A(B):\n    def f(self):\n        raise NotImplementedError("not written yet, not implemented yet")');
  flags('not-implemented', 'src/A.cs', 'class A { void F() { throw new NotImplementedException(); } }', 'class A { int F() => throw new System.NotImplementedException("x"); }');
  flags('not-implemented', 'src/a.rs', 'fn a() { todo!() }');
  flags('not-implemented', 'src/a.go', 'func a() {\n\tpanic("not implemented")\n}');
  flags('not-implemented', 'src/A.java', 'class A { void a() { throw new UnsupportedOperationException("Not supported yet."); } }');
  accepts('src/a.js', 'function f(x) {\n  if (x) return 1;\n  throw new Error("Not implemented for x");\n}', 'function f() { throw new Error("Must be overridden") }', 'const s = "throw new Error(\'Not implemented\')"');
  accepts('src/a.py', 'class A:\n    def f(self):\n        raise NotImplementedError', '@overload\ndef f(a):\n    raise NotImplementedError', 'def f(a):\n    if a: return 1\n    raise NotImplementedError',
    'def f():\n    raise NotImplementedError("use g() instead")', 'x = 1\nraise NotImplementedError');
  accepts('src/A.cs', 'class C { public object ConvertBack(object v, Type t) => throw new NotImplementedException(); }', 'class A { void F() { throw new NotSupportedException(); } }');
  accepts('src/a.swift', 'required init?(coder: NSCoder) { fatalError("init(coder:) has not been implemented") }');
});

test('placeholder-value', () => {
  flags('placeholder-value', 'src/a.js', 'const key = "your-api-key"', "key = 'YOUR_API_KEY_HERE'", 'fetch("https://api.example.com/v1/users")', 'x("<your-token>")', 'const p = "changeme"', 'k = "sk-xxxxxxxxxxxx"');
  accepts('src/a.js', 'if (key === "your-api-key") throw e', 'if ("changeme" === key) throw e', '<input placeholder="your-email-here" />', 'new URL(path, "http://example.com")', 'const label = "Enter your password"',
    '["YOUR_API_KEY"].includes(key)', 'const text = "See https://example.com for more"', 'x = "https://example.community/a"', '// "your-api-key"', 'const o = { example: "https://example.com" }', 'x = /changeme/');
  accepts('src/a.py', 'p.add_argument("--url", help="https://example.com")');
});

test('mock-data', () => {
  flags('mock-data', 'src/a.ts', 'const mockUsers: User[] = [{ id: 1 }]', 'export const fakeData = { a: 1 };', 'const s = "Lorem ipsum dolor sit amet"');
  flags('mock-data', 'src/a.jsx', 'x = <p>Lorem ipsum dolor sit amet</p>');
  flags('mock-data', 'src/a.py', 'MOCK_RESPONSE = {"a": 1}', 'dummy_items = ["a"]');
  accepts('src/a.ts', 'const mockUsers = await load()', 'const users = [{ id: 1 }]', 'const mocker = {}', 'import { mockUsers } from "./x"', 'const dummyNode = {}', '// lorem ipsum dolor', 'x = /lorem ipsum dolor/i');
});

test('empty-catch', () => {
  flags('empty-catch', 'src/a.js', 'try { a() } catch (e) {}', 'try { a() } catch {\n}', 'a().catch(() => {})');
  flags('empty-catch', 'src/a.py', 'try:\n    a()\nexcept Exception as e:\n    pass', 'try:\n    a()\nexcept:\n    pass');
  flags('empty-catch', 'src/A.cs', 'class A { void F() { try { a(); } catch (Exception) { } } }', 'class A { void F() { try { a(); } catch { } } }');
  flags('empty-catch', 'src/a.go', 'func a() { if err != nil {\n} }');
  accepts('src/a.js', 'try { a() } catch { /* the file may be gone */ }', '// optional cache\ntry { a() } catch {}', 'try { a() } catch (ignored) {}', 'try { a() } catch (e) { log(e) }', 'a().catch(() => {}); // fire and forget', '"catch (e) {}"');
  accepts('src/a.py', 'try:\n    import x\nexcept ImportError:\n    pass', 'try:\n    a()\nexcept Exception:\n    pass  # best effort', 'try:\n    a()\nexcept Exception:\n    log()\n    pass');
  accepts('src/A.java', 'class A { void f() { try { a(); } catch (NumberFormatException e) { } } }');
});

test('commented-code', () => {
  flags('commented-code', 'src/a.js', 'a();\n// const x = load(1);\n// if (x) {\n//   save(x);\n// }\nb();', '/*\nfunction old(a) {\n  return a + 1;\n}\nold(2);\n*/');
  flags('commented-code', 'src/a.py', '# def old(self):\n#     x = self.load(1)\n#     if x == 2:\n#         return None');
  accepts('src/a.js', '// This function loads the data.\n// It then saves the result;\n// callers must not rely on the order.\n// See parse() for details.',
    '// Example:\n// const x = load(1);\n// if (x) {\n//   save(x);\n// }', '// const x = 1;\n// y();', '/**\n * const x = load(1);\n * if (x) {\n *   save(x);\n * }\n */',
    'const a = 1; // a = 1;\nconst b = 1; // b = 1;\nconst c = 1; // c = 1;\nconst d = 1; // d = 1;');
});

test('disabled-lint', () => {
  flags('disabled-lint', 'src/a.ts', '/* eslint-disable */', '// @ts-nocheck', 'x() // eslint-disable-line', '// @ts-ignore\nfoo()');
  flags('disabled-lint', 'src/a.py', 'import x  # noqa', 'x = 1  # type: ignore');
  flags('disabled-lint', 'src/A.cs', '#pragma warning disable\nclass A {}');
  accepts('src/a.ts', '// eslint-disable-next-line no-console', '// @ts-ignore: the types are wrong in v3', '// the types of v3 are wrong\n// @ts-ignore\nfoo()', '// @ts-expect-error', '/* eslint-disable no-console -- a CLI */');
  accepts('src/a.py', 'import x  # noqa: F401', 'x = 1  # type: ignore[attr-defined]');
  accepts('src/A.cs', '#pragma warning disable CS0618\nclass A {}');
});

test('tests and examples only report missing code', () => {
  const text = 'const mockUsers = [1];\nfetch("https://example.com/");\ntry { a() } catch {}\n// ... existing code ...\n// for demo purposes only';
  for (const path of ['test/a.js', 'src/a.test.ts', 'src/__mocks__/a.js', 'examples/a.js', 'tests/test_a.py'.replace('.py', '.js'), 'src\\fixtures\\a.js']) assert.deepEqual(rules(text, path), ['elided-code'], path);
  assert.equal(rules(text, 'src/contest/a.js').length, 5);
  assert.deepEqual(['src/latest/a.js', 'src/attest.js', 'src/testimonials.js', 'AuthTests.cs', 'conftest.py'].map(isTestPath), [false, false, false, true, true]);
});

test('ignore comments, generated files, line numbers', () => {
  accepts('src/a.js', 'try { a() } catch {} // lazyscan: ignore', '// lazyscan: ignore empty-catch\ntry { a() } catch {}', '// lazyscan: ignore-file\n\n// ... existing code ...', '// Code generated by x. DO NOT EDIT.\ntry { a() } catch {}');
  assert.deepEqual(rules('// lazyscan: ignore mock-data\nfetch("https://example.com/")'), ['placeholder-value']);
  assert.deepEqual(rules('const s = "lazyscan: ignore-file"\nconst p = "changeme"'), ['placeholder-value']);
  const [finding] = scanText('\uFEFFa()\r\n\r\n  // ... existing code ...\r\n', 'a.js');
  assert.deepEqual([finding.line, finding.endLine, finding.excerpt], [3, 3, '// ... existing code ...']);
});

test('no rule is slow on hostile input', () => {
  const start = performance.now();
  for (const unit of ['def f(\n    a,\n', '    raise NotImplementedError\n', 'catch (', 'const mockData ', '// ... rest of the ', '# x = 1\n', 'throw new Error(', '"your-', 'if err != nil {', 'catch (e) { ']) {
    for (const path of ['a.js', 'a.py', 'a.go', 'a.cs']) scanText(unit.repeat(3000), path);
  }
  assert.ok(performance.now() - start < 8000, `${Math.round(performance.now() - start)} ms`);
});

test('text inside a heredoc is not a comment, comments around it are', () => {
  accepts('src/a.sh', 'cat > app.py <<EOF\n# TODO: implement this later\nEOF\n');
  assert.deepEqual(scanText("cat > app.py <<EOF\n# don't\nEOF\n# TODO: implement this later\n", 'src/a.sh').map((f) => [f.rule, f.line]), [['deferred', 4]]);
  flags('deferred', 'src/a.sh', "echo 'x\\'\n# TODO: implement this later\necho 'y'\n");
  accepts('src/a.scss', 'a { b: url(http://x.y/not implemented yet) }');
});
