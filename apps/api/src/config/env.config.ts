import * as Joi from 'joi';

export const envSchema = Joi.object({
  PORT: Joi.number().default(3000),
  DATABASE_URL: Joi.string().required(),
  REDIS_URL: Joi.string().required(),
  RAZORPAY_WEBHOOK_SECRET: Joi.string().required(),
  RAZORPAY_KEY_ID: Joi.string().optional(),
  RAZORPAY_KEY_SECRET: Joi.string().optional(),
  RSA_PRIVATE_KEY: Joi.string().required(),
  RSA_PUBLIC_KEY: Joi.string().required(),
  JWT_SECRET: Joi.string().required(),
  HTTPS_KEY_FILE: Joi.string().optional(),
  HTTPS_CERT_FILE: Joi.string().optional(),
  DEV_OPS_ENABLED: Joi.string().valid('true', 'false').optional(),
});
