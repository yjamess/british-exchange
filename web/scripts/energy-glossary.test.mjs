import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import ts from "typescript";

const energy = new URL("../src/brand/energy/", import.meta.url);
const source = await readFile(new URL("terms.ts", energy), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
});
const { energyTerms, ENERGY_TERMS } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);
const pin = await readFile(new URL("../../data/glossary/terms.yaml", import.meta.url), "utf8");
const registered = new Set([...pin.matchAll(/^\s*- slug: ([a-z0-9-]+)$/gm)].map((m) => m[1]));

test("every declared Energy view has at most three registered reading aids", async () => {
  const dir = new URL("views/", energy);
  for (const filename of await readdir(dir)) {
    if (["types.ts", "index.ts"].includes(filename)) continue;
    const viewSource = await readFile(new URL(filename, dir), "utf8");
    const domain = viewSource.match(/domain: "([^"]+)"/)?.[1];
    if (!domain) continue;
    for (const [, view] of viewSource.matchAll(/\bid: "([^"]+)"/g)) {
      const slugs = energyTerms(domain, view);
      assert.ok(slugs.length > 0 && slugs.length <= 3, `${domain}/${view}`);
      assert.equal(slugs.length, new Set(slugs).size);
      for (const slug of slugs) assert.ok(registered.has(slug), `${domain}/${view}: ${slug}`);
    }
  }
  assert.equal(Object.keys(ENERGY_TERMS).length, 10);
});

test("unknown views have no misleading fallback definitions", () => {
  assert.deepEqual(energyTerms("generation", "unknown"), []);
  assert.deepEqual(energyTerms("unknown", "current"), []);
});
