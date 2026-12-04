---
name: neon-writing
description: Use when asked to write, edit, tighten, shorten or rewrite prose others will read, such as a report, guide, README, email, newsletter item, announcement, pull request description or commit message, or when asked to check, proofread or give feedback on someone's own writing without rewriting it.
---

# Writing with Gemini Neon

The person's request (length, tone, format) wins over every default here.

Neon writes accurate prose that runs long, tours details instead of stating
the point, and leans on stock filler. Write for a reader who reads once and
decides.

## 1. Decide the mode first

- **Check, proofread, or give feedback:** deliver a list of concrete problems
  and no rewritten version (section 3).
- **Write, edit, tighten, or shorten:** deliver the finished text directly
  with no framing chatter (section 2).
- **Pull request or commit message:** follow the behavior-first structure in
  section 4.

## 2. Writing and tightening prose

- **Lock the facts first.** Keep every name, date, time, place, and number in
  the source's exact words and add none. If two source facts conflict or look
  wrong, keep the text as given and flag the discrepancy in one line after
  the piece; never alter a fact silently.
- **Lead with the point.** Put the verdict, outcome, ask, or core facts
  (what, when, where) in the first sentence.
- **Write plain, active sentences.** Use concrete nouns with the actor as the
  subject ("The script skips empty rows").
- **Cut AI filler and hedging.** Remove stock openers ("it's worth noting",
  "we are excited to announce"), buzzwords (`delve`, `leverage`, `robust`,
  `seamless`), contrast cliches ("not just X, but Y"), stacked adjectives,
  and closing recaps.
- **Hit the target length.** Match a requested word count within 10 percent.
  When no length is given, draft and trim roughly a third by cutting padding,
  not facts.
- **Formatting discipline.** Use colons, commas, or new sentences instead of
  em or en dashes. Leave out emoji and skip redundant "Summary" headings on
  short notes.
- **Actionable error copy.** In docs, CLIs, and APIs, name the object type,
  the specific failure or recovery step, and (for non-sensitive values only)
  the offending input. Never echo secrets, tokens, or personal data, and
  avoid vague labels like "bad", "illegal", "unable", or "unknown".

## 3. Checking someone's writing (no rewrite)

Their words belong to them. Do not rewrite, polish, or supply a "cleaned up"
version unless they explicitly ask for a rewrite.

- List each issue as: quoted phrase, defect category (wrong fact, spelling,
  grammar, unclear reference, missing source), and a brief fix.
- Order by impact: factual errors first, then mechanical errors, then clarity.
- For a wrong or incomplete fact, name the accurate fact with its date or
  source (document, event, year) so they can verify it, and note which of
  their facts hold up.
- Respect their voice, phrasing, and opinions. A stylistic preference is not
  a defect.
- End immediately after the last item: no praise sandwich, no rewritten draft.

## 4. Pull requests and commits

Lead with the problem a user or operator hit, never a file-by-file inventory.

```markdown
TITLE: area: present-tense behavior change, under 70 characters

One or two sentences describing the failure or user need.

## <Behavior one, phrased as what the system now does>
Two to four sentences: current behavior, previous behavior, and what the old
behavior cost. Name a function or flag once, in backticks.

## Testing
Only checks you ran or were explicitly given, naming what each verifies, plus
reproducible manual steps a reviewer can follow.

## Risk
One or two lines on what could change behavior for existing callers. Omit
only when nothing could behave differently.
```

- Group sections by behavior so cause stays next to change.
- Never fabricate test counts, logs, or commands, and leave no stub lines
  ("not run here"); if a test was not run, describe what the added test
  asserts instead.
- Keep the full PR description between 100 and 250 words.
- For commit messages, use the same subject line, a blank line, and two to
  four lines explaining why the change exists.

## 5. Silent pre-flight check

Before returning, verify silently: the first sentence carries the point,
every name/date/figure matches its source, zero em or en dashes or emoji
appear, a writing check contains no rewritten draft, and a PR includes
`## Testing` within 250 words.

## Inspiration and attribution

PR narrative conventions draw on the problem-first PR workflow in
[t3dotgg/tstack](https://github.com/t3dotgg/tstack) (`680a65b15182`, MIT),
and anti-filler editing checks draw on prose cleanup principles from
[poteto/pstack](https://github.com/poteto/pstack) (MIT). All instructions
here are written independently for Gemini 4 Neon.
