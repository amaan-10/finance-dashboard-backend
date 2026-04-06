const AuthService = require("../services/auth.service");
const UserModel = require("../models/user.model");
const { PERMISSIONS } = require("../config/constants");
const { unauthorized, forbidden } = require("../utils/response");

async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    return unauthorized(res, "Missing or invalid Authorization header");
  }

  const token = header.slice(7);

  try {
    const payload = AuthService.verifyAccessToken(token);
    const user = await UserModel.findById(payload.sub);
    if (!user || user.status !== "active") {
      return unauthorized(res, "Account is inactive or not found");
    }
    req.user = UserModel.safeUser(user);
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return unauthorized(res, "Access token expired");
    }
    return unauthorized(res, "Invalid access token");
  }
}

function authorize(permission) {
  return (req, res, next) => {
    const userPermissions = PERMISSIONS[req.user?.role] || [];
    if (!userPermissions.includes(permission)) {
      return forbidden(res, `Permission denied: requires '${permission}'`);
    }
    next();
  };
}

module.exports = { authenticate, authorize };
