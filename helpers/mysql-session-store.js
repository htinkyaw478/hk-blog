// helpers/mysql-session-store.js
const session = require("express-session");

/**
 * Lightweight MySQL-backed express-session Store using the existing mysql2 pool.
 * Keeps user sessions persisted across nodemon/server restarts and route navigations.
 */
class MySQLSessionStore extends session.Store {
  constructor(pool, options = {}) {
    super();
    this.pool = pool;
    this.ttlMs = options.ttlMs || 7 * 24 * 60 * 60 * 1000;
    this.ready = this.ensureTable();
  }

  async ensureTable() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS sessions (
        session_id VARCHAR(128) NOT NULL PRIMARY KEY,
        expires BIGINT UNSIGNED NOT NULL,
        data MEDIUMTEXT NOT NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `);
  }

  computeExpires(sess) {
    if (sess && sess.cookie && sess.cookie.expires) {
      return new Date(sess.cookie.expires).getTime();
    }
    if (sess && sess.cookie && typeof sess.cookie.maxAge === "number") {
      return Date.now() + sess.cookie.maxAge;
    }
    return Date.now() + this.ttlMs;
  }

  async get(sid, cb) {
    try {
      await this.ready;
      const [rows] = await this.pool.query(
        "SELECT data, expires FROM sessions WHERE session_id = ? LIMIT 1",
        [sid]
      );
      if (!rows || rows.length === 0) return cb(null, null);

      const row = rows[0];
      if (Number(row.expires) < Date.now()) {
        await this.pool.query("DELETE FROM sessions WHERE session_id = ?", [sid]);
        return cb(null, null);
      }

      return cb(null, JSON.parse(row.data));
    } catch (err) {
      return cb(err);
    }
  }

  async set(sid, sess, cb) {
    try {
      await this.ready;
      const expires = this.computeExpires(sess);
      const data = JSON.stringify(sess);
      await this.pool.query(
        `INSERT INTO sessions (session_id, expires, data)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE expires = VALUES(expires), data = VALUES(data)`,
        [sid, expires, data]
      );
      return cb && cb(null);
    } catch (err) {
      return cb && cb(err);
    }
  }

  async destroy(sid, cb) {
    try {
      await this.ready;
      await this.pool.query("DELETE FROM sessions WHERE session_id = ?", [sid]);
      return cb && cb(null);
    } catch (err) {
      return cb && cb(err);
    }
  }

  async touch(sid, sess, cb) {
    try {
      await this.ready;
      const expires = this.computeExpires(sess);
      await this.pool.query(
        "UPDATE sessions SET expires = ? WHERE session_id = ?",
        [expires, sid]
      );
      return cb && cb(null);
    } catch (err) {
      return cb && cb(err);
    }
  }
}

module.exports = MySQLSessionStore;
