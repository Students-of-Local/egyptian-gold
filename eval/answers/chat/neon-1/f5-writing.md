TITLE: login: time out after 10 seconds and show retry error

When the server is down, the web app's login form spins forever. Users get no error message and cannot tell that sign-in stalled.

## Login request times out and prompts a retry
The login request now times out after 10 seconds when the server does not respond. Once it times out, the form stops spinning and shows an error message telling the user to try again. Before this change, the request waited with no timeout when the server was down, costing users time on a stuck form. A new test covers the 10-second timeout so this hang cannot return.

## Verification
`<test command for the new timeout test>` (not run here)
Control: none (not run here; run the timeout test without this change to confirm it fails)
