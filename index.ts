#!/usr/bin/env node
// loden: Decodes JSON Web Tokens, one per line, and reports expired tokens, missing exp claims and alg none.
// Usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]
// Exit status: 0 nothing found, 1 findings, 2 a file could not be read.
// Needs Node.js 22.18 or newer (runs TypeScript directly). MIT License. See LICENSE.
import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";

export type Finding = { line: number; message: string };

const decode = (part: string) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

export function check(text: string, base = "."): Finding[] {
  const out: Finding[] = [];
  const now = Math.floor(Date.now() / 1000);
  text.split(/\r?\n/).forEach((l, i) => {
    const token = l.trim();
    if (!token || token.startsWith("#")) return;
    const line = i + 1;
    const parts = token.split(".");
    let header: { alg?: string };
    let claims: { exp?: number };
    try {
      if (parts.length !== 3) throw new Error();
      header = decode(parts[0]);
      claims = decode(parts[1]);
    } catch {
      out.push({ line, message: "not a JWT (need three base64url parts with JSON)" });
      return;
    }
    if (String(header.alg).toLowerCase() === "none") out.push({ line, message: "alg is none (unsigned token)" });
    if (typeof claims.exp !== "number") out.push({ line, message: "no exp claim" });
    else if (claims.exp < now) out.push({ line, message: `expired at ${new Date(claims.exp * 1000).toISOString()}` });
  });
  return out;
}

export function main(argv: string[]): number {
  const files: string[] = [];
  let json = false;
  let quiet = false;
  let max = 0;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--json") json = true;
    else if (a === "--quiet") quiet = true;
    else if (a === "--max") max = Number(argv[++i] ?? "0");
    else files.push(a);
  }
  if (files.length === 0 || Number.isNaN(max)) {
    console.error("usage: node index.ts [--json] [--quiet] [--max N] FILE [FILE ...]");
    return 2;
  }
  let total = 0;
  for (const f of files) {
    let text: string;
    try {
      text = readFileSync(f === "-" ? 0 : f, "utf8");
    } catch (e) {
      console.error(`loden: ${f}: ${(e as Error).message}`);
      return 2;
    }
    const found = check(text, f === "-" ? "." : dirname(f));
    found.sort((x, y) => x.line - y.line || (x.message < y.message ? -1 : x.message > y.message ? 1 : 0));
    for (const x of found) {
      total++;
      if (!quiet) console.log(json ? JSON.stringify({ file: f, line: x.line, message: x.message }) : `${f}:${x.line}: ${x.message}`);
      if (max && total >= max) return 1;
    }
  }
  return total ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = main(process.argv.slice(2));
}
