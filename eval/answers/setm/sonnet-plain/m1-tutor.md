Half right: rejecting the null at α = 0.05 is correct, but "3% chance the null is true" is not what p = 0.03 means. This is a very common exam trap.

**What p = 0.03 means:** *if the null hypothesis were true* (and the test's assumptions hold), there would be a 3% chance of getting a result at least as extreme as yours.

So it's P(data this extreme | H₀ true), not P(H₀ true | data). The calculation *starts* by assuming H₀ is true, so it can't tell you how likely that assumption is.

**Why the difference matters:** P(spots | measles) is high, but P(measles | spots) can be low, because many other things cause spots. Flipping a conditional probability requires extra information. Here you'd need to know how plausible H₀ was before you collected data (that's Bayes' theorem).

**How to write it on your final:**

> "Since p = 0.03 < 0.05, we reject the null hypothesis. There is statistically significant evidence that [the alternative, stated in context]."

**Related traps:**
- Rejecting H₀ doesn't *prove* the alternative. You could be making a Type I error.
- If p > 0.05, you "fail to reject" H₀. You don't "accept" it.
- α = 0.05 is the Type I error rate you're willing to tolerate *when H₀ is true*, chosen before looking at the data.
- Statistically significant doesn't mean large or important. A tiny effect can have a small p-value with a big enough sample.

**Check yourself:** a study tests whether a new study method changes exam scores and gets p = 0.20. A classmate says, "There's an 80% chance the method works." What's wrong with that, and how would you phrase the conclusion?
