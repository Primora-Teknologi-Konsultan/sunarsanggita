import { createHmac } from "node:crypto";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { prisma } from "../src/lib/prisma.js";
import { wahaService } from "../src/services/waha.service.js";

const original = {
  baseUrl: env.wahaBaseUrl,
  apiKey: env.wahaApiKey,
  session: env.wahaSession,
  hmacKey: env.wahaWebhookHmacKey,
  aiServiceBaseUrl: env.aiServiceBaseUrl,
  aiServiceToken: env.aiServiceToken,
  aiServiceClassifyPath: env.aiServiceClassifyPath,
};

const signWebhook = (payload: string, secret: string) =>
  createHmac("sha512", secret).update(payload).digest("hex");

afterEach(() => {
  env.wahaBaseUrl = original.baseUrl;
  env.wahaApiKey = original.apiKey;
  env.wahaSession = original.session;
  env.wahaWebhookHmacKey = original.hmacKey;
  env.aiServiceBaseUrl = original.aiServiceBaseUrl;
  env.aiServiceToken = original.aiServiceToken;
  env.aiServiceClassifyPath = original.aiServiceClassifyPath;
  vi.restoreAllMocks();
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

  it("stores an incoming guardian message, classifies it via AI service with token, and saves the result", async () => {
    env.wahaWebhookHmacKey = "test-hmac-secret";
    env.wahaSession = "default";
    env.aiServiceBaseUrl = "http://ai-service:8000";
    env.aiServiceToken = "ai-internal-token";
    env.aiServiceClassifyPath = "/predict/intent";

    const guardianSpy = vi.spyOn(prisma.guardian, "findUnique").mockResolvedValue({ id: "guardian-1" } as never);
    const findMsgSpy = vi.spyOn(prisma.guardianMessage, "findUnique").mockResolvedValue(null);
    const createMsgSpy = vi.spyOn(prisma.guardianMessage, "create").mockResolvedValue({
      id: "msg-1",
      guardianId: "guardian-1",
      wahaSession: "default",
      externalMessageId: "wamid-1",
      body: "Anak saya izin tidak masuk hari ini",
      receivedAt: new Date(1_797_032_421_000),
      classification: null,
      classifiedAt: null,
      model: null,
    });
    const updateMsgSpy = vi.spyOn(prisma.guardianMessage, "update").mockResolvedValue({
      id: "msg-1",
      guardianId: "guardian-1",
      wahaSession: "default",
      externalMessageId: "wamid-1",
      body: "Anak saya izin tidak masuk hari ini",
      receivedAt: new Date(1_797_032_421_000),
      classification: "IZIN_TIDAK_HADIR",
      classifiedAt: new Date(),
      model: "indobert-intent-v1",
    });

    const fetchMock = vi.fn().mockResolvedValue(new Response(
      JSON.stringify({
        intent: "IZIN_TIDAK_HADIR",
        model_name: "indobert-intent-v1",
        confidence: 0.94,
        is_out_of_domain: false,
        needs_manual_review: false,
        suggested_action: "review_by_admin",
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    ));
    vi.stubGlobal("fetch", fetchMock);

    const payload = JSON.stringify({
      event: "message",
      session: "default",
      payload: {
        id: "wamid-1",
        from: "6281234567890@c.us",
        fromMe: false,
        body: "Anak saya izin tidak masuk hari ini",
        timestamp: 1_797_032_421,
      },
    });

    const response = await request(app)
      .post("/api/webhooks/waha")
      .set("Content-Type", "application/json")
      .set("X-Webhook-Hmac", signWebhook(payload, env.wahaWebhookHmacKey))
      .set("X-Webhook-Hmac-Algorithm", "sha512")
      .set("X-Webhook-Timestamp", String(Date.now()))
      .send(payload);

    expect(response.status).toBe(202);
    expect(guardianSpy).toHaveBeenCalledWith({ where: { whatsapp: "6281234567890" }, select: { id: true } });
    expect(findMsgSpy).toHaveBeenCalledOnce();
    expect(createMsgSpy).toHaveBeenCalledWith({
      data: {
        guardianId: "guardian-1",
        wahaSession: "default",
        externalMessageId: "wamid-1",
        body: "Anak saya izin tidak masuk hari ini",
        receivedAt: new Date(1_797_032_421_000),
      },
    });
    expect(fetchMock).toHaveBeenCalledWith("http://ai-service:8000/predict/intent", expect.objectContaining({
      method: "POST",
      headers: expect.objectContaining({ "X-Internal-Key": "ai-internal-token" }),
      body: JSON.stringify({ text: "Anak saya izin tidak masuk hari ini" }),
    }));
    expect(updateMsgSpy).toHaveBeenCalledWith({
      where: { id: "msg-1" },
      data: expect.objectContaining({
        classification: "IZIN_TIDAK_HADIR",
        model: "indobert-intent-v1",
        classifiedAt: expect.any(Date),
      }),
    });
  });

  it("still stores the incoming message and returns 202 when AI service fails", async () => {
    env.wahaWebhookHmacKey = "test-hmac-secret";
    env.wahaSession = "default";
    env.aiServiceBaseUrl = "http://ai-service:8000";

    vi.spyOn(prisma.guardian, "findUnique").mockResolvedValue(null);
    vi.spyOn(prisma.guardianMessage, "findUnique").mockResolvedValue(null);
    const createMsgSpy = vi.spyOn(prisma.guardianMessage, "create").mockResolvedValue({
      id: "msg-2",
      guardianId: null,
      wahaSession: "default",
      externalMessageId: "wamid-2",
      body: "Mau reschedule jadwal",
      receivedAt: new Date(),
      classification: null,
      classifiedAt: null,
      model: null,
    });
    const updateMsgSpy = vi.spyOn(prisma.guardianMessage, "update");
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Service Unavailable", { status: 503 })));

    const payload = JSON.stringify({
      event: "message",
      session: "default",
      payload: { id: "wamid-2", from: "628999999999@c.us", body: "Mau reschedule jadwal" },
    });

    const response = await request(app)
      .post("/api/webhooks/waha")
      .set("Content-Type", "application/json")
      .set("X-Webhook-Hmac", signWebhook(payload, env.wahaWebhookHmacKey))
      .set("X-Webhook-Hmac-Algorithm", "sha512")
      .set("X-Webhook-Timestamp", String(Date.now()))
      .send(payload);

    expect(response.status).toBe(202);
    expect(createMsgSpy).toHaveBeenCalledOnce();
    expect(updateMsgSpy).not.toHaveBeenCalled();
  });

  it("ignores outgoing messages (fromMe: true) and skips duplicate classified messages", async () => {
    env.wahaWebhookHmacKey = "test-hmac-secret";
    env.wahaSession = "default";
    env.aiServiceBaseUrl = "http://ai-service:8000";

    const createMsgSpy = vi.spyOn(prisma.guardianMessage, "create");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const outgoingPayload = JSON.stringify({
      event: "message",
      session: "default",
      payload: { id: "wamid-out", from: "6281234567890@c.us", fromMe: true, body: "Pengingat les" },
    });
    const outgoingRes = await request(app)
      .post("/api/webhooks/waha")
      .set("Content-Type", "application/json")
      .set("X-Webhook-Hmac", signWebhook(outgoingPayload, env.wahaWebhookHmacKey))
      .set("X-Webhook-Hmac-Algorithm", "sha512")
      .set("X-Webhook-Timestamp", String(Date.now()))
      .send(outgoingPayload);

    expect(outgoingRes.status).toBe(202);
    expect(createMsgSpy).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();

    vi.spyOn(prisma.guardian, "findUnique").mockResolvedValue(null);
    vi.spyOn(prisma.guardianMessage, "findUnique").mockResolvedValue({
      id: "msg-dup",
      guardianId: null,
      wahaSession: "default",
      externalMessageId: "wamid-dup",
      body: "Halo",
      receivedAt: new Date(),
      classification: "LAINNYA",
      classifiedAt: new Date(),
      model: "indobert-intent-v1",
    });

    const dupPayload = JSON.stringify({
      event: "message",
      session: "default",
      payload: { id: "wamid-dup", from: "6281234567890@c.us", body: "Halo" },
    });
    const dupRes = await request(app)
      .post("/api/webhooks/waha")
      .set("Content-Type", "application/json")
      .set("X-Webhook-Hmac", signWebhook(dupPayload, env.wahaWebhookHmacKey))
      .set("X-Webhook-Hmac-Algorithm", "sha512")
      .set("X-Webhook-Timestamp", String(Date.now()))
      .send(dupPayload);

    expect(dupRes.status).toBe(202);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
