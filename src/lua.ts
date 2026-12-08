// A Lua 5.4 dialect interpreter written in TypeScript. Differences from PUC Lua 5.4.8 are listed in docs/LUA.md.
export class LuaTable {
  hash = new Map<any, any>(); arr: any[] = []; meta: LuaTable | null = null; id = ++tid;
  get(k: any): any { if (typeof k === 'number' && k >= 1 && k <= this.arr.length && Number.isInteger(k)) return this.arr[k - 1]; return this.hash.get(k); }
  set(k: any, v: any) {
    if (typeof k === 'number' && Number.isInteger(k)) {
      const n = this.arr.length;
      if (k >= 1 && k <= n) { this.arr[k - 1] = v; if (v === undefined && k === n) while (this.arr.length && this.arr[this.arr.length - 1] === undefined) this.arr.pop(); return; }
      if (k === n + 1) { if (v === undefined) { this.hash.delete(k); return; } this.arr.push(v); this.hash.delete(k); while (this.hash.has(this.arr.length + 1)) { const nk = this.arr.length + 1; this.arr.push(this.hash.get(nk)); this.hash.delete(nk); } return; }
    }
    if (v === undefined) this.hash.delete(k); else this.hash.set(k, v);
  }
  keys(): any[] { const o: any[] = []; this.arr.forEach((v, i) => { if (v !== undefined) o.push(i + 1); }); for (const k of this.hash.keys()) o.push(k); return o; }
}
let tid = 0;
export class Multi { constructor(public v: any[]) {} }
export class LuaError extends Error { constructor(public value: any) { super(typeof value === 'string' ? value : 'lua error'); } }
type Node = any;
class Closure { constructor(public f: Node, public sc: Scope) {} }
class Ref { constructor(public v: any) {} }
class Scope { vars = new Map<string, Ref>(); va: any[] = []; constructor(public p: Scope | null) {}
  find(n: string): Ref | undefined { for (let s: Scope | null = this; s; s = s.p) { const r = s.vars.get(n); if (r) return r; } return undefined; } }
class Ret { constructor(public v: any[]) {} }
const BRK = { brk: 1 };
type Tok = { t: string; v: any; line: number };
const KW = new Set('and break do else elseif end false for function goto if in local nil not or repeat return then true until while'.split(' '));

