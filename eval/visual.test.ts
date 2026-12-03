import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fillVisualRubric, findImages, missingImageRows } from "./visual.ts";

test("findImages takes the image named for the scenario, or its numbered parts in order", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "visual-test-"));
  try {
    for (const name of ["m7-page-2.jpg", "m7-page-10.jpg", "m7-page-1.jpg", "m8-video.png", "m9-art.md", "m7-pagex-1.jpg"]) {
      fs.writeFileSync(path.join(dir, name), "x");
    }
    assert.deepEqual(findImages(dir, "m7-page"), ["m7-page-1.jpg", "m7-page-2.jpg", "m7-page-10.jpg"].map((n) => path.join(dir, n)));
    assert.deepEqual(findImages(dir, "m8-video"), [path.join(dir, "m8-video.png")]);
    assert.deepEqual(findImages(dir, "m9-art"), []);
    assert.deepEqual(findImages(dir, "m7"), []);
    assert.deepEqual(findImages(path.join(dir, "missing"), "m7-page"), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a scenario with no image on one side becomes an error row", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "visual-test-"));
  try {
    const [x, y] = ["x", "y"].map((n) => path.join(root, n));
    for (const dir of [x, y]) fs.mkdirSync(dir);
    for (const f of [path.join(x, "m7-page.jpg"), path.join(y, "m7-page-1.jpg"), path.join(x, "m8-video.jpg")]) fs.writeFileSync(f, "x");
    assert.deepEqual(missingImageRows(["m7-page", "m8-video"], x, y), [
      { id: "m8-video", judge: "none", order: "xy", error: `no image for m8-video in ${y}` },
    ]);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("the rubric names only A and B, never an arm", () => {
  const text = fillVisualRubric({ prompt: "Build a page.", key: "Shows the timetable.", a: "A-1.jpg, A-2.jpg", b: "B.png" });
  assert.ok(text.includes("Build a page."));
  assert.ok(text.includes("Shows the timetable."));
  assert.ok(text.includes("A-1.jpg, A-2.jpg") && text.includes("B.png"));
  assert.ok(!/\{(prompt|key|a|b)\}/.test(text), "every slot is filled");
  assert.ok(!/neon|opus|sonnet|gemini|claude|skill/i.test(text), "no model or arm name reaches the judge");
});

test("a key that contains a slot name is not expanded twice", () => {
  const text = fillVisualRubric({ prompt: "Use {key} literally", key: "K", a: "A.jpg", b: "B.jpg" });
  assert.ok(text.includes("Use {key} literally"));
});
