/**
 * Seed script: creates default users and sample financial records.
 * Run with: node src/utils/seed.js
 */

const db = require("../config/database");
const UserModel = require("../models/user.model");
const RecordModel = require("../models/record.model");
const AuthService = require("../services/auth.service");

async function seed() {
  // Wait for schema to be ready before doing anything
  await db.ready;

  console.log("🌱  Starting database seed...");

  // ── Clear existing data ──────────────────────────────────────────────────
  await db.run("DELETE FROM refresh_tokens");
  await db.run("DELETE FROM financial_records");
  await db.run("DELETE FROM users");

  // ── Seed Users ───────────────────────────────────────────────────────────
  const users = [
    {
      name: "Alice Admin",
      email: "admin@finance.dev",
      password: "Admin@1234",
      role: "admin",
    },
    {
      name: "Ana Analyst",
      email: "analyst@finance.dev",
      password: "Analyst@1234",
      role: "analyst",
    },
    {
      name: "Victor Viewer",
      email: "viewer@finance.dev",
      password: "Viewer@1234",
      role: "viewer",
    },
  ];

  const createdUsers = [];
  for (const u of users) {
    const passwordHash = await AuthService.hashPassword(u.password);
    const user = await UserModel.create({
      name: u.name,
      email: u.email,
      passwordHash,
      role: u.role,
    });
    if (!user || !user.id) throw new Error(`Failed to create user: ${u.email}`);
    createdUsers.push(user);
    console.log(`  ✓ Created user: ${u.email} (${u.role})`);
  }

  const adminId = createdUsers[0].id;

  // ── Seed Financial Records ───────────────────────────────────────────────
  const records = [];
  const today = new Date();

  for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo--) {
    const month = new Date(
      today.getFullYear(),
      today.getMonth() - monthsAgo,
      1,
    );

    records.push({
      userId: adminId,
      amount: 85000,
      type: "income",
      category: "salary",
      date: formatDate(new Date(month.getFullYear(), month.getMonth(), 1)),
      notes: `Monthly salary - ${month.toLocaleString("default", { month: "long", year: "numeric" })}`,
    });

    if (monthsAgo % 2 === 0) {
      records.push({
        userId: adminId,
        amount: randomAmount(15000, 40000),
        type: "income",
        category: "freelance",
        date: formatDate(
          new Date(month.getFullYear(), month.getMonth(), randomDay()),
        ),
        notes: "Freelance project payment",
      });
    }

    if (monthsAgo % 3 === 0) {
      records.push({
        userId: adminId,
        amount: randomAmount(5000, 20000),
        type: "income",
        category: "investment",
        date: formatDate(new Date(month.getFullYear(), month.getMonth(), 15)),
        notes: "Dividend income",
      });
    }

    const expenseTemplates = [
      {
        category: "food",
        amount: [8000, 15000],
        count: 4,
        note: "Groceries and dining",
      },
      {
        category: "transport",
        amount: [2000, 5000],
        count: 2,
        note: "Commute and travel",
      },
      {
        category: "utilities",
        amount: [3000, 6000],
        count: 1,
        note: "Monthly utilities",
      },
      {
        category: "healthcare",
        amount: [1500, 4000],
        count: 1,
        note: "Medical expenses",
      },
      {
        category: "entertainment",
        amount: [1000, 3000],
        count: 2,
        note: "Entertainment",
      },
      {
        category: "shopping",
        amount: [3000, 10000],
        count: 2,
        note: "Shopping",
      },
    ];

    for (const tmpl of expenseTemplates) {
      for (let i = 0; i < tmpl.count; i++) {
        records.push({
          userId: adminId,
          amount: randomAmount(tmpl.amount[0], tmpl.amount[1]),
          type: "expense",
          category: tmpl.category,
          date: formatDate(
            new Date(month.getFullYear(), month.getMonth(), randomDay()),
          ),
          notes: tmpl.note,
        });
      }
    }
  }

  for (const r of records) {
    await RecordModel.create(r);
  }
  console.log(`  ✓ Created ${records.length} financial records`);

  console.log("\n✅  Seed complete!\n");
  console.log("Default credentials:");
  console.log("  admin@finance.dev    / Admin@1234");
  console.log("  analyst@finance.dev  / Analyst@1234");
  console.log("  viewer@finance.dev   / Viewer@1234");

  await db.close();
}

function formatDate(d) {
  return d.toISOString().split("T")[0];
}

function randomAmount(min, max) {
  return Math.round((Math.random() * (max - min) + min) * 100) / 100;
}

function randomDay() {
  return Math.floor(Math.random() * 28) + 1;
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
