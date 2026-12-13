import bcrypt from "bcryptjs";
import request from "supertest";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { resetLoginRateLimits } from "../src/middleware/login-rate-limit.js";

let validPasswordHash = "";

beforeAll(async () => {
  validPasswordHash = await bcrypt.hash("CorrectPassword123!", 4);
});

afterEach(() => {
  resetLoginRateLimits();
  vi.restoreAllMocks();
});

const mockAdminUsers = (usernames: string[]) => {
  vi.spyOn(prisma.user, "findUnique").mockImplementation((async (args: { where?: { username?: string } }) => {
    const username = args?.where?.username;
    if (username && usernames.includes(username)) {
      return {
        id: `user-${username}`,
        name: username,
        username,
        email: `${username}@sunar.test`,
        passwordHash: validPasswordHash,
        role: "ADMIN",
        isActive: true,
        teacher: null,
      };
    }
    return null;
  }) as never);
};

describe("Login rate limit", () => {
  it("returns 429 on the 6th failed attempt only for that IP and account, while other IPs and accounts still succeed", async () => {
    mockAdminUsers(["akun_x", "akun_y"]);

    for (let i = 0; i < 5; i += 1) {
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "198.51.100.1")
        .send({ username: "akun_x", password: "WrongPassword!" });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.1")
      .send({ username: "akun_x", password: "CorrectPassword123!" });
    expect(blocked.status).toBe(429);

    const otherIpSameAccount = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.2")
      .send({ username: "akun_x", password: "CorrectPassword123!" });
    expect(otherIpSameAccount.status).toBe(200);

    const sameIpOtherAccount = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.1")
      .send({ username: "akun_y", password: "CorrectPassword123!" });
    expect(sameIpOtherAccount.status).toBe(200);
  });

  it("resets failure count on successful login and does not count successful or invalid-schema requests", async () => {
    mockAdminUsers(["akun_reset"]);

    for (let i = 0; i < 3; i += 1) {
      const badSchema = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "198.51.100.3")
        .send({ username: "akun_reset" });
      expect(badSchema.status).toBe(400);
    }

    for (let i = 0; i < 4; i += 1) {
      const wrong = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "198.51.100.3")
        .send({ username: "akun_reset", password: "WrongPassword!" });
      expect(wrong.status).toBe(401);
    }

    const success = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.3")
      .send({ username: "akun_reset", password: "CorrectPassword123!" });
    expect(success.status).toBe(200);
    expect(success.headers["ratelimit-remaining"]).toBe("5");

    for (let i = 0; i < 4; i += 1) {
      const wrongAgain = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "198.51.100.3")
        .send({ username: "akun_reset", password: "WrongPassword!" });
      expect(wrongAgain.status).toBe(401);
    }
  });

  it("ignores spoofed leftmost X-Forwarded-For entries when behind 1 proxy hop", async () => {
    mockAdminUsers(["akun_proxy"]);

    for (let i = 0; i < 5; i += 1) {
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", `203.0.113.${10 + i}, 198.51.100.10`)
        .send({ username: "akun_proxy", password: "WrongPassword!" });
      expect(res.status).toBe(401);
    }

    const spoofedBypassAttempt = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "203.0.113.250, 198.51.100.10")
      .send({ username: "akun_proxy", password: "WrongPassword!" });
    expect(spoofedBypassAttempt.status).toBe(429);
  });

  it("enforces the looser per-IP limit (30 failures) across many accounts", async () => {
    mockAdminUsers(["akun_spray"]);

    for (let i = 0; i < 30; i += 1) {
      const res = await request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", "198.51.100.55")
        .send({ username: `spray_${i}`, password: "WrongPassword!" });
      expect(res.status).toBe(401);
    }

    const blocked = await request(app)
      .post("/api/auth/login")
      .set("X-Forwarded-For", "198.51.100.55")
      .send({ username: "akun_spray", password: "CorrectPassword123!" });
    expect(blocked.status).toBe(429);
  });
});
