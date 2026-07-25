import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LOG_DIR = path.join(__dirname, '..', '..', 'logs');
const LOG_FILE = path.join(LOG_DIR, 'login.log');

// Appends a login attempt to client/logs/login.log. The password is never written.
export function logLoginAttempt({ ip, username }) {
  if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });

  const line = `${new Date().toISOString()} user="${username}" ip=${ip}\n`;
  fs.appendFileSync(LOG_FILE, line);
}
