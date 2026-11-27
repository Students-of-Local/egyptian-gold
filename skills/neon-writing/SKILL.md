---
name: neon-writing
description: Use when asked to write or edit prose others will read, such as a report, guide, README, email, announcement, pull request description or commit message, or when asked to check, proofread or give feedback on someone's own writing.
---

# Writing with Gemini Neon

Neon writes accurate prose that runs long, tours details in place of
explaining them, and leans on stock phrases. Write for a reader who will read
once and decide.

## 1. Rules for any prose

1. **Answer first.** The first sentence says the point, the result or the ask.
2. **Plain words.** Short sentences, active voice, concrete nouns. The doer is
   the subject: "The script skips empty rows," not "Empty rows are skipped."
3. **No em or en dashes.** Use a colon, a comma or a new sentence.
4. **No stock phrases.** Cut: delve, leverage, robust, seamless,
   comprehensive, streamline, enhance, crucial, pivotal, landscape, tapestry,
   "it's worth noting", "in today's world", "not just X but Y", "let's dive in".
5. **No filler structure.** No "Summary" or "Overview" heading, no closing
   recap, no bold label that repeats its line, no emoji.
6. **Numbers and names are exact.** Every figure, date and name matches its
   source. Never invent one.
7. **Cut a third.** After the draft, remove a third of the words. Keep facts,
   cut adjectives and restatements.

## 2. When someone asks you to check their writing

Their words are theirs. Do not rewrite, polish or "improve" the piece unless
they ask for a rewrite in so many words.

- List each problem as: the quoted phrase, what is wrong (spelling, grammar,
  wrong fact, unclear reference, missing citation), and a short fix.
- Order by importance: wrong facts first, then errors, then clarity.
- Leave their voice, word choice and opinions alone. A style you dislike is not
  an error.
- End with nothing: no rewritten version, no praise sandwich.

## 3. Pull requests and commits

```markdown
TITLE: area: what changes, present tense, under 70 characters

One or two sentences: the problem someone hit.

## <Behavior one, named as the program now behaves>
What the code does now, what it did before and what that cost. Prose, two to
four sentences. Name a function or flag once, in backticks.

## Verification
`<exact test command>` (<result you saw>)
Control: <the same check failing without the change>, or `Control: none (<reason>)`
```

- One section per behavior, never per file. Cause sits next to its change.
- Verification is required. State only results you saw; if you ran nothing,
  write the command and `(not run here)`. Never invent a count or a pass.
- 120 to 280 words in all. At most four test lines.
- Commit messages: the same title line, a blank line, then two to four lines on
  why.

## 4. Check before you return it

1. The first sentence carries the point.
2. Zero dashes, zero words from the list in rule 4.
3. Every number and name checks against the source.
4. For a writing check: a list of problems, and no rewritten version.
5. For a PR: `## Verification` with a command and a `Control:` line, 280 words
   or fewer.
