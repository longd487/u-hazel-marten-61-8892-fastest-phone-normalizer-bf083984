// Fastest Phone Normalizer: byte-wise scan, table lookup by calling code.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// code -> trunk(0/1) << 16 | length bitmask (bit n set = national length n ok)
const T: Record<number, number> = {};
function def(code: number, trunk: number, lens: number[]) {
  let m = 0;
  for (const l of lens) m |= 1 << l;
  T[code] = (trunk << 16) | m;
}
def(1, 0, [10]); def(20, 1, [8, 9, 10]); def(27, 1, [9]); def(30, 0, [10]);
def(31, 1, [9]); def(32, 1, [8, 9]); def(33, 1, [9]); def(34, 0, [9]);
def(39, 0, [6, 7, 8, 9, 10, 11]); def(40, 1, [9]); def(41, 1, [9]);
def(44, 1, [9, 10]); def(45, 0, [8]); def(46, 1, [7, 8, 9]); def(47, 0, [8]);
def(48, 0, [9]); def(49, 1, [6, 7, 8, 9, 10, 11]); def(51, 1, [8, 9]);
def(52, 0, [10]); def(55, 1, [10, 11]); def(56, 0, [9]); def(60, 1, [8, 9, 10]);
def(61, 1, [9]); def(64, 1, [8, 9, 10]); def(65, 0, [8]); def(66, 1, [8, 9]);
def(81, 1, [9, 10]); def(82, 1, [8, 9, 10]); def(84, 1, [9, 10]);
def(86, 1, [10, 11]); def(90, 1, [10]); def(91, 1, [10]); def(92, 1, [9, 10]);
def(94, 1, [9]); def(212, 1, [9]); def(234, 1, [8, 10]); def(254, 1, [9]);
def(351, 0, [9]); def(353, 1, [7, 8, 9]); def(380, 1, [9]); def(420, 0, [9]);
def(852, 0, [8]); def(886, 1, [8, 9]); def(966, 1, [9]); def(971, 1, [8, 9]);
def(972, 1, [8, 9]);

const name = readdirSync("/input")[0];
const buf = readFileSync("/input/" + name);
const out: string[] = [];

function lower(c: number): number { return c >= 65 && c <= 90 ? c + 32 : c; }

// Validate extension tail buf[s..e); return true if well-formed.
function extOk(s: number, e: number): boolean {
  let i = s;
  const c = buf[i];
  if (c === 35) { i++; } // #
  else if (lower(c) === 120) { i++; } // x
  else {
    // ext / ext. / extension
    if (i + 2 >= e || lower(buf[i]) !== 101 || lower(buf[i + 1]) !== 120 || lower(buf[i + 2]) !== 116) return false;
    if (i + 8 < e && lower(buf[i + 3]) === 101 && lower(buf[i + 4]) === 110 &&
        lower(buf[i + 5]) === 115 && lower(buf[i + 6]) === 105 &&
        lower(buf[i + 7]) === 111 && lower(buf[i + 8]) === 110) {
      i += 9; // extension
    } else {
      i += 3; // ext
      if (i < e && buf[i] === 46) i++; // optional dot
    }
  }
  while (i < e && (buf[i] === 32 || buf[i] === 9)) i++;
  let d = 0;
  while (i < e && buf[i] >= 48 && buf[i] <= 57) { i++; d++; }
  if (d < 1 || d > 6) return false;
  while (i < e && (buf[i] === 32 || buf[i] === 9)) i++;
  return i === e;
}

function line(s: number, e: number): string {
  // Step 1: extension tail starts at first letter or #.
  let end = e;
  for (let i = s; i < e; i++) {
    const c = buf[i];
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 35) {
      if (!extOk(i, e)) return "INVALID";
      end = i;
      break;
    }
  }
  // Step 2: characters; collect digits.
  let digits = "";
  let plus = false;
  for (let i = s; i < end; i++) {
    const c = buf[i];
    if (c >= 48 && c <= 57) digits += String.fromCharCode(c);
    else if (c === 43) {
      if (plus || digits.length > 0) return "INVALID";
      plus = true;
    } else if (c === 32 || c === 9 || c === 45 || c === 46 || c === 47 || c === 40 || c === 41) {
      // noise
    } else return "INVALID";
  }
  if (digits.length === 0) return "INVALID";
  // Step 3: international prefix.
  let d = digits;
  if (!plus) {
    if (d.startsWith("00")) d = d.slice(2);
    else if (d.startsWith("011")) d = d.slice(3);
    else if (d[0] === "0") return "INVALID";
    else if (d.length === 10 && d[0] >= "2") return "+1" + d;
  }
  if (d.length === 0 || d[0] === "0") return "INVALID"; // no calling code starts with 0
  // Step 4: calling code (no code is a prefix of another).
  let code = 0, clen = 0, info = 0;
  const n1 = d.charCodeAt(0) - 48;
  if (T[n1] !== undefined) { code = n1; clen = 1; info = T[n1]; }
  else if (d.length >= 2) {
    const n2 = n1 * 10 + d.charCodeAt(1) - 48;
    if (T[n2] !== undefined) { code = n2; clen = 2; info = T[n2]; }
    else if (d.length >= 3) {
      const n3 = n2 * 10 + d.charCodeAt(2) - 48;
      if (T[n3] !== undefined) { code = n3; clen = 3; info = T[n3]; }
    }
  }
  if (clen === 0) return "INVALID";
  let nat = d.slice(clen);
  // Step 5: trunk prefix.
  if ((info >> 16) === 1 && nat[0] === "0") nat = nat.slice(1);
  // Step 6: national number.
  if (nat.length > 15 || ((info >> nat.length) & 1) === 0) return "INVALID";
  if (code === 1) { if (nat[0] < "2") return "INVALID"; }
  else if (code !== 39 && nat[0] === "0") return "INVALID";
  return "+" + d.slice(0, clen) + nat;
}

let start = 0;
for (let i = 0; i < buf.length; i++) {
  if (buf[i] === 10) {
    let e = i;
    if (e > start && buf[e - 1] === 13) e--;
    out.push(line(start, e));
    start = i + 1;
  }
}
if (start < buf.length) {
  let e = buf.length;
  if (e > start && buf[e - 1] === 13) e--;
  out.push(line(start, e));
}
writeFileSync("/output/" + name.replace(/\.in$/, ".out"), out.join("\n") + (out.length ? "\n" : ""));
