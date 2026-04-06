const app = require("./app");
const { PORT } = require("./config/constants");

const server = app.listen(PORT, () => {
  console.log(
    `\n🚀  Finance Dashboard API running on http://localhost:${PORT}`,
  );
  console.log(`📋  Health check: http://localhost:${PORT}/health`);
  console.log(
    `\nRun 'npm run seed' to populate the database with sample data.\n`,
  );
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM received, closing server...");
  server.close(() => process.exit(0));
});

process.on("SIGINT", () => {
  console.log("\nShutting down...");
  server.close(() => process.exit(0));
});
