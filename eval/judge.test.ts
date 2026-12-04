import assert from "node:assert/strict";
import test from "node:test";

import {
  extractJsonVerdict,
  fillRubric,
  mapSwappedVerdict,
  resolvePairWithCoinFlip,
  seededOrder,
  seededTieBreak,
  splitCommand,
} from "./judge.ts";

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

test("seededOrder and resolvePairWithCoinFlip are deterministic and record tie breaks", () => {
  const seed = "2026-11-28-eval";
  assert.equal(seededOrder(seed, "l1-logo-tools"), seededOrder(seed, "l1-logo-tools"));
  assert.ok(["xy", "yx"].includes(seededOrder(seed, "l1-logo-tools")));

  const agreed = resolvePairWithCoinFlip(seed, "l1", { neon: "after", opus: "after" });
  assert.equal(agreed.winner, "after");
  assert.equal(agreed.tieBreak, undefined);

  const split = resolvePairWithCoinFlip(seed, "l2", { neon: "after", opus: "before" });
  assert.ok(split.tieBreak);
  const expectedPicker = seededTieBreak(seed, "l2", ["neon", "opus"]);
  assert.equal(split.tieBreak.coinFlipJudge, expectedPicker);
  assert.equal(split.winner, expectedPicker === "neon" ? "after" : "before");
});

test("extractJsonVerdict reads a verdict whose why text broke the JSON", () => {
  // A typographic quote where the closing straight quote belongs (Grok on Set N).
  assert.deepEqual(
    extractJsonVerdict('{"A": 8, "B": 6, "winner": "A", "why": "A keeps the address whole, while B wraps it as \u201cexam\u201d and \u201cple.\u201d}'),
    { A: 8, B: 6, winner: "A", why: "A keeps the address whole, while B wraps it as \u201cexam\u201d and \u201cple.\u201d" },
  );
  // Straight quotes around quoted page text, not escaped.
  assert.deepEqual(
    extractJsonVerdict('Verdict:\n{"A": 7, "B": 9, "winner": "B", "why": "A breaks the address as "exam" and "ple" at 390px. B keeps it whole."}\n'),
    { A: 7, B: 9, winner: "B", why: 'A breaks the address as "exam" and "ple" at 390px. B keeps it whole.' },
  );
  // A brace inside the why text.
  assert.deepEqual(
    extractJsonVerdict('{"A": 5, "B": 5, "winner": "tie", "why": "Both leave a {name} slot unfilled."}'),
    { A: 5, B: 5, winner: "tie", why: "Both leave a {name} slot unfilled." },
  );
  // The last verdict in the reply is the one that counts.
  assert.equal(
    extractJsonVerdict('Draft {"A": 9, "B": 2, "winner": "A", "why": "x"} Final {"A": 3, "B": 8, "winner": "B", "why": "B says "no" plainly."}')?.winner,
    "B",
  );
  // A valid draft must not outrank a final verdict that has a brace in its why text.
  assert.equal(
    extractJsonVerdict('Draft {"A": 9, "B": 2, "winner": "A", "why": "x"} Final {"A": 3, "B": 8, "winner": "B", "why": "A leaves {name} unfilled."}')?.winner,
    "B",
  );
  // Text after the closing brace, such as a code fence, is not part of the why.
  assert.deepEqual(
    extractJsonVerdict('```json\n{"A": 7, "B": 5, "winner": "A", "why": "A says "x" plainly."}\n```\n'),
    { A: 7, B: 5, winner: "A", why: 'A says "x" plainly.' },
  );
});

test("extractJsonVerdict still rejects a reply with no usable verdict", () => {
  assert.equal(extractJsonVerdict("I could not open the images."), null);
  assert.equal(extractJsonVerdict('{"A": 8, "B": 6, "winner": "C", "why": "neither "one" wins"}'), null);
  assert.equal(extractJsonVerdict('{"A": "high", "B": 6, "winner": "A", "why": "A is "better"."}'), null);
  assert.equal(extractJsonVerdict('{"winner": "A", "why": "A is "better"."}'), null);
});
