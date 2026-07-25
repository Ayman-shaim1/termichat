# services/log.service.js

Server-side login audit log — distinct from the client's local `login.log`.

## Export

- `logLoginAttempt({ ip, username, success })` — appends one line to `server/logs/login.log`:
  ```
  2026-07-22T22:01:20.111Z [FAIL] user="admin" ip=::1
  2026-07-22T22:01:20.616Z [OK] user="admin" ip=::1
  ```
  Creates `server/logs/` if missing. Records **every** attempt, success or failure, with the real socket IP (`user.ip` from [user.service.md](user.service.md)) — this is the authoritative record, unlike the client's log which only records attempts the client itself made and only after a successful `login_ok`.

## Security note

Password is never passed in or logged — only `ip`, `username`, and pass/fail.
