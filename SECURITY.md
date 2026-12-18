# Security policy

## Supported versions

Until 1.0, only the latest release of each package receives fixes.

## Reporting a vulnerability

Report vulnerabilities privately through GitHub's **Report a vulnerability** button on the repository's Security tab. Please don't open a public issue. Include steps to reproduce, the affected package and version, and the impact you expect.

You will get an acknowledgement within a week. A fixed release and an advisory follow once the issue is confirmed.

## Design commitments

These follow SRS §15.4 and are checked in code review:

- No network requests the application didn't ask for. Fonts load only from URLs the application configures.
- No evaluation of data: font metadata, keyboard layouts and configuration are validated as data and never executed. ESLint forbids `eval` and `new Function`.
- No unsafe HTML insertion: the toolkit never writes to `innerHTML`.
- Configuration merging ignores `__proto__`, `constructor` and `prototype` keys.
- Integrations work under a strict Content Security Policy, with no inline scripts or styles required.
