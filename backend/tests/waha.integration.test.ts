import { createHmac } from "node:crypto";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { wahaService } from "../src/services/waha.service.js";

const original = {
  baseUrl: env.wahaBaseUrl,
  apiKey: env.wahaApiKey,
  session: env.wahaSession,
  hmacKey: env.wahaWebhookHmacKey,
};

afterEach(() => {
  env.wahaBaseUrl = original.baseUrl;
  env.wahaApiKey = original.apiKey;
  env.wahaSession = original.session;
  env.wahaWebhookHmacKey = original.hmacKey;
  vi.unstubAllGlobals();
});

describe("WAHA integration", () => {
  it("sends the expected WAHA payload using an international phone number", async () => {
    env.wahaBaseUrl = "http://waha:3000";
    env.wahaApiKey = "test-api-key";
    env.wahaSession = "default";
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: "message-123" }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(wahaService.sendText("+62 812-3456-7890", "Tes pesan")).resolves.toEqual({ messageId: "message-123" });
    expect(fetchMock).toHaveBeenCalledWith("http://waha:3000/api/sendText", expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ "X-Api-Key": "test-api-key" }),
      body: JSON.stringify({ session: "default", chatId: "6281234567890@c.us", text: "Tes pesan" }),
    }));
  });

  it("accepts a webhook with a valid SHA-512 HMAC", async () => {
    env.wahaWebhookHmacKey = "test-hmac-secret";
    env.wahaSession = "default";
    const payload = JSON.stringify({ event: "message", session: "default", payload: { body: "Halo" } });
    const signature = createHmac("sha512", env.wahaWebhookHmacKey).update(payload).digest("hex");
    const response = await request(app)
      .post("/api/webhooks/waha")
      .set("Content-Type", "application/json")
      .set("X-Webhook-Hmac", signature)
      .set("X-Webhook-Hmac-Algorithm", "sha512")
      .set("X-Webhook-Timestamp", String(Date.now()))
      .send(payload);
    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ success: true, event: "message" });
  });

  it("rejects a webhook with an invalid HMAC", async () => {
    env.wahaWebhookHmacKey = "test-hmac-secret";
    const response = await request(app)
      .post("/api/webhooks/waha")
      .set("Content-Type", "application/json")
      .set("X-Webhook-Hmac", "0".repeat(128))
      .set("X-Webhook-Hmac-Algorithm", "sha512")
      .set("X-Webhook-Timestamp", String(Date.now()))
      .send(JSON.stringify({ event: "message", session: "default", payload: {} }));
    expect(response.status).toBe(401);
  });
});
