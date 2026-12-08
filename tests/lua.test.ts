import { Lua, LuaTable } from '../src/lua';
const out: string[] = []; const L = new Lua((s) => out.push(s));
const run = (src: string) => { out.length = 0; L.call(L.load(src, 't')); return out.join('|'); };
const cases: [string, string][] = [
  ['print(1+2, 7//2, 7%3, 2^10, 10/4)', '3\t3\t1\t1024\t2.5'],
  ['local t={1,2,3} t[#t+1]=4 print(#t, table.concat(t,","))', '4\t1,2,3,4'],
  ['local function f(n) if n<2 then return n end return f(n-1)+f(n-2) end print(f(15))', '610'],
  ['local a={} for i=1,5 do a[i]=function() return i end end print(a[2](), a[5]())', '2\t5'],
  ['print(("x"):rep(3), ("Hello"):upper(), #"abc")', 'xxx\tHELLO\t3'],
  ['print(string.format("%5.2f|%d|%s|%x", 3.14159, 42, "hi", 255))', ' 3.14|42|hi|ff'],
  ['local V={} V.__index=V V.__add=function(a,b) return setmetatable({x=a.x+b.x},V) end local a=setmetatable({x=1},V) print((a+a).x)', '2'],
  ['print(pcall(function() error("boom") end))', 'false\tt:1: boom'],
  ['print(select("#",1,2,3), select(2,"a","b","c"))', '3\tb\tc'],
  ['local s=0 for k,v in pairs({a=1,b=2,3}) do s=s+v end print(s)', '6'],
  ['print(string.gsub("hello world","o","0"))', 'hell0 w0rld\t2'],
  ['for w in string.gmatch("a1 b2 c3","%a%d") do io=w end print(io)', 'c3'],
  ['print(string.find("hello","l+"))', '3\t4'],
  ['local i=0 repeat local j=i i=i+1 until j>=3 print(i)', '4'],
  ['print(1<<4, 0xff & 0x0f, 5 ~ 3, ~0)', '16\t15\t6\t-1'],
  ['print(tostring(nil), tostring(true), tonumber("0x10"), tonumber("  5  "), tonumber("z"))', 'nil\ttrue\t16\t5\tnil'],
  ['local t=setmetatable({},{__index=function(_,k) return k.."!" end}) print(t.foo)', 'foo!'],
  ['print(pcall(function() local x=nil; return x.y end))', 'false\tt:1: attempt to index a nil value'],
  ['local function v(...) return select("#",...), ... end print(v(1,nil,3))', '3\t1\tnil\t3'],
];
let bad = 0;
for (const [src, want] of cases) { let got: string; try { got = run(src); } catch (e: any) { got = 'THROW ' + e.message; } if (got !== want && !got.startsWith(want)) { bad++; console.log('FAIL', src, '\n  want', JSON.stringify(want), '\n  got ', JSON.stringify(got)); } }
console.log(bad ? `${bad} failed` : `all ${cases.length} lua tests passed`); process.exit(bad ? 1 : 0);
