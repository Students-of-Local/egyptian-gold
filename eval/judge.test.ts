import assert from "node:assert/strict";
import test from "node:test";

import { fillRubric, extractJsonVerdict, mapSwappedVerdict, splitCommand } from "./judge.ts";

test("mapSwappedVerdict maps xy and yx orders symmetrically", () => {
  const alwaysPreferAfterXY = mapSwappedVerdict({ A: 6, B: 9, winner: "B", why: "B wins" }, "xy");
  const alwaysPreferAfterYX = mapSwappedVerdict({ A: 9, B: 6, winner: "A", why: "A wins" }, "yx");
  assert.equal(alwaysPreferAfterXY.winner, "after");
  assert.equal(alwaysPreferAfterXY.after, 9);
  assert.equal(alwaysPreferAfterXY.before, 6);
  assert.equal(alwaysPreferAfterYX.winner, "after");
  assert.equal(alwaysPreferAfterYX.after, 9);
  assert.equal(alwaysPreferAfterYX.before, 6);

  const alwaysPickFirstXY = mapSwappedVerdict({ A: 8, B: 7, winner: "A" }, "xy");
  const alwaysPickFirstYX = mapSwappedVerdict({ A: 8, B: 7, winner: "A" }, "yx");
  assert.equal(alwaysPickFirstXY.winner, "before");
  assert.equal(alwaysPickFirstYX.winner, "after");
});

test("extractJsonVerdict parses the last valid verdict object and splitCommand handles quotes", () => {
  const verdict = extractJsonVerdict(
    'Thinking...\n{"A": 7, "B": 9, "winner": "B", "why": "Direct and verified."}\n',
  );
  assert.deepEqual(verdict, { A: 7, B: 9, winner: "B", why: "Direct and verified." });
  assert.deepEqual(splitCommand('claude -p --model opus --tools ""'), [
    "claude",
    "-p",
    "--model",
    "opus",
    "--tools",
    "",
  ]);
});

test("fillRubric keeps answer text literal", () => {
  const out = fillRubric({ prompt: "P", key: "K", a: "costs $& and {b}", b: "B text" }, "{prompt}|{key}|{a}|{b}");
  assert.equal(out, "P|K|costs $& and {b}|B text");
});
