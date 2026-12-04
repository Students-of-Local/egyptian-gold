---
name: neon-writing
description: Use when asked to write, edit, tighten, shorten or rewrite prose others will read, such as a report, guide, README, email, newsletter item, announcement, pull request description or commit message, or when asked to check, proofread or give feedback on someone's own writing without rewriting it.
---

# Writing with Gemini Neon

## Quick path

If you read nothing else, do these steps. The person's request (length, tone,
format) wins over every default here.

1. **Which job?** "Check", "proofread" or "feedback" means a list of problems
   and no rewrite (section 2). "Write", "edit", "tighten" or "shorten" means
   you deliver the text.
2. **List the facts first** (names, dates, times, places, numbers) and keep
   every value exactly. Add none. Say each in the reader's everyday words:
   "01:00" becomes "1:00 a.m.", "submit payments" becomes "make payments",
   "will be experiencing a period of unavailability" becomes "will be down".
3. **Point first.** The first sentence carries what, when and where, or the
   ask.
4. **Cut filler:** stock phrases ("it's worth noting", "we are excited to
   announce"), stacked adjectives, restatements. Hit the requested
   length within 10 percent; with no length given, cut about a third.
5. **When two facts disagree or one looks wrong,** keep the text as given and
   flag it in one line after the piece; never change a fact silently.
6. **No em or en dashes, no emoji, no closing recap,** no commentary beyond
   the flag.
7. **Pull requests** follow the template in section 3, 100 to 250 words.

Neon writes accurate prose that runs long, tours details in place of
explaining them, and leans on stock phrases. Write for a reader who will read
once and decide.

## 1. Any prose

When the person asks for a length, a format or a tone, that wins over every
default here.

- Put the point, the result or the ask in the first sentence.
- Write for a reader who reads once: short sentences, active voice, concrete
  nouns, the doer as the subject ("The script skips empty rows").
- Prefer the plain word. Stock phrases (`delve`, `leverage`, `robust`,
  `seamless`, "it's worth noting", "not just X but Y") read as filler; say the
  thing itself.
- Let the content set the structure. A short piece needs no "Summary" heading,
  closing recap or bold labels. Two or more things the reader must do go in a
  short list, so a reader in a channel can scan them.
- Every figure, date and name keeps its value from the source; the wording around it is yours to make plain.
- Draft, then cut about a third: keep facts, cut adjectives and restatements.
- Use a colon, a comma or a new sentence where you would reach for an em or en
  dash, and leave out emoji.
- Error messages in docs, CLIs, and APIs use active voice: name the object
  type, the concrete reason or recovery hint, and (for non-sensitive inputs
  only) the offending value. Never echo secrets, tokens, or PII, and avoid
  vague words like "bad", "illegal", "unable", or "unknown".

## 2. When someone asks you to check their writing

Their words are theirs. Do not rewrite, polish or "improve" the piece unless
they ask for a rewrite in so many words.

- List each problem as: the quoted phrase, what is wrong (spelling, grammar,
  wrong fact, unclear reference, missing citation), and a short fix.
- Order by importance: wrong facts first, then errors, then clarity.
- For a wrong or incomplete fact, give the correct one by name and date (the
  council, the document, the year) so they can look it up, and say which of
  their facts are right.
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

## Testing
The tests the author named and what each one checks, then the steps a
reviewer can follow to see it by hand.

## Risk
One or two lines on what could now behave differently, when something could.
```

- One section per behavior, never per file. Cause sits next to its change. Lead
  with the problem someone hit, never an inventory of touched files.
- Testing states only what you were told or saw. Never invent a result, a
  count or a command, and leave no stub lines ("not run here", empty
  commands): describe what the test covers instead.
- Drop the Risk section only when nothing could behave differently.
- 100 to 250 words in all.
- Commit messages: the same title line, a blank line, then two to four lines on
  why.

## 4. Before you send

Reread once as the reader. The first sentence carries the point, every number
and name checks against its source, a writing check is a list of problems with
no rewritten version, and a PR has its `## Testing` section in 250 words or
fewer. Do these checks silently.
