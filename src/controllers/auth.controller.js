const AuthService = require("../services/auth.service");
const UserModel = require("../models/user.model");
const {
  success,
  created,
  error,
  unauthorized,
  conflict,
} = require("../utils/response");

const AuthController = {
  async register(req, res) {
    const { name, email, password, role } = req.body;

    const existing = await UserModel.findByEmail(email);
    if (existing) return conflict(res, "Email already registered");

    const passwordHash = await AuthService.hashPassword(password);
    const assignedRole =
      req.user?.role === "admin" ? role || "viewer" : "viewer";

    const user = await UserModel.create({
      name,
      email,
      passwordHash,
      role: assignedRole,
    });
    const accessToken = AuthService.generateAccessToken(user);
    const refreshToken = await AuthService.generateRefreshToken(user.id);

    return created(res, {
      user: UserModel.safeUser(user),
      accessToken,
      refreshToken,
    });
  },

  async login(req, res) {
    const { email, password } = req.body;

    const user = await UserModel.findByEmail(email);
    if (!user) return unauthorized(res, "Invalid email or password");
    if (user.status !== "active")
      return unauthorized(res, "Account is inactive");

    const valid = await AuthService.comparePassword(
      password,
      user.password_hash,
    );
    if (!valid) return unauthorized(res, "Invalid email or password");

    const accessToken = AuthService.generateAccessToken(user);
    const refreshToken = await AuthService.generateRefreshToken(user.id);

    return success(res, {
      user: UserModel.safeUser(user),
      accessToken,
      refreshToken,
    });
  },

  async refresh(req, res) {
    const { refreshToken } = req.body;
    try {
      const result = await AuthService.refreshAccessToken(refreshToken);
      return success(res, result);
    } catch (err) {
      return unauthorized(res, err.message);
    }
  },

  async logout(req, res) {
    const { refreshToken } = req.body;
    if (refreshToken) {
      try {
        await AuthService.revokeRefreshToken(refreshToken);
      } catch (_) {}
    }
    return success(res, { message: "Logged out successfully" });
  },

  async me(req, res) {
    return success(res, req.user);
  },
};

module.exports = AuthController;
