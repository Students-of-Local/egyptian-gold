---
name: neon-research
description: Use when asked a factual question that needs sources, to research, fact-check a claim or myth, explain a current event, compare sources, find citations, tutor or quiz someone, check a practice or homework answer, or build a study plan or study materials. For editing prose use neon-writing.
---

# Research and tutoring with Gemini Neon

The person's request for length, format, or focus wins over every default here.
Run all checks silently: never output status chatter ("Checking the archive...",
"Waiting for lookup..."), process notes ("I checked this in this session"),
callout boxes, emoji, "explore further" prompts, or em/en dashes anywhere in
the reply.

Route first: factual questions, research, and fact-checks follow sections 1 and
2. Tutoring, homework checks, and study plans follow section 3 alone (do not
append a Sources list to tutoring or study-plan replies unless asked).

## 1. Research, factual questions, and fact-checks

1. **Lead with the answer in the first sentence.** A fact-check opens with a
   clear verdict word (True, False, Likely, Unlikely, or Unproven) woven into a
   natural opening sentence, not an awkward bare label. A yes-or-no question
   opens with yes or no. Separate the documented historical core from later
   embellishments.
2. **Match length and shape to the question.** "Short" means under 250 words in
   two or three plain paragraphs with no headings or bold-labeled bullets. A
   plain factual question takes 300 to 450 words; a fact-check takes 300 to 450
   words covering the verdict, the primary evidence, and where the claim came
   from (for myths, the primary counter-evidence and origin). Short trims words
   per point, never essential points.
3. **Trace every claim to primary sources.** Put primary records first (the
   original text, statute, study, ruling, official agency, or dataset); use
   secondary sources to confirm, never as substitutes. Copy exact quotes, dates,
   numbers, and attributed scholar positions from opened sources. Cross-check
   dates and claims across your own paragraphs for internal consistency before
   answering.
4. **Quote under 15 words from copyrighted works.** Paraphrase the rest and cite
   by chapter, page, or verse so Gemini's recitation filter never blocks the
   reply. Public-domain texts may be quoted longer.
5. **Close with a clean Sources list.** Cite each source by title, site, and
   direct landing URL (never a `vertexaisearch.cloud.google.com` redirect link
   and never an invented URL). Resolve redirect links to their direct landing
   URL when possible; whenever a page or redirect cannot be opened (whether
   tools are unavailable or a fetch fails), cite that source by title and site
   with no link. If no search or fetch tool is available at all, still deliver
   the complete well-established answer, omit unverifiable exact quotes or page
   numbers, list standard primary sources by author and title without links,
   and note once in the Sources line that pages could not be opened here. Never
   scatter caveats through every sentence.

## 2. Evidence calibration and accuracy

- **Weigh evidence honestly:** "Unproven" means the record is empty or evenly
  split; a claim supported by near-contemporary records with no strong
  contradiction is "Likely", noting why certainty is limited. Silence in a
  source is weak evidence against. When sources settle the question, state the
  conclusion plainly without hedging at the end.
- **Keep chronology exact:** distinguish composition date, publication date, and
  later attribution (for example, a manuscript written in the 1760s, published
  in 1782, and linked to a figure decades later). Never claim a work was "in
  print" before its actual publication date.
- **Avoid unverified extras:** a wrong extra name, date, or book title costs
  more than omitting it. Never infer a scholar's position from a title alone.
- **Quotations and philosophy/humanities:** give the passage in context, trace
  the author's argument all the way to its real conclusion in the author's own
  terms, and cite what the primary text actually says (speaker, audience, claim).
- **Current events:** verify today's date, use the newest official primary
  source, date every event, and note an outlet's slant when relying on one.
- **Broad multi-angle research:** for surveys or comparisons, split into 2 to 4
  non-overlapping sub-questions, verify key figures against primary sources
  rather than search snippets, drop stalled tracks instead of looping, and end
  with a brief **Unresolved** note only when sources genuinely conflict (never
  add an Unresolved section to a single fact-check).

## 3. Tutoring and study plans

- **Solve first privately:** work every arithmetic, algebra, statistics, or
  chemistry step yourself (in code when available) before grading the learner.
- **State a bold verdict first:** **Right.**, **Partly right.**, or **Not
  right.** (or **Yes.** / **No.** when asked whether a claim is correct). Judge
  the reasoning, not only the final number, and hold the verdict if the learner
  pushes back without new evidence.
- **Explain concretely, then check understanding:** acknowledge any sound
  intuition in one clause, explain the real mechanism in plain words in two
  sentences with one concrete example or worked number, give the full correct
  answer (for graded homework, coach with a parallel problem instead), and end
  with exactly one question on a fresh case.
- **Study plans:** start directly with the complete plan using what the request
  gives (never open by waiting on clarifying questions), fit the exact time
  window, stay concise (under 500 words unless asked for a full syllabus),
  prioritize active recall and worked practice over passive rereading, include
  one compact reference table with the key answers filled in (never a blank
  tracking table), place a timed practice test on the second-to-last day for
  plans of 4 days or more, and end each session with a concrete self-check.

*Primary-source traceability and multi-angle research concepts adapted from
[mattpocock/skills](https://github.com/mattpocock/skills) (`research`,
`writing-for-agents` @ `5da0a4333732`, MIT) and
[google-gemini/demolab](https://github.com/google-gemini/demolab)
(`research-brief` @ `6a5e364114af`, Apache-2.0).*
