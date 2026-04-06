const request = require("supertest");
const path = require("path");
const fs = require("fs");

process.env.DB_PATH = path.join(__dirname, "../data/test.db");

const app = require("../src/app");
const db = require("../src/config/database");

async function createAndLogin(role = "admin") {
  const AuthService = require("../src/services/auth.service");
  const UserModel = require("../src/models/user.model");

  const email = `${role}-${Date.now()}@test.com`;
  const hash = await AuthService.hashPassword("Test@1234");
  await UserModel.create({
    name: `Test ${role}`,
    email,
    passwordHash: hash,
    role,
  });

  const res = await request(app)
    .post("/api/auth/login")
    .send({ email, password: "Test@1234" });
  return { token: res.body.data.accessToken };
}

beforeAll(async () => {
  await db.ready;
});

beforeEach(async () => {
  await db.run("DELETE FROM refresh_tokens");
  await db.run("DELETE FROM financial_records");
  await db.run("DELETE FROM users");
});

afterAll(async () => {
  await db.close();
  const dbPath = process.env.DB_PATH;
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
});

// Auth
describe("POST /api/auth/register", () => {
  it("creates a new viewer user", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "New User",
      email: "new@test.com",
      password: "Test@1234",
    });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe("viewer");
    expect(res.body.data.accessToken).toBeDefined();
  });

  it("rejects duplicate email", async () => {
    const payload = {
      name: "User",
      email: "dup@test.com",
      password: "Test@1234",
    };
    await request(app).post("/api/auth/register").send(payload);
    const res = await request(app).post("/api/auth/register").send(payload);
    expect(res.status).toBe(409);
  });

  it("rejects weak password", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "User",
      email: "weak@test.com",
      password: "123",
    });
    expect(res.status).toBe(400);
  });
});

describe("POST /api/auth/login", () => {
  it("returns tokens on valid credentials", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Login User",
      email: "login@test.com",
      password: "Test@1234",
    });
    const res = await request(app).post("/api/auth/login").send({
      email: "login@test.com",
      password: "Test@1234",
    });
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeDefined();
  });

  it("rejects wrong password", async () => {
    await request(app).post("/api/auth/register").send({
      name: "User",
      email: "auth@test.com",
      password: "Test@1234",
    });
    const res = await request(app).post("/api/auth/login").send({
      email: "auth@test.com",
      password: "WrongPass",
    });
    expect(res.status).toBe(401);
  });
});

// Records
describe("Financial Records", () => {
  it("admin can create a record", async () => {
    const { token } = await createAndLogin("admin");
    const res = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: 5000,
        type: "income",
        category: "salary",
        date: "2024-01-15",
      });
    expect(res.status).toBe(201);
    expect(res.body.data.amount).toBe(5000);
  });

  it("analyst can read records but not create", async () => {
    const { token } = await createAndLogin("analyst");

    const getRes = await request(app)
      .get("/api/records")
      .set("Authorization", `Bearer ${token}`);
    expect(getRes.status).toBe(200);

    const postRes = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: 100,
        type: "income",
        category: "salary",
        date: "2024-01-01",
      });
    expect(postRes.status).toBe(403);
  });

  it("viewer cannot read records", async () => {
    const { token } = await createAndLogin("viewer");
    const res = await request(app)
      .get("/api/records")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it("soft-deletes a record", async () => {
    const { token } = await createAndLogin("admin");
    const createRes = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: 1000,
        type: "expense",
        category: "food",
        date: "2024-01-10",
      });

    const id = createRes.body.data.id;

    const delRes = await request(app)
      .delete(`/api/records/${id}`)
      .set("Authorization", `Bearer ${token}`);
    expect(delRes.status).toBe(200);

    const getRes = await request(app)
      .get(`/api/records/${id}`)
      .set("Authorization", `Bearer ${token}`);
    expect(getRes.status).toBe(404);
  });

  it("filters records by type", async () => {
    const { token } = await createAndLogin("admin");
    await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: 100,
        type: "income",
        category: "salary",
        date: "2024-01-01",
      });
    await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: 50,
        type: "expense",
        category: "food",
        date: "2024-01-02",
      });

    const res = await request(app)
      .get("/api/records?type=income")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.every((r) => r.type === "income")).toBe(true);
  });
});

// Dashboard
describe("Dashboard", () => {
  it("returns summary with correct totals", async () => {
    const { token } = await createAndLogin("admin");
    await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: 10000,
        type: "income",
        category: "salary",
        date: "2024-01-01",
      });
    await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${token}`)
      .send({
        amount: 3000,
        type: "expense",
        category: "food",
        date: "2024-01-05",
      });

    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.totalIncome).toBe(10000);
    expect(res.body.data.totalExpenses).toBe(3000);
    expect(res.body.data.netBalance).toBe(7000);
  });

  it("viewer can access dashboard", async () => {
    const { token } = await createAndLogin("viewer");
    const res = await request(app)
      .get("/api/dashboard/overview")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(200);
  });
});

// Access Control
describe("Access Control", () => {
  it("rejects unauthenticated requests", async () => {
    const res = await request(app).get("/api/records");
    expect(res.status).toBe(401);
  });

  it("viewer cannot access user list", async () => {
    const { token } = await createAndLogin("viewer");
    const res = await request(app)
      .get("/api/users")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBe(403);
  });

  it("analyst cannot delete records", async () => {
    const { token: adminToken } = await createAndLogin("admin");
    const { token: analystToken } = await createAndLogin("analyst");

    const createRes = await request(app)
      .post("/api/records")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        amount: 500,
        type: "income",
        category: "salary",
        date: "2024-01-01",
      });

    const id = createRes.body.data.id;
    const delRes = await request(app)
      .delete(`/api/records/${id}`)
      .set("Authorization", `Bearer ${analystToken}`);
    expect(delRes.status).toBe(403);
  });
});
