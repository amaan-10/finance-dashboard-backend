const { serverError } = require("../utils/response");

/**
 * Catches any unhandled errors thrown in route handlers.
 * Must be registered AFTER all routes (4-argument signature).
 */
function errorHandler(err, req, res, next) {
  console.error(`[ERROR] ${req.method} ${req.path}`, err);

  // Handle specific known error types
  if (err.name === "SyntaxError" && err.status === 400) {
    return res
      .status(400)
      .json({ success: false, error: "Invalid JSON in request body" });
  }

  // SQLite constraint violations
  if (err.code === "SQLITE_CONSTRAINT_UNIQUE") {
    return res
      .status(409)
      .json({
        success: false,
        error: "Duplicate entry: a record with that value already exists",
      });
  }

  if (err.code === "SQLITE_CONSTRAINT_FOREIGNKEY") {
    return res
      .status(400)
      .json({ success: false, error: "Referenced resource does not exist" });
  }

  return serverError(res, "An unexpected error occurred");
}

/**
 * 404 handler for unknown routes.
 */
function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: `Route not found: ${req.method} ${req.path}`,
  });
}

module.exports = { errorHandler, notFoundHandler };
