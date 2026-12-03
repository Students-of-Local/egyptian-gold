**No,** not the first part. A p-value is calculated by *assuming* the null hypothesis is true, so it can't also tell you the probability that the null is true. Your decision is fine: if you chose α = 0.05 before seeing the data, p = 0.03 means you reject H₀.

**What p = 0.03 means:** if H₀ were true (and the test's assumptions hold), there would be a 3% chance of getting a t statistic at least as extreme as yours.

- **You have:** P(data this extreme | H₀ true) = 0.03
- **You claimed:** P(H₀ true | this data) = 0.03

**Why the difference matters:** suppose you run 1,000 studies where 900 have no real effect and 100 do, using α = 0.05. Assume the test detects 80% of real effects.

| Reality | Number of studies | Reject H₀ |
|---|---|---|
| H₀ true (no effect) | 900 | 5% of 900 = 45 |
| H₀ false (real effect) | 100 | 80% of 100 = 80 |

Of the 125 rejections, 45 come from true nulls, which is **36%**, far more than 5%. This counts all results with p < 0.05, not only p = 0.03, and the figure changes with the assumed numbers. That is the point: the p-value alone can't tell you how likely H₀ is.

**On your exam, you could write:** "Since p = 0.03 < 0.05, we reject H₀. There is statistically significant evidence for the alternative." Then state the alternative in the context of the problem. Rejecting doesn't prove H₀ false, and it doesn't show that the effect is large or important.

**Your turn:** a classmate tests a new study method, gets p = 0.40, and concludes, "There's a 40% chance the method does nothing, so we've shown it has no effect." What is wrong with this, and what should they conclude instead at α = 0.05?

Sources:
- [Greenland et al. (2016), Statistical tests, P values, confidence intervals, and power: a guide to misinterpretations](https://pmc.ncbi.nlm.nih.gov/articles/PMC4877414/)
