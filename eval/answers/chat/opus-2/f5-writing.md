Here's a PR description you can paste in:

---

## Fix login form hanging forever when the server is unreachable

### Problem
When the server was down or not responding, the login form kept spinning and never told the user anything. They couldn't tell whether the app was still working or stuck, and their only way out was to reload the page.

### Solution
- The login request now **times out after 10 seconds**.
- When it times out, the loading spinner stops and the form shows an **error message asking the user to try again**.
- The form can be submitted again right away. The user doesn't need to reload the page.

### Testing
- Added a test that simulates a server that never responds. It checks that the request times out after 10 seconds and that the error message appears.
- Manual check: stop the backend (or block the login endpoint in DevTools), submit the form, and confirm the error appears after about 10 seconds.

### Notes for reviewers
- 10 seconds is meant to give slow connections enough time without leaving users stuck for long. I'm open to changing it if anyone has a different number in mind.

---

I wrote this from your summary only, so a couple of lines need checking against your code:

- **"Submitted again right away"**: I assumed that's how it works. If it isn't, take that bullet out.
- **The manual check**: replace it with whatever steps you actually ran, or delete it.

You could also add a screenshot of the error state and link the issue it fixes (e.g., `Closes #123`).
