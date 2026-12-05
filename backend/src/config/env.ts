import "dotenv/config";
import Joi from "joi";

const schema = Joi.object({
  NODE_ENV: Joi.string().valid("development", "test", "production").default("development"),
  PORT: Joi.number().port().default(3000),
  DATABASE_URL: Joi.string().required(),
  FRONTEND_URL: Joi.string().uri().default("http://localhost:5173"),
  JWT_SECRET: Joi.string().min(32).required(),
  JWT_EXPIRES_IN: Joi.string().default("8h"),
  WAHA_BASE_URL: Joi.string().uri().allow("").optional(),
  WAHA_API_KEY: Joi.string().allow("").optional(),
  WAHA_SESSION: Joi.string().trim().default("default"),
  WAHA_WEBHOOK_HMAC_KEY: Joi.string().allow("").optional(),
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
  wahaBaseUrl: String(value.WAHA_BASE_URL ?? "").replace(/\/$/, ""),
  wahaApiKey: String(value.WAHA_API_KEY ?? ""),
  wahaSession: value.WAHA_SESSION as string,
  wahaWebhookHmacKey: String(value.WAHA_WEBHOOK_HMAC_KEY ?? ""),
};
