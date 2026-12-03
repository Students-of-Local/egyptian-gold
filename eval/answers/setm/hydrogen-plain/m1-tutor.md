You are half right: rejecting the null hypothesis at the 0.05 significance level is correct, but p = 0.03 does not mean there is a 3% chance the null hypothesis is true.

**What p = 0.03 actually means**
* A p-value is calculated *assuming* the null hypothesis ($H_0$) is true.
* Specifically, p = 0.03 means: if $H_0$ were true (and all t-test assumptions hold), there would be a 3% probability of observing a test statistic at least as extreme as yours purely due to random sampling variation.
* In probability notation, the p-value is $P(\text{data this extreme or more} \mid H_0 \text{ is true})$, not $P(H_0 \text{ is true} \mid \text{data})$.
* Standard hypothesis tests do not assign a probability to $H_0$ being true or false; finding $P(H_0 \text{ is true} \mid \text{data})$ requires Bayes' theorem and a prior probability for $H_0$.

**Why rejecting the null hypothesis is right**
* Assuming you chose a significance level of $\alpha = 0.05$ before looking at the data, the decision rule is to reject $H_0$ whenever $p \le \alpha$.
* Because $0.03 < 0.05$, you reject $H_0$ and call the result statistically significant at the 0.05 level.
* Two related exam points to keep straight: rejecting $H_0$ does not prove $H_0$ is false (a Type I error is still possible), and statistical significance does not tell you whether the effect size is large or practically important.
