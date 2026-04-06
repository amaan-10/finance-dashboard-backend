const UserModel = require("../models/user.model");
const AuthService = require("../services/auth.service");
const { success, notFound, conflict, forbidden } = require("../utils/response");

const UsersController = {
  async list(req, res) {
    const { page, limit, role, status } = req.query;
    const result = await UserModel.findAll({ page, limit, role, status });
    return success(res, result.users, 200, {
      pagination: {
        total: result.total,
        page: result.page,
        limit: result.limit,
        totalPages: Math.ceil(result.total / result.limit),
      },
    });
  },

  async getOne(req, res) {
    const user = await UserModel.findById(req.params.id);
    if (!user) return notFound(res, "User not found");
    return success(res, UserModel.safeUser(user));
  },

  async update(req, res) {
    const user = await UserModel.findById(req.params.id);
    if (!user) return notFound(res, "User not found");

    if (req.user.role !== "admin") {
      if (req.user.id !== req.params.id)
        return forbidden(res, "Cannot modify another user");
      if (req.body.role || req.body.status)
        return forbidden(res, "Cannot change role or status");
    }

    const fields = { ...req.body };
    if (fields.password) {
      fields.password_hash = await AuthService.hashPassword(fields.password);
      delete fields.password;
    }

    if (fields.email && fields.email !== user.email) {
      const existing = await UserModel.findByEmail(fields.email);
      if (existing) return conflict(res, "Email already in use");
    }

    const updated = await UserModel.update(req.params.id, fields);
    return success(res, UserModel.safeUser(updated));
  },

  async delete(req, res) {
    const user = await UserModel.findById(req.params.id);
    if (!user) return notFound(res, "User not found");

    if (req.user.id === req.params.id)
      return forbidden(res, "Cannot delete your own account");

    await AuthService.revokeAllUserTokens(req.params.id);
    await UserModel.delete(req.params.id);

    return success(res, { message: "User deleted successfully" });
  },
};

module.exports = UsersController;
