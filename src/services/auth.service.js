const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { v4: uuidv4 } = require("uuid");
const db = require("../config/database");
const {
  JWT_SECRET,
  JWT_EXPIRES_IN,
  REFRESH_TOKEN_EXPIRES_IN,
} = require("../config/constants");
const UserModel = require("../models/user.model");

const AuthService = {
  async hashPassword(plain) {
    return bcrypt.hash(plain, 12);
  },

  async comparePassword(plain, hash) {
    return bcrypt.compare(plain, hash);
  },

  generateAccessToken(user) {
    return jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN },
    );
  },

  async generateRefreshToken(userId) {
    const tokenId = uuidv4();
    const raw = `${userId}.${tokenId}.${Date.now()}`;
    const hash = crypto.createHash("sha256").update(raw).digest("hex");
    const expiresAt = new Date(Date.now() + REFRESH_TOKEN_EXPIRES_IN)
      .toISOString()
      .replace("T", " ")
      .slice(0, 19);

    await db.run(
      `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)`,
      [tokenId, userId, hash, expiresAt],
    );

    return Buffer.from(raw).toString("base64");
  },

  verifyAccessToken(token) {
    return jwt.verify(token, JWT_SECRET);
  },

  async refreshAccessToken(rawRefreshToken) {
    const raw = Buffer.from(rawRefreshToken, "base64").toString("utf8");
    const hash = crypto.createHash("sha256").update(raw).digest("hex");

    const stored = await db.get(
      `SELECT * FROM refresh_tokens WHERE token_hash = ? AND expires_at > datetime('now')`,
      [hash],
    );

    if (!stored) throw new Error("Invalid or expired refresh token");

    const user = await UserModel.findById(stored.user_id);
    if (!user || user.status !== "active")
      throw new Error("User not found or inactive");

    // Rotate: delete old, issue new
    await db.run("DELETE FROM refresh_tokens WHERE id = ?", [stored.id]);

    const accessToken = this.generateAccessToken(user);
    const refreshToken = await this.generateRefreshToken(user.id);

    return { accessToken, refreshToken, user: UserModel.safeUser(user) };
  },

  async revokeRefreshToken(rawRefreshToken) {
    const raw = Buffer.from(rawRefreshToken, "base64").toString("utf8");
    const hash = crypto.createHash("sha256").update(raw).digest("hex");
    return db.run("DELETE FROM refresh_tokens WHERE token_hash = ?", [hash]);
  },

  async revokeAllUserTokens(userId) {
    return db.run("DELETE FROM refresh_tokens WHERE user_id = ?", [userId]);
  },
};

module.exports = AuthService;
