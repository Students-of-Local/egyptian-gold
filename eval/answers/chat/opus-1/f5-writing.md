Here's a PR description. I wrote it only from what you told me, so you'll need to fill in the bracketed parts.

---

## Fix login form hanging forever when the server is unreachable

### Problem
If the server was down or didn't respond, the login form spun forever. Users got no feedback and couldn't do anything except reload the page.

### Solution
- The login request now **times out after 10 seconds**.
- When it times out, the spinner stops and the form shows an **error message telling the user to try again**.

### Testing
- Added a test that simulates a request that never responds. It checks that the request times out and the error message appears.
- [Optional: how you checked it by hand, e.g. "Stopped the backend locally, submitted the form, and confirmed the error shows after about 10s."]

### Notes for reviewers
- [Where the timeout value lives (a constant, config, etc.)]
- [Whether the form's inputs and submit button come back after the timeout so the user can retry right away]

---

If you send me the diff or the main files, I can add specifics like where the timeout is set and the exact error text, and fill in the reviewer notes.
