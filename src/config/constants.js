module.exports = {
  JWT_SECRET:
    process.env.JWT_SECRET ||
    "finance-dashboard-super-secret-key-change-in-production",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "15m",
  REFRESH_TOKEN_EXPIRES_IN: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  PORT: process.env.PORT || 3000,

  ROLES: {
    ADMIN: "admin",
    ANALYST: "analyst",
    VIEWER: "viewer",
  },

  // What each role is allowed to do
  PERMISSIONS: {
    admin: [
      "users:create",
      "users:read",
      "users:update",
      "users:delete",
      "records:create",
      "records:read",
      "records:update",
      "records:delete",
      "dashboard:read",
    ],
    analyst: ["records:read", "dashboard:read"],
    viewer: ["dashboard:read"],
  },

  CATEGORIES: [
    "salary",
    "freelance",
    "investment",
    "rental",
    "food",
    "transport",
    "utilities",
    "healthcare",
    "entertainment",
    "education",
    "shopping",
    "travel",
    "insurance",
    "tax",
    "other",
  ],

  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
};
