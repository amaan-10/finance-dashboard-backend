const db = require("../config/database");
const { v4: uuidv4 } = require("uuid");

const UserModel = {
  async create({ name, email, passwordHash, role = "viewer" }) {
    const id = uuidv4();
    const now = new Date().toISOString().replace("T", " ").slice(0, 19);
    await db.run(
      `INSERT INTO users (id, name, email, password_hash, role, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`,
      [id, name, email, passwordHash, role, now, now],
    );
    return {
      id,
      name,
      email,
      password_hash: passwordHash,
      role,
      status: "active",
      created_at: now,
      updated_at: now,
    };
  },

  async findById(id) {
    return db.get("SELECT * FROM users WHERE id = ?", [id]);
  },

  async findByEmail(email) {
    return db.get("SELECT * FROM users WHERE email = ?", [email]);
  },

  async findAll({ page = 1, limit = 20, role, status } = {}) {
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (role) {
      conditions.push("role = ?");
      params.push(role);
    }
    if (status) {
      conditions.push("status = ?");
      params.push(status);
    }

    const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const countRow = await db.get(
      `SELECT COUNT(*) as count FROM users ${where}`,
      params,
    );
    const users = await db.all(
      `SELECT id, name, email, role, status, created_at, updated_at
       FROM users ${where}
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    return { users, total: countRow.count, page, limit };
  },

  async update(id, fields) {
    const allowed = ["name", "email", "role", "status", "password_hash"];
    const updates = [];
    const params = [];

    for (const [key, val] of Object.entries(fields)) {
      if (allowed.includes(key)) {
        updates.push(`${key} = ?`);
        params.push(val);
      }
    }

    if (!updates.length) return this.findById(id);

    updates.push("updated_at = datetime('now')");
    params.push(id);

    await db.run(`UPDATE users SET ${updates.join(", ")} WHERE id = ?`, params);
    return this.findById(id);
  },

  async delete(id) {
    return db.run("DELETE FROM users WHERE id = ?", [id]);
  },

  safeUser(user) {
    if (!user) return null;
    const { password_hash, ...safe } = user;
    return safe;
  },
};

module.exports = UserModel;
