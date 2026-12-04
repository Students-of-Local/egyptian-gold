You've got the decision right but the interpretation wrong. That interpretation is one of the most common exam traps, so it's worth getting straight.

**The decision is correct.** p = 0.03 < α = 0.05, so you reject H₀ at the 5% significance level.

**The interpretation is wrong.** A p-value is **not** the probability that the null hypothesis is true.

**What p = 0.03 actually means:**
> *If the null hypothesis were true*, there would be a 3% probability of getting a test statistic at least as extreme as the one you observed, just from random sampling variation.

The key point is that the p-value is calculated **assuming H₀ is true**. It can't also tell you the probability that H₀ is true. Formally:

- p-value = P(data this extreme or more | H₀ true) ✅
- Your statement = P(H₀ true | data) ❌

Those are different quantities, much like P(wet ground | rain) ≠ P(rain | wet ground). In classical (frequentist) statistics, H₀ is either true or false and isn't given a probability at all. Getting P(H₀ | data) requires Bayesian methods and a prior.

**Other mistakes to avoid on the final:**
- ❌ "There's a 97% chance the alternative is true."
- ❌ "There's a 3% chance the results are due to chance." (This is close but still the same reversed logic.)
- ❌ "We proved H₀ is false." (You found evidence against it, not proof.)
- ❌ If p > 0.05, "we accept H₀." Say "we **fail to reject** H₀."
- ❌ "A small p-value means a large or important effect." (The p-value says nothing about effect size.)

**A good template for exam answers:**
> "Since p = 0.03 < 0.05, we reject H₀. If the null hypothesis were true, there would be only a 3% chance of observing a sample result this extreme or more extreme. This provides statistically significant evidence that [state H_a in context]."

Good luck on the final!
