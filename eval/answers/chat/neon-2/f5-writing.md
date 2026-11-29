TITLE: login: time out requests after 10 seconds and show error

The web app's login form spun forever when the server was down, leaving users stuck without feedback.

## Login request times out after 10 seconds
The login request now times out after 10 seconds if the server does not respond. Before this change, the request waited with no time limit during an outage. Without a deadline, an unanswered request hung and stopped the form from recovering.

## Login form shows an error on timeout
When the request times out, the login form stops spinning and shows an error message telling the user to try again. Previously, the spinner kept running with no message. Users could not tell whether the login was still working or the server was down.

## Verification
`<test command for the new login timeout test>` (not run here)
Control: none (the new timeout test did not run here against the code before this change)