export const typeName = (v: any) => v === undefined ? 'nil' : typeof v === 'boolean' ? 'boolean' : typeof v === 'number' ? 'number' : typeof v === 'string' ? 'string' : v instanceof LuaTable ? 'table' : 'function';
export function numStr(n: number): string {
  if (Number.isInteger(n)) return Math.abs(n) < 1e15 ? String(n) : n.toExponential().replace('e+', 'e+');
  if (n !== n) return 'nan'; if (n === Infinity) return 'inf'; if (n === -Infinity) return '-inf';
  return String(parseFloat(n.toPrecision(14)));
}
function lex(src: string, chunk: string): Tok[] {
  const out: Tok[] = []; let i = 0, line = 1; const err = (m: string): never => { throw new LuaError(`${chunk}:${line}: ${m}`); };
  const nl = (s: string) => { for (const c of s) if (c === '\n') line++; };
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; } if (/\s/.test(c)) { i++; continue; }
    if (c === '-' && src[i + 1] === '-') {
      i += 2; const m = /^\[(=*)\[/.exec(src.slice(i, i + 40));
      if (m) { const cl = ']' + m[1] + ']', e = src.indexOf(cl, i); if (e < 0) err('unfinished long comment'); nl(src.slice(i, e)); i = e + cl.length; } else while (i < src.length && src[i] !== '\n') i++;
      continue;
    }
    const lm = c === '[' ? /^\[(=*)\[/.exec(src.slice(i, i + 40)) : null;
    if (lm) { const cl = ']' + lm[1] + ']', s = i + lm[0].length, e = src.indexOf(cl, s); if (e < 0) err('unfinished long string'); let v = src.slice(s, e); if (v[0] === '\n') v = v.slice(1); out.push({ t: 'str', v, line }); nl(src.slice(s, e)); i = e + cl.length; continue; }
    if (/[A-Za-z_]/.test(c)) { const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i))![0]; out.push({ t: KW.has(m) ? 'kw' : 'name', v: m, line }); i += m.length; continue; }
    if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || ''))) {
      const rest = src.slice(i), h = /^0[xX]([0-9a-fA-F]*)(?:\.([0-9a-fA-F]*))?(?:[pP]([+-]?\d+))?/.exec(rest);
      if (h) { let v = parseInt(h[1] || '0', 16); if (h[2]) v += parseInt(h[2], 16) / Math.pow(16, h[2].length); if (h[3]) v *= Math.pow(2, +h[3]); out.push({ t: 'num', v, line }); i += h[0].length; }
      else { const d = /^\d*\.?\d*(?:[eE][+-]?\d+)?/.exec(rest)![0]; out.push({ t: 'num', v: parseFloat(d), line }); i += d.length; }
      continue;
    }
    if (c === '"' || c === "'") {
      let s = '', j = i + 1;
      for (;;) {
        const d = src[j]; if (d === undefined || d === '\n') err('unfinished string'); if (d === c) break;
        if (d === '\\') {
          const e = src[++j];
          if (e === 'n') s += '\n'; else if (e === 't') s += '\t'; else if (e === 'r') s += '\r'; else if (e === 'a') s += '\x07'; else if (e === 'b') s += '\b'; else if (e === 'f') s += '\f'; else if (e === 'v') s += '\v';
          else if (e === 'x') { s += String.fromCharCode(parseInt(src.substr(j + 1, 2), 16)); j += 2; }
          else if (e === 'u') { const m = /^\{([0-9a-fA-F]+)\}/.exec(src.slice(j + 1))!; s += String.fromCodePoint(parseInt(m[1], 16)); j += m[0].length; }
          else if (e === 'z') { while (/\s/.test(src[j + 1])) { if (src[j + 1] === '\n') line++; j++; } }
          else if (/\d/.test(e)) { const m = /^\d{1,3}/.exec(src.slice(j))!; s += String.fromCharCode(+m[0]); j += m[0].length - 1; }
          else if (e === '\n') { s += '\n'; line++; } else s += e;
          j++;
        } else { s += d; j++; }
      }
      out.push({ t: 'str', v: s, line }); i = j + 1; continue;
    }
    const op3 = src.substr(i, 3), op2 = src.substr(i, 2);
    if (op3 === '...') { out.push({ t: 'op', v: op3, line }); i += 3; } else if (['==', '~=', '<=', '>=', '//', '::', '<<', '>>', '..'].includes(op2)) { out.push({ t: 'op', v: op2, line }); i += 2; }
    else if ('+-*/%^#&~|<>=(){}[];:,.'.includes(c)) { out.push({ t: 'op', v: c, line }); i++; } else err(`unexpected symbol near '${c}'`);
  }
  out.push({ t: 'eof', v: '<eof>', line }); return out;
}
const BP: Record<string, [number, number]> = { or: [1, 1], and: [2, 2], '<': [3, 3], '>': [3, 3], '<=': [3, 3], '>=': [3, 3], '~=': [3, 3], '==': [3, 3], '|': [4, 4], '~': [5, 5], '&': [6, 6], '<<': [7, 7], '>>': [7, 7], '..': [9, 8], '+': [10, 10], '-': [10, 10], '*': [11, 11], '/': [11, 11], '//': [11, 11], '%': [11, 11], '^': [14, 13] };
class Parser {
  i = 0; constructor(public t: Tok[], public chunk: string) {}
  peek() { return this.t[this.i]; } next() { return this.t[this.i++]; }
  is(v: string) { const t = this.peek(); return (t.t === 'op' || t.t === 'kw') && t.v === v; }
  accept(v: string) { if (this.is(v)) { this.i++; return true; } return false; }
  fail(m: string): never { throw new LuaError(`${this.chunk}:${this.peek().line}: ${m}`); }
  expect(v: string) { if (!this.accept(v)) this.fail(`'${v}' expected near '${this.peek().v}'`); }
  name(): string { const t = this.next(); if (t.t !== 'name') { this.i--; this.fail(`<name> expected near '${t.v}'`); } return t.v; }
  node(k: string, o: any = {}): Node { return { k, line: this.t[Math.max(0, this.i - 1)].line, chunk: this.chunk, ...o }; }
  end() { const t = this.peek(); return t.t === 'eof' || (t.t === 'kw' && ['end', 'else', 'elseif', 'until'].includes(t.v)); }
  block(): Node[] {
    const out: Node[] = [];
    while (!this.end()) {
      if (this.is('return')) { this.i++; const e = this.end() || this.is(';') ? [] : this.exprs(); this.accept(';'); out.push(this.node('return', { e })); break; }
      const s = this.stmt(); if (s) out.push(s);
    }
    return out;
  }
  stmt(): Node | null {
    const t = this.peek();
    if (this.accept(';')) return null;
    if (t.t === 'kw') {
      this.i++;
      switch (t.v) {
        case 'if': { const arms: [Node, Node[]][] = []; let els: Node[] | null = null; const c = this.expr(); this.expect('then'); arms.push([c, this.block()]);
          for (;;) { if (this.accept('elseif')) { const c2 = this.expr(); this.expect('then'); arms.push([c2, this.block()]); } else if (this.accept('else')) { els = this.block(); this.expect('end'); break; } else { this.expect('end'); break; } }
          return this.node('if', { arms, els }); }
        case 'while': { const c = this.expr(); this.expect('do'); const b = this.block(); this.expect('end'); return this.node('while', { c, b }); }
        case 'do': { const b = this.block(); this.expect('end'); return this.node('do', { b }); }
        case 'repeat': { const b = this.block(); this.expect('until'); return this.node('repeat', { b, c: this.expr() }); }
        case 'for': {
          const n1 = this.name();
          if (this.accept('=')) { const a = this.expr(); this.expect(','); const b = this.expr(); const c = this.accept(',') ? this.expr() : null; this.expect('do'); const body = this.block(); this.expect('end'); return this.node('nfor', { n: n1, a, b, c, body }); }
          const names = [n1]; while (this.accept(',')) names.push(this.name()); this.expect('in'); const e = this.exprs(); this.expect('do'); const body = this.block(); this.expect('end'); return this.node('gfor', { names, e, body });
        }
        case 'function': { let target = this.node('name', { n: this.name() }), nm = target.n; let self = false;
          while (this.is('.') || this.is(':')) { const m = this.next().v === ':'; const key = this.name(); nm += (m ? ':' : '.') + key; target = this.node('index', { o: target, key: this.node('str', { v: key }) }); if (m) { self = true; break; } }
          const f = this.funcBody(self, nm); return this.node('assign', { targets: [target], e: [f] }); }
        case 'local': {
          if (this.accept('function')) { const n = this.name(); return this.node('localfn', { n, f: this.funcBody(false, n) }); }
          const names = [this.name()]; if (this.accept('<')) { this.name(); this.expect('>'); }
          while (this.accept(',')) { names.push(this.name()); if (this.accept('<')) { this.name(); this.expect('>'); } }
          return this.node('local', { names, e: this.accept('=') ? this.exprs() : [] });
        }
        case 'break': return this.node('break');
        case 'goto': this.fail('goto is not supported in NoTi Lua');
      }
      this.i--; this.fail(`unexpected symbol near '${t.v}'`);
    }
    if (this.is('::')) this.fail('labels are not supported in NoTi Lua');
    const e = this.suffixed();
    if (this.is('=') || this.is(',')) {
      const targets = [e]; while (this.accept(',')) targets.push(this.suffixed()); this.expect('=');
      for (const x of targets) if (x.k !== 'name' && x.k !== 'index') this.fail('syntax error near assignment');
      return this.node('assign', { targets, e: this.exprs() });
    }
    if (e.k !== 'call' && e.k !== 'mcall') this.fail(`syntax error near '${this.peek().v}'`);
    return this.node('exprstat', { e });
  }
  funcBody(self: boolean, name: string): Node {
    this.expect('('); const params: string[] = self ? ['self'] : []; let va = false;
    if (!this.is(')')) do { if (this.accept('...')) { va = true; break; } params.push(this.name()); } while (this.accept(','));
    this.expect(')'); const body = this.block(); this.expect('end'); return this.node('func', { params, va, body, name });
  }
  exprs(): Node[] { const l = [this.expr()]; while (this.accept(',')) l.push(this.expr()); return l; }
  expr(limit = 0): Node {
    let l: Node; const t = this.peek();
    if ((t.t === 'kw' && t.v === 'not') || (t.t === 'op' && ['-', '#', '~'].includes(t.v))) { this.i++; l = this.node('un', { op: t.v, a: this.expr(12) }); } else l = this.simple();
    for (;;) {
      const o = this.peek(); const bp = (o.t === 'op' || o.t === 'kw') ? BP[o.v] : undefined;
      if (!bp || bp[0] <= limit) break;
      this.i++; const r = this.expr(bp[1]);
      l = o.v === 'and' || o.v === 'or' ? this.node(o.v, { a: l, b: r }) : this.node('bin', { op: o.v, a: l, b: r });
    }
    return l;
  }
  simple(): Node {
    const t = this.peek();
    switch (t.t) {
      case 'num': this.i++; return this.node('num', { v: t.v });
      case 'str': this.i++; return this.node('str', { v: t.v });
    }
    if (t.t === 'kw') {
      if (t.v === 'nil') { this.i++; return this.node('nil'); } if (t.v === 'true') { this.i++; return this.node('true'); } if (t.v === 'false') { this.i++; return this.node('false'); }
      if (t.v === 'function') { this.i++; return this.funcBody(false, 'anonymous'); }
    }
    if (this.accept('...')) return this.node('vararg');
    if (this.is('{')) return this.table();
    return this.suffixed();
  }
  table(): Node {
    this.expect('{'); const f: any[] = [];
    while (!this.is('}')) {
      if (this.is('[')) { this.i++; const k = this.expr(); this.expect(']'); this.expect('='); f.push({ k, v: this.expr() }); }
      else if (this.peek().t === 'name' && this.t[this.i + 1].v === '=' && this.t[this.i + 1].t === 'op') { const n = this.next().v; this.i++; f.push({ k: this.node('str', { v: n }), v: this.expr() }); }
      else f.push({ v: this.expr() });
      if (!this.accept(',') && !this.accept(';')) break;
    }
    this.expect('}'); return this.node('table', { f });
  }
  suffixed(): Node {
    let e: Node; const t = this.peek();
    if (t.t === 'name') { this.i++; e = this.node('name', { n: t.v }); } else if (this.accept('(')) { const x = this.expr(); this.expect(')'); e = this.node('paren', { a: x }); } else this.fail(`unexpected symbol near '${t.v}'`);
    for (;;) {
      if (this.accept('.')) e = this.node('index', { o: e, key: this.node('str', { v: this.name() }) });
      else if (this.accept('[')) { const k = this.expr(); this.expect(']'); e = this.node('index', { o: e, key: k }); }
      else if (this.accept(':')) { const m = this.name(); e = this.node('mcall', { o: e, m, args: this.args() }); }
      else if (this.is('(') || this.is('{') || this.peek().t === 'str') e = this.node('call', { f: e, args: this.args() });
      else return e;
    }
  }
  args(): Node[] {
    const t = this.peek(); if (t.t === 'str') { this.i++; return [this.node('str', { v: t.v })]; } if (this.is('{')) return [this.table()];
    this.expect('('); if (this.accept(')')) return []; const a = this.exprs(); this.expect(')'); return a;
  }
}

