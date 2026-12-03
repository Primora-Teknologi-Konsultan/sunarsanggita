import Joi from "joi";

const uuid = Joi.string().guid({ version: "uuidv4" });
const whatsapp = Joi.string().pattern(/^62\d{8,13}$/).messages({
  "string.pattern.base": "Nomor WhatsApp harus memakai format internasional 62...",
});
const wrapper = (body: Joi.ObjectSchema, withId = false) => Joi.object({
  body: body.required(),
  params: withId ? Joi.object({ id: uuid.required() }) : Joi.object().empty({}),
  query: Joi.object().empty({}),
});

export const idSchema = Joi.object({
  body: Joi.object().empty({}), params: Joi.object({ id: uuid.required() }), query: Joi.object().empty({}),
});

export const createBranchSchema = wrapper(Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  address: Joi.string().trim().min(10).max(500).required(),
  mapsUrl: Joi.string().uri().allow(null, ""),
}));
export const updateBranchSchema = wrapper(Joi.object({
  name: Joi.string().trim().min(2).max(100),
  address: Joi.string().trim().min(10).max(500),
  mapsUrl: Joi.string().uri().allow(null, ""),
  isActive: Joi.boolean(),
}).min(1), true);

export const createInstrumentSchema = wrapper(Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
}));
export const updateInstrumentSchema = wrapper(Joi.object({
  name: Joi.string().trim().min(2).max(100),
}).min(1), true);

export const createStudioSchema = wrapper(Joi.object({
  branchId: uuid.required(),
  name: Joi.string().trim().min(2).max(100).required(),
  address: Joi.string().trim().min(10).max(500).required(),
  maxCapacity: Joi.number().integer().positive().required(),
}));
export const updateStudioSchema = wrapper(Joi.object({
  branchId: uuid,
  name: Joi.string().trim().min(2).max(100),
  address: Joi.string().trim().min(10).max(500),
  maxCapacity: Joi.number().integer().positive(),
  isActive: Joi.boolean(),
}).min(1), true);

export const createGuardianSchema = wrapper(Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  whatsapp: whatsapp.required(),
}));
export const updateGuardianSchema = wrapper(Joi.object({
  name: Joi.string().trim().min(2).max(100), whatsapp,
}).min(1), true);

export const createStudentSchema = wrapper(Joi.object({
  guardianId: uuid.allow(null),
  name: Joi.string().trim().min(2).max(100).required(),
  nickname: Joi.string().trim().max(100).allow(null, ""),
  birthDate: Joi.date().iso().allow(null),
  address: Joi.string().trim().max(500).allow(null, ""),
  notes: Joi.string().trim().max(2000).allow(null, ""),
  whatsapp: whatsapp.allow(null, ""),
  instrumentIds: Joi.array().items(uuid.required()).min(1).unique().required(),
}));
export const updateStudentSchema = wrapper(Joi.object({
  guardianId: uuid.allow(null), name: Joi.string().trim().min(2).max(100),
  nickname: Joi.string().trim().max(100).allow(null, ""),
  birthDate: Joi.date().iso().allow(null),
  address: Joi.string().trim().max(500).allow(null, ""),
  notes: Joi.string().trim().max(2000).allow(null, ""),
  whatsapp: whatsapp.allow(null, ""),
  instrumentIds: Joi.array().items(uuid.required()).min(1).unique(),
  status: Joi.string().valid("CALON", "TRIAL_TERJADWAL", "TRIAL_SELESAI", "MENUNGGU_KEPUTUSAN", "AKTIF", "CUTI", "BERHENTI", "TIDAK_LANJUT", "NONAKTIF"),
}).min(1), true);

export const createTeacherSchema = wrapper(Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().lowercase().email().max(255).required(),
  password: Joi.string().min(8).max(72).required(),
  whatsapp: whatsapp.required(),
  instrumentIds: Joi.array().items(uuid.required()).min(1).unique().required(),
  studioIds: Joi.array().items(uuid.required()).min(1).unique().required(),
}));
export const updateTeacherSchema = wrapper(Joi.object({
  name: Joi.string().trim().min(2).max(100),
  email: Joi.string().trim().lowercase().email().max(255),
  password: Joi.string().min(8).max(72),
  whatsapp,
  isActive: Joi.boolean(),
  instrumentIds: Joi.array().items(uuid.required()).min(1).unique(),
  studioIds: Joi.array().items(uuid.required()).min(1).unique(),
}).min(1), true);
