import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const USERS_FILE = path.join(__dirname, "..", "..", "data", "users.json");

const SCRYPT_KEYLEN = 64;

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
}

function createUser(username, password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = hashPassword(password, salt);
  return { username, salt, hash };
}

class AuthService {
  constructor() {
    this.users = this.loadUsers();
  }

  loadUsers() {
    if (!fs.existsSync(USERS_FILE)) {
      // Seed a handful of accounts so the server is usable (and multi-user
      // testable) out of the box. Change/remove these before any real deployment.
      const seed = [
        createUser("admin", "admin123"),
        createUser("alice", "alice123"),
        createUser("bob", "bob123"),
        createUser("carol", "carol123"),
      ];
      fs.mkdirSync(path.dirname(USERS_FILE), { recursive: true });
      fs.writeFileSync(USERS_FILE, JSON.stringify(seed, null, 2));
      console.log(
        `[AUTH] Seeded default users in ${USERS_FILE}: ${seed.map((u) => u.username).join(", ")} (see docs/services/auth.service.md for passwords)`,
      );
      return seed;
    }

    return JSON.parse(fs.readFileSync(USERS_FILE, "utf8"));
  }

  verify(username, password) {
    const user = this.users.find(
      (u) => u.username.toLowerCase() === (username || "").toLowerCase(),
    );
    if (!user) return false;

    const candidate = hashPassword(password || "", user.salt);
    const expected = Buffer.from(user.hash, "hex");
    const actual = Buffer.from(candidate, "hex");

    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  }
}

export default AuthService;