export class Lua {
  G = new LuaTable(); pos: Node = null; depth = 0; strLib = new LuaTable();
  constructor(public out: (s: string, level?: string) => void = console.log) { installStd(this); }
  load(src: string, chunk = 'chunk'): Closure {
    const p = new Parser(lex(src, chunk), chunk); const body = p.block(); if (p.peek().t !== 'eof') p.fail(`'<eof>' expected near '${p.peek().v}'`);
    return new Closure({ params: [], va: true, body, name: 'main chunk' }, new Scope(null));
  }
  err(m: string): LuaError { const p = this.pos; return new LuaError(p ? `${p.chunk}:${p.line}: ${m}` : m); }
  table(o: Record<string, any> = {}): LuaTable { const t = new LuaTable(); for (const k in o) t.set(k, o[k]); return t; }
  meta(v: any, e: string): any { const m = v instanceof LuaTable ? v.meta : typeof v === 'string' ? this.strMeta : null; return m ? m.get(e) : undefined; }
  strMeta: LuaTable = this.table({ __index: this.strLib });
  call(f: any, args: any[] = []): any[] {
    if (f instanceof Closure) return this.callC(f, args);
    if (typeof f === 'function') { const r = f(...args); return r instanceof Multi ? r.v : [r]; }
    const mm = this.meta(f, '__call'); if (mm !== undefined) return this.call(mm, [f, ...args]);
    throw this.err(`attempt to call a ${typeName(f)} value`);
  }
  call1(f: any, ...a: any[]): any { return this.call(f, a)[0]; }
  callC(c: Closure, args: any[]): any[] {
    if (++this.depth > 160) { this.depth = 0; throw this.err('stack overflow'); }
    try {
      const sc = new Scope(c.sc), f = c.f; for (let i = 0; i < f.params.length; i++) sc.vars.set(f.params[i], new Ref(args[i])); if (f.va) sc.va = args.slice(f.params.length);
      const r = this.block(f.body, sc); return r instanceof Ret ? r.v : [];
    } finally { if (this.depth > 0) this.depth--; }
  }
  block(b: Node[], sc: Scope): any { for (const s of b) { const r = this.exec(s, sc); if (r !== undefined) return r; } return undefined; }
  exec(s: Node, sc: Scope): any {
    this.pos = s;
    switch (s.k) {
      case 'exprstat': this.multi(s.e, sc); return;
      case 'local': { const v = this.list(s.e, sc); s.names.forEach((n: string, i: number) => sc.vars.set(n, new Ref(v[i]))); return; }
      case 'localfn': { const r = new Ref(undefined); sc.vars.set(s.n, r); r.v = new Closure(s.f, sc); return; }
      case 'assign': {
        const t = s.targets, targets = t.map((x: Node) => x.k === 'index' ? [this.ev(x.o, sc), this.ev(x.key, sc)] : null), v = this.list(s.e, sc);
        t.forEach((x: Node, i: number) => { if (x.k === 'name') this.setName(x.n, v[i], sc); else this.setIndex(targets[i]![0], targets[i]![1], v[i]); }); return;
      }
      case 'return': { if (s.e.length === 1 && (s.e[0].k === 'call' || s.e[0].k === 'mcall')) return new Ret(this.multi(s.e[0], sc)); return new Ret(this.list(s.e, sc)); }
      case 'if': { for (const [c, b] of s.arms) if (this.truthy(this.ev(c, sc))) return this.block(b, new Scope(sc)); if (s.els) return this.block(s.els, new Scope(sc)); return; }
      case 'while': { while (this.truthy(this.ev(s.c, sc))) { const r = this.block(s.b, new Scope(sc)); if (r === BRK) break; if (r !== undefined) return r; } return; }
      case 'repeat': { for (;;) { const inner = new Scope(sc), r = this.block(s.b, inner); if (r === BRK) break; if (r !== undefined) return r; if (this.truthy(this.ev(s.c, inner))) break; } return; }
      case 'do': return this.block(s.b, new Scope(sc));
      case 'break': return BRK;
      case 'nfor': {
        const a = this.num(this.ev(s.a, sc), 'for initial'), b = this.num(this.ev(s.b, sc), 'for limit'), st = s.c ? this.num(this.ev(s.c, sc), 'for step') : 1;
        if (st === 0) throw this.err("'for' step is zero");
        for (let i = a; st > 0 ? i <= b : i >= b; i += st) { const inner = new Scope(sc); inner.vars.set(s.n, new Ref(i)); const r = this.block(s.body, inner); if (r === BRK) break; if (r !== undefined) return r; }
        return;
      }
      case 'gfor': {
        const [f, st, ctl0] = this.list(s.e, sc); let ctl = ctl0;
        for (;;) {
          const vals = this.call(f, [st, ctl]); if (vals[0] === undefined) break; ctl = vals[0];
          const inner = new Scope(sc); s.names.forEach((n: string, i: number) => inner.vars.set(n, new Ref(vals[i])));
          const r = this.block(s.body, inner); if (r === BRK) break; if (r !== undefined) return r;
        }
        return;
      }
    }
    throw this.err('bad statement ' + s.k);
  }
  truthy(v: any) { return v !== undefined && v !== false; }
  setName(n: string, v: any, sc: Scope) { const r = sc.find(n); if (r) r.v = v; else this.G.set(n, v); }
  list(nodes: Node[], sc: Scope): any[] {
    const out: any[] = [];
    nodes.forEach((n, i) => { if (i === nodes.length - 1 && (n.k === 'call' || n.k === 'mcall' || n.k === 'vararg')) out.push(...this.multi(n, sc)); else out.push(this.ev(n, sc)); });
    return out;
  }
  multi(n: Node, sc: Scope): any[] {
    if (n.k === 'vararg') { let s: Scope | null = sc; while (s && !s.va.length && s.p) s = s.p; return s ? s.va : []; }
    if (n.k === 'call') { const f = this.ev(n.f, sc), a = this.list(n.args, sc); this.pos = n; return this.call(f, a); }
    if (n.k === 'mcall') { const o = this.ev(n.o, sc), f = this.index(o, n.m), a = this.list(n.args, sc); this.pos = n; if (f === undefined) throw this.err(`attempt to call a nil value (method '${n.m}')`); return this.call(f, [o, ...a]); }
    return [this.ev(n, sc)];
  }
  ev(n: Node, sc: Scope): any {
    switch (n.k) {
      case 'num': case 'str': return n.v; case 'nil': return undefined; case 'true': return true; case 'false': return false;
      case 'name': { const r = sc.find(n.n); return r ? r.v : this.G.get(n.n); }
      case 'index': { this.pos = n; return this.index(this.ev(n.o, sc), this.ev(n.key, sc)); }
      case 'call': case 'mcall': case 'vararg': return this.multi(n, sc)[0];
      case 'paren': return this.ev(n.a, sc);
      case 'func': return new Closure(n, sc);
      case 'and': { const a = this.ev(n.a, sc); return this.truthy(a) ? this.ev(n.b, sc) : a; }
      case 'or': { const a = this.ev(n.a, sc); return this.truthy(a) ? a : this.ev(n.b, sc); }
      case 'un': return this.unary(n, this.ev(n.a, sc));
      case 'bin': { const a = this.ev(n.a, sc), b = this.ev(n.b, sc); this.pos = n; return this.binary(n.op, a, b); }
      case 'table': {
        const t = new LuaTable(); let idx = 1;
        n.f.forEach((f: any, i: number) => {
          if (f.k) t.set(this.ev(f.k, sc), this.ev(f.v, sc));
          else if (i === n.f.length - 1 && (f.v.k === 'call' || f.v.k === 'mcall' || f.v.k === 'vararg')) for (const v of this.multi(f.v, sc)) t.set(idx++, v);
          else t.set(idx++, this.ev(f.v, sc));
        });
        return t;
      }
    }
    throw this.err('bad expression ' + n.k);
  }
  index(o: any, k: any): any {
    if (o instanceof LuaTable) {
      const v = o.get(k); if (v !== undefined || !o.meta) return v;
      const h = o.meta.get('__index'); if (h === undefined) return undefined;
      return typeof h === 'function' || h instanceof Closure ? this.call1(h, o, k) : this.index(h, k);
    }
    if (typeof o === 'string') return this.strLib.get(k);
    throw this.err(`attempt to index a ${typeName(o)} value${k !== undefined && typeof k === 'string' ? ` (field '${k}')` : ''}`);
  }
  setIndex(o: any, k: any, v: any) {
    if (!(o instanceof LuaTable)) throw this.err(`attempt to index a ${typeName(o)} value`);
    if (k === undefined) throw this.err('index is nil');
    if (o.meta && o.get(k) === undefined) { const h = o.meta.get('__newindex'); if (h !== undefined) { if (typeof h === 'function' || h instanceof Closure) this.call(h, [o, k, v]); else this.setIndex(h, k, v); return; } }
    o.set(k, v);
  }
  num(v: any, what = 'operand'): number {
    if (typeof v === 'number') return v;
    if (typeof v === 'string') { const n = toNumber(v); if (n !== undefined) return n; }
    throw this.err(`'${what}' must be a number`);
  }
  unary(n: Node, v: any): any {
    switch (n.op) {
      case 'not': return !this.truthy(v);
      case '-': { if (typeof v === 'number') return -v; const m = this.meta(v, '__unm'); if (m !== undefined) return this.call1(m, v, v); const x = typeof v === 'string' ? toNumber(v) : undefined; if (x !== undefined) return -x; throw this.err(`attempt to perform arithmetic on a ${typeName(v)} value`); }
      case '#': { if (typeof v === 'string') return v.length; const m = this.meta(v, '__len'); if (m !== undefined) return this.call1(m, v); if (v instanceof LuaTable) return v.arr.length; throw this.err(`attempt to get length of a ${typeName(v)} value`); }
      case '~': return Number(BigInt.asIntN(64, ~BigInt(this.int(v))));
    }
  }
  int(v: any): number { const n = this.num(v); if (!Number.isInteger(n)) throw this.err('number has no integer representation'); return n; }
  binary(op: string, a: any, b: any): any {
    if (typeof a === 'number' && typeof b === 'number') {
      switch (op) { case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return a / b; case '^': return Math.pow(a, b);
        case '%': if (b === 0 && Number.isInteger(a) && Number.isInteger(b)) throw this.err("attempt to perform 'n%%0'"); return b === Infinity ? (a >= 0 ? a : b) : a - Math.floor(a / b) * b;
        case '//': if (b === 0 && Number.isInteger(a)) throw this.err("attempt to perform 'n//0'"); return Math.floor(a / b);
        case '<': return a < b; case '<=': return a <= b; case '>': return a > b; case '>=': return a >= b; case '==': return a === b; case '~=': return a !== b; }
    }
    switch (op) {
      case '==': return this.eq(a, b); case '~=': return !this.eq(a, b);
      case '..': { if ((typeof a === 'string' || typeof a === 'number') && (typeof b === 'string' || typeof b === 'number')) return this.tostr(a) + this.tostr(b);
        const m = this.meta(a, '__concat') ?? this.meta(b, '__concat'); if (m !== undefined) return this.call1(m, a, b); throw this.err(`attempt to concatenate a ${typeName(typeof a === 'string' || typeof a === 'number' ? b : a)} value`); }
      case '<': case '<=': case '>': case '>=': {
        if (typeof a === 'string' && typeof b === 'string') return op === '<' ? a < b : op === '<=' ? a <= b : op === '>' ? a > b : a >= b;
        const sw = op === '>' || op === '>=', x = sw ? b : a, y = sw ? a : b, e = op === '<' || op === '>' ? '__lt' : '__le', m = this.meta(x, e) ?? this.meta(y, e);
        if (m !== undefined) return this.truthy(this.call1(m, x, y));
        throw this.err(`attempt to compare ${typeName(a) === typeName(b) ? 'two ' + typeName(a) + ' values' : typeName(a) + ' with ' + typeName(b)}`);
      }
      case '&': case '|': case '~': case '<<': case '>>': {
        const x = BigInt(this.int(a)), y = BigInt(this.int(b)); let r: bigint;
        if (op === '&') r = x & y; else if (op === '|') r = x | y; else if (op === '~') r = x ^ y; else if (op === '<<') r = y >= 0n ? x << y : BigInt.asUintN(64, x) >> -y; else r = y >= 0n ? BigInt.asUintN(64, x) >> y : x << -y;
        return Number(BigInt.asIntN(64, r));
      }
    }
    const ev: Record<string, string> = { '+': '__add', '-': '__sub', '*': '__mul', '/': '__div', '%': '__mod', '^': '__pow', '//': '__idiv' };
    const m = this.meta(a, ev[op]) ?? this.meta(b, ev[op]); if (m !== undefined) return this.call1(m, a, b);
    const x = typeof a === 'string' ? toNumber(a) : a, y = typeof b === 'string' ? toNumber(b) : b;
    if (typeof x === 'number' && typeof y === 'number') return this.binary(op, x, y);
    throw this.err(`attempt to perform arithmetic on a ${typeName(typeof x === 'number' ? b : a)} value`);
  }
  eq(a: any, b: any): boolean {
    if (a === b) return true;
    if (a instanceof LuaTable && b instanceof LuaTable) { const m = this.meta(a, '__eq') ?? this.meta(b, '__eq'); if (m !== undefined) return this.truthy(this.call1(m, a, b)); }
    return false;
  }
  tostr(v: any): string {
    if (typeof v === 'string') return v; if (typeof v === 'number') return numStr(v); if (v === undefined) return 'nil'; if (typeof v === 'boolean') return String(v);
    const m = this.meta(v, '__tostring'); if (m !== undefined) return this.tostr(this.call1(m, v));
    return v instanceof LuaTable ? 'table: 0x' + (0x55550000 + v.id * 32).toString(16) : 'function: 0x' + (0x56560000 + (fid(v) * 32)).toString(16);
  }
}
const fids = new WeakMap<object, number>(); let fcount = 0; const fid = (f: object) => { if (!fids.has(f)) fids.set(f, ++fcount); return fids.get(f)!; };
export function toNumber(s: string, base = 10): number | undefined {
  s = s.trim(); if (base !== 10) { const n = parseInt(s, base); return Number.isNaN(n) ? undefined : n; }
  if (/^[+-]?0[xX][0-9a-fA-F]+$/.test(s)) return parseInt(s, 16);
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return parseFloat(s); return undefined;
}
function setPat(c: string): string {
  switch (c) { case 'a': return 'A-Za-z'; case 'd': return '0-9'; case 'l': return 'a-z'; case 's': return '\\s'; case 'u': return 'A-Z'; case 'w': return 'A-Za-z0-9'; case 'x': return 'A-Fa-f0-9'; case 'p': return '!-\\/:-@\\[-`{-~'; case 'c': return '\\x00-\\x1f\\x7f'; }
  return '';
}
export function luaPattern(p: string, lua: Lua): RegExp {
  let out = '', i = 0; if (p[0] === '^') { out = '^'; i = 1; }
  const esc = (c: string) => /[\\^$.*+?()[\]{}|\/]/.test(c) ? '\\' + c : c;
  while (i < p.length) {
    const c = p[i++]; let atom = '', quant = true;
    if (c === '%') { const d = p[i++]; if (d === 'b' || d === 'f') throw lua.err('patterns %b and %f are not supported'); const s = setPat(d.toLowerCase()); atom = s ? (d === d.toLowerCase() ? `[${s}]` : `[^${s}]`) : /\d/.test(d) ? '\\' + d : esc(d); }
    else if (c === '[') {
      let s = '['; if (p[i] === '^') { s += '^'; i++; } let first = true;
      while (i < p.length && (p[i] !== ']' || first)) { const d = p[i++]; first = false; if (d === '%') { const e = p[i++], x = setPat(e.toLowerCase()); s += x ? (e === e.toLowerCase() ? x : e === 'd' ? '\\D' : e === 's' ? '\\S' : '\\W') : esc(e); } else if (d === '\\' || d === '[' || d === ']') s += '\\' + d; else s += d; }
      i++; atom = s + ']';
    }
    else if (c === '.') atom = '[\\s\\S]'; else if (c === '(' || c === ')') { out += c; continue; }
    else if (c === '$' && i === p.length) { out += '$'; continue; } else atom = esc(c);
    const q = p[i]; if (quant && (q === '*' || q === '+' || q === '?')) { atom += q; i++; } else if (q === '-') { atom += '*?'; i++; }
    out += atom;
  }
  return new RegExp(out, 'g');
}
function fmt(lua: Lua, f: string, args: any[]): string {
  let ai = 0;
  return f.replace(/%([-+ #0]*)(\d+)?(?:\.(\d+))?([a-zA-Z%])/g, (_m, flags: string, w: string, pr: string, c: string) => {
    if (c === '%') return '%'; const a = args[ai++]; let s: string; const prec = pr === undefined ? undefined : +pr;
    switch (c) {
      case 'd': case 'i': s = String(Math.trunc(lua.num(a))); if (flags.includes('+') && +s >= 0) s = '+' + s; break;
      case 'u': s = String(Math.trunc(lua.num(a))); break; case 'c': s = String.fromCharCode(lua.num(a)); break;
      case 'x': s = Math.trunc(lua.num(a)).toString(16); break; case 'X': s = Math.trunc(lua.num(a)).toString(16).toUpperCase(); break; case 'o': s = Math.trunc(lua.num(a)).toString(8); break;
      case 'f': case 'F': s = lua.num(a).toFixed(prec ?? 6); if (flags.includes('+') && +s >= 0) s = '+' + s; break;
      case 'e': case 'E': s = lua.num(a).toExponential(prec ?? 6).replace(/e([+-])(\d)$/, 'e$10$2'); if (c === 'E') s = s.toUpperCase(); break;
      case 'g': case 'G': s = numStr(parseFloat(lua.num(a).toPrecision(prec || 6))); break;
      case 's': s = lua.tostr(a); if (prec !== undefined) s = s.slice(0, prec); break;
      case 'q': s = '"' + String(a).replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n') + '"'; break;
      default: throw lua.err(`invalid conversion '%${c}' to 'format'`);
    }
    if (w && s.length < +w) s = flags.includes('-') ? s.padEnd(+w) : flags.includes('0') && 'diufFeEgGxXo'.includes(c) ? (s[0] === '-' || s[0] === '+' ? s[0] + s.slice(1).padStart(+w - 1, '0') : s.padStart(+w, '0')) : s.padStart(+w);
    return s;
  });
}
function installStd(L: Lua) {
  const G = L.G, T = L.table.bind(L), M = (...v: any[]) => new Multi(v);
  const arg = (a: any, n: number, f: string) => { if (a === undefined) throw L.err(`bad argument #${n} to '${f}' (value expected)`); return a; };
  G.set('_G', G); G.set('_VERSION', 'Lua 5.4');
  G.set('print', (...a: any[]) => { L.out(a.map((x) => L.tostr(x)).join('\t'), 'log'); });
  G.set('type', (v: any) => typeName(arg(v, 1, 'type')));
  G.set('tostring', (v: any) => L.tostr(v));
  G.set('tonumber', (v: any, b?: number) => typeof v === 'number' ? v : typeof v === 'string' ? toNumber(v, b ?? 10) : undefined);
  G.set('rawget', (t: LuaTable, k: any) => t.get(k)); G.set('rawset', (t: LuaTable, k: any, v: any) => { t.set(k, v); return t; });
  G.set('rawequal', (a: any, b: any) => a === b); G.set('rawlen', (v: any) => v instanceof LuaTable ? v.arr.length : String(v).length);
  G.set('setmetatable', (t: LuaTable, m: LuaTable | undefined) => { t.meta = m ?? null; return t; });
  G.set('getmetatable', (t: any) => { const m = t instanceof LuaTable ? t.meta : typeof t === 'string' ? L.strMeta : null; return m ? (m.get('__metatable') ?? m) : undefined; });
  G.set('assert', (v: any, m?: any, ...r: any[]) => { if (v === undefined || v === false) throw new LuaError(m ?? 'assertion failed!'); return M(v, m, ...r); });
  G.set('error', (m: any, lvl = 1) => { throw new LuaError(typeof m === 'string' && lvl > 0 && L.pos ? `${L.pos.chunk}:${L.pos.line}: ${m}` : m); });
  const prot = (f: any, a: any[], h?: any) => {
    const d = L.depth;
    try { return M(true, ...L.call(f, a)); } catch (e: any) {
      L.depth = d; const v = e instanceof LuaError ? e.value : e instanceof RangeError ? 'stack overflow' : String(e?.message ?? e);
      return h !== undefined ? M(false, ...L.call(h, [v])) : M(false, v);
    }
  };
  G.set('pcall', (f: any, ...a: any[]) => prot(f, a)); G.set('xpcall', (f: any, h: any, ...a: any[]) => prot(f, a, h));
  G.set('select', (n: any, ...a: any[]) => n === '#' ? a.length : M(...(n < 0 ? a.slice(n) : a.slice(n - 1))));
  G.set('next', (t: LuaTable, k?: any) => { const ks = t.keys(); const i = k === undefined ? 0 : ks.indexOf(k) + 1; return i < ks.length ? M(ks[i], t.get(ks[i])) : undefined; });
  G.set('pairs', (t: LuaTable) => {
    const mm = L.meta(t, '__pairs'); if (mm !== undefined) return M(...L.call(mm, [t]).slice(0, 3));
    if (!(t instanceof LuaTable)) throw L.err(`bad argument #1 to 'for iterator' (table expected, got ${typeName(t)})`);
    const ks = t.keys(); let i = 0;
    return M(() => { while (i < ks.length) { const k = ks[i++], v = t.get(k); if (v !== undefined) return M(k, v); } return undefined; }, t, undefined);
  });
  G.set('ipairs', (t: LuaTable) => { let i = 0; return M(() => { const v = L.index(t, ++i); return v === undefined ? undefined : M(i, v); }, t, 0); });
  const unpack = (t: LuaTable, i = 1, j?: number) => { const o: any[] = []; for (let k = i; k <= (j ?? t.arr.length); k++) o.push(t.get(k)); return new Multi(o); };
  G.set('unpack', unpack);
  const S = L.strLib;
  S.set('len', (s: string) => s.length); S.set('upper', (s: string) => s.toUpperCase()); S.set('lower', (s: string) => s.toLowerCase()); S.set('reverse', (s: string) => [...s].reverse().join(''));
  S.set('rep', (s: string, n: number, sep = '') => Array(Math.max(0, n)).fill(s).join(sep));
  const sidx = (i: number, n: number) => i < 0 ? Math.max(n + i + 1, 1) : i === 0 ? 1 : i;
  S.set('sub', (s: string, i = 1, j = -1) => { s = L.tostr(s); const a = sidx(i, s.length), b = j < 0 ? s.length + j + 1 : j; return s.slice(a - 1, b); });
  S.set('byte', (s: string, i = 1, j = i) => { const a = sidx(i, s.length), b = j < 0 ? s.length + j + 1 : j, o: number[] = []; for (let k = a; k <= b; k++) o.push(s.charCodeAt(k - 1)); return M(...o); });
  S.set('char', (...c: number[]) => String.fromCharCode(...c)); S.set('format', (f: string, ...a: any[]) => fmt(L, f, a));
  const caps = (m: RegExpExecArray) => m.length > 1 ? m.slice(1) : [m[0]];
  S.set('find', (s: string, p: string, init = 1, plain?: boolean) => {
    const st = sidx(init, s.length) - 1; if (plain || !/[\^$*+?.()[\]%-]/.test(p)) { const i = s.indexOf(p, st); return i < 0 ? undefined : M(i + 1, i + p.length); }
    const re = luaPattern(p, L); re.lastIndex = st; const m = re.exec(s); return m ? M(m.index + 1, m.index + m[0].length, ...(m.length > 1 ? m.slice(1) : [])) : undefined;
  });
  S.set('match', (s: string, p: string, init = 1) => { const re = luaPattern(p, L); re.lastIndex = sidx(init, s.length) - 1; const m = re.exec(s); return m ? M(...caps(m)) : undefined; });
  S.set('gmatch', (s: string, p: string) => { const re = luaPattern(p, L); return () => { const m = re.exec(s); if (!m) return undefined; if (m[0] === '') re.lastIndex++; return M(...caps(m)); }; });
  S.set('gsub', (s: string, p: string, r: any, maxN = Infinity) => {
    const re = luaPattern(p, L); let n = 0, o = '', last = 0, m: RegExpExecArray | null;
    while (n < maxN && (m = re.exec(s))) {
      n++; const c = caps(m); let rep: any;
      if (typeof r === 'string' || typeof r === 'number') rep = String(r).replace(/%(\d|%)/g, (_x, d) => d === '%' ? '%' : d === '0' ? m![0] : c[+d - 1] ?? '');
      else if (r instanceof LuaTable) rep = L.index(r, c[0]); else rep = L.call(r, c)[0];
      o += s.slice(last, m.index) + (rep === undefined || rep === false ? m[0] : L.tostr(rep)); last = m.index + m[0].length; if (m[0] === '') { re.lastIndex++; if (m.index < s.length) { o += s[m.index]; last = m.index + 1; } }
    }
    return M(o + s.slice(last), n);
  });
  G.set('string', S);
  const tb = T();
  tb.set('insert', (t: LuaTable, a: any, b?: any) => { if (b === undefined && arguments.length) { /* append */ } if (b === undefined) t.set(t.arr.length + 1, a); else { t.arr.splice(a - 1, 0, b); } });
  tb.set('remove', (t: LuaTable, i?: number) => { const n = t.arr.length; if (!n) return undefined; i = i ?? n; if (i < 1 || i > n) return undefined; return t.arr.splice(i - 1, 1)[0]; });
  tb.set('concat', (t: LuaTable, sep = '', i = 1, j = t.arr.length) => { const o: string[] = []; for (let k = i; k <= j; k++) o.push(L.tostr(t.get(k))); return o.join(sep); });
  tb.set('unpack', unpack); tb.set('pack', (...a: any[]) => { const t = T(); a.forEach((v, i) => t.set(i + 1, v)); t.set('n', a.length); return t; });
  tb.set('sort', (t: LuaTable, f?: any) => { t.arr.sort((a, b) => f ? (L.truthy(L.call1(f, a, b)) ? -1 : L.truthy(L.call1(f, b, a)) ? 1 : 0) : (L.binary('<', a, b) ? -1 : L.binary('<', b, a) ? 1 : 0)); });
  G.set('table', tb);
  const m = T({ pi: Math.PI, huge: Infinity, maxinteger: Number.MAX_SAFE_INTEGER, mininteger: Number.MIN_SAFE_INTEGER });
  for (const f of ['sqrt', 'sin', 'cos', 'tan', 'asin', 'acos', 'exp', 'abs']) m.set(f, (x: number) => (Math as any)[f](L.num(x)));
  m.set('floor', (x: number) => Math.floor(L.num(x))); m.set('ceil', (x: number) => Math.ceil(L.num(x)));
  m.set('atan', (y: number, x = 1) => Math.atan2(y, x)); m.set('log', (x: number, b?: number) => b ? Math.log(x) / Math.log(b) : Math.log(x));
  m.set('max', (...a: number[]) => Math.max(...a.map((x) => L.num(x)))); m.set('min', (...a: number[]) => Math.min(...a.map((x) => L.num(x))));
  m.set('fmod', (a: number, b: number) => a % b); m.set('tointeger', (x: any) => Number.isInteger(x) ? x : undefined);
  m.set('type', (x: any) => typeof x !== 'number' ? undefined : Number.isInteger(x) ? 'integer' : 'float');
  m.set('random', (a?: number, b?: number) => { const r = Math.random(); return a === undefined ? r : b === undefined ? 1 + Math.floor(r * a) : a + Math.floor(r * (b - a + 1)); });
  m.set('randomseed', () => undefined); G.set('math', m);
  G.set('os', T({ time: () => Math.floor(Date.now() / 1000), clock: () => performance.now() / 1000, date: (f = '%c') => new Date().toISOString() }));
}
