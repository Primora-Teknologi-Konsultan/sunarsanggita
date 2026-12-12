import "dotenv/config";
import { NotificationChannel } from "@prisma/client";
import Joi from "joi";

function integerList(defaultValue: string, step = 1) {
  const items = Joi.array().items(Joi.number().integer().min(step).max(2_147_483_647).multiple(step)).min(1).unique();
  return Joi.string().default(defaultValue).custom((input: string, helpers) => {
    const { error } = items.validate(input.split(",").map((item) => item.trim()));
    return error ? helpers.message({ custom: "{{#label}}: " + error.message }) : input;
  });
}

function parseIntegerList(input: string): number[] {
  return input.split(",").map(Number);
}

const schema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "test", "production").default("development"),
  PORT: Joi.number().port().default(3000),
  DATABASE_URL: Joi.string().required(),
  FRONTEND_URL: Joi.string().uri().default("http://localhost:5173"),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default("8h"),
  LESSON_DURATIONS_MINUTES: integerList("30,60,90,120", 30),
  REMINDER_OFFSETS_HOURS: integerList("24,12,6,4,2"),
  NOTIFICATION_CHANNEL: Joi.string()
    .valid(NotificationChannel.IN_APP, NotificationChannel.WHATSAPP)
    .default(NotificationChannel.IN_APP),
  WAHA_BASE_URL: Joi.string().uri().allow("").optional(),
  WAHA_API_KEY: Joi.string().allow("").optional(),
  WAHA_SESSION: Joi.string().trim().default("default"),
  WAHA_WEBHOOK_HMAC_KEY: Joi.string().allow("").optional(),
  AI_SERVICE_BASE_URL: Joi.string().uri().allow("").optional(),
  AI_SERVICE_TOKEN: Joi.string().allow("").optional(),
  AI_SERVICE_CLASSIFY_PATH: Joi.string().trim().default("/predict/intent"),
}).unknown(true);

const { value, error } = schema.validate(process.env, { abortEarly: false });

if (error) {
  throw new Error(`Konfigurasi environment tidak valid: ${error.message}`);
}

export const env = {
  nodeEnv: value.NODE_ENV as string,
  port: value.PORT as number,
  databaseUrl: value.DATABASE_URL as string,
  frontendUrl: value.FRONTEND_URL as string,
  jwtSecret: value.JWT_SECRET as string,
  jwtExpiresIn: value.JWT_EXPIRES_IN as string,
  lessonDurationsMinutes: parseIntegerList(value.LESSON_DURATIONS_MINUTES),
  reminderOffsetsHours: parseIntegerList(value.REMINDER_OFFSETS_HOURS),
  notificationChannel: value.NOTIFICATION_CHANNEL as NotificationChannel,
  wahaBaseUrl: String(value.WAHA_BASE_URL ?? "").replace(/\/$/, ""),
  wahaApiKey: String(value.WAHA_API_KEY ?? ""),
  wahaSession: value.WAHA_SESSION as string,
  wahaWebhookHmacKey: String(value.WAHA_WEBHOOK_HMAC_KEY ?? ""),
  aiServiceBaseUrl: String(value.AI_SERVICE_BASE_URL ?? "").replace(/\/$/, ""),
  aiServiceToken: String(value.AI_SERVICE_TOKEN ?? ""),
  aiServiceClassifyPath: `/${String(value.AI_SERVICE_CLASSIFY_PATH ?? "/predict/intent").replace(/^\/+/, "")}`,
};
