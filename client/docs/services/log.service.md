# services/log.service.js

Local file-based logger for login attempts.

## Export

- `logLoginAttempt({ ip, username })` — appends one line to `client/logs/login.log`:
  ```
  2026-07-22T21:19:07.839Z user="ayman" ip=127.0.0.1
  ```
  Creates `client/logs/` if it doesn't exist yet.

## Security note

The password is deliberately **never** passed to or written by this function — only `ip` and `username` are logged. Callers must not extend this to include the password.
