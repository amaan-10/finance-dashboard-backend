const db = require("../config/database");
const { v4: uuidv4 } = require("uuid");

const RecordModel = {
  async create({ userId, amount, type, category, date, notes }) {
    const id = uuidv4();
    const now = new Date().toISOString().replace("T", " ").slice(0, 19);
    await db.run(
      `INSERT INTO financial_records (id, user_id, amount, type, category, date, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, userId, amount, type, category, date, notes || null, now, now],
    );
    return {
      id,
      user_id: userId,
      amount,
      type,
      category,
      date,
      notes: notes || null,
      deleted_at: null,
      created_at: now,
      updated_at: now,
    };
  },

  async findById(id) {
    return db.get(
      `SELECT r.*, u.name as user_name
       FROM financial_records r
       LEFT JOIN users u ON u.id = r.user_id
       WHERE r.id = ? AND r.deleted_at IS NULL`,
      [id],
    );
  },

  async findAll({
    page = 1,
    limit = 20,
    type,
    category,
    startDate,
    endDate,
    userId,
    search,
  } = {}) {
    const offset = (page - 1) * limit;
    const conditions = ["r.deleted_at IS NULL"];
    const params = [];

    if (type) {
      conditions.push("r.type = ?");
      params.push(type);
    }
    if (category) {
      conditions.push("r.category = ?");
      params.push(category);
    }
    if (startDate) {
      conditions.push("r.date >= ?");
      params.push(startDate);
    }
    if (endDate) {
      conditions.push("r.date <= ?");
      params.push(endDate);
    }
    if (userId) {
      conditions.push("r.user_id = ?");
      params.push(userId);
    }
    if (search) {
      conditions.push("(r.notes LIKE ? OR r.category LIKE ?)");
      params.push(`%${search}%`, `%${search}%`);
    }

    const where = `WHERE ${conditions.join(" AND ")}`;

    const countRow = await db.get(
      `SELECT COUNT(*) as count FROM financial_records r ${where}`,
      params,
    );

    const records = await db.all(
      `SELECT r.*, u.name as user_name
       FROM financial_records r
       LEFT JOIN users u ON u.id = r.user_id
       ${where}
       ORDER BY r.date DESC, r.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    const total = countRow.count;
    return {
      records,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  },

  async update(id, fields) {
    const allowed = ["amount", "type", "category", "date", "notes"];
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

    await db.run(
      `UPDATE financial_records SET ${updates.join(", ")}
       WHERE id = ? AND deleted_at IS NULL`,
      params,
    );
    return this.findById(id);
  },

  async softDelete(id) {
    return db.run(
      `UPDATE financial_records SET deleted_at = datetime('now')
       WHERE id = ? AND deleted_at IS NULL`,
      [id],
    );
  },

  // ── Analytics ──────────────────────────────────────────────────────────────

  async getSummary({ startDate, endDate } = {}) {
    const conditions = ["deleted_at IS NULL"];
    const params = [];

    if (startDate) {
      conditions.push("date >= ?");
      params.push(startDate);
    }
    if (endDate) {
      conditions.push("date <= ?");
      params.push(endDate);
    }

    return db.get(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0) AS total_income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS total_expenses,
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE -amount END), 0) AS net_balance,
        COUNT(*) AS total_records
       FROM financial_records
       WHERE ${conditions.join(" AND ")}`,
      params,
    );
  },

  async getCategoryTotals({ type, startDate, endDate } = {}) {
    const conditions = ["deleted_at IS NULL"];
    const params = [];

    if (type) {
      conditions.push("type = ?");
      params.push(type);
    }
    if (startDate) {
      conditions.push("date >= ?");
      params.push(startDate);
    }
    if (endDate) {
      conditions.push("date <= ?");
      params.push(endDate);
    }

    return db.all(
      `SELECT category, type, SUM(amount) AS total, COUNT(*) AS count
       FROM financial_records
       WHERE ${conditions.join(" AND ")}
       GROUP BY category, type
       ORDER BY total DESC`,
      params,
    );
  },

  async getMonthlyTrends({ year } = {}) {
    const yearFilter = year
      ? `AND strftime('%Y', date) = ?`
      : `AND strftime('%Y', date) = strftime('%Y', 'now')`;
    const params = year ? [String(year)] : [];

    return db.all(
      `SELECT
        strftime('%Y-%m', date) AS month,
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expenses,
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE -amount END), 0) AS net
       FROM financial_records
       WHERE deleted_at IS NULL ${yearFilter}
       GROUP BY month
       ORDER BY month ASC`,
      params,
    );
  },

  async getRecentActivity(limit = 10) {
    return db.all(
      `SELECT r.*, u.name as user_name
       FROM financial_records r
       LEFT JOIN users u ON u.id = r.user_id
       WHERE r.deleted_at IS NULL
       ORDER BY r.created_at DESC
       LIMIT ?`,
      [limit],
    );
  },

  async getWeeklyTrends() {
    return db.all(
      `SELECT
        strftime('%Y-W%W', date) AS week,
        COALESCE(SUM(CASE WHEN type = 'income'  THEN amount ELSE 0 END), 0) AS income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expenses
       FROM financial_records
       WHERE deleted_at IS NULL
         AND date >= date('now', '-12 weeks')
       GROUP BY week
       ORDER BY week ASC`,
      [],
    );
  },
};

module.exports = RecordModel;
