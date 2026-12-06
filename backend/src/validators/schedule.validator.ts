import Joi from "joi";
import { env } from "../config/env.js";

const id = Joi.string().guid({ version: "uuidv4" }).required();

export const listSchedulesSchema = Joi.object({
  body: Joi.object().empty({}), params: Joi.object().empty({}),
  query: Joi.object({
    teacherId: Joi.string().guid({ version: "uuidv4" }),
    studioId: Joi.string().guid({ version: "uuidv4" }),
    from: Joi.date().iso(), to: Joi.date().iso().min(Joi.ref("from")),
  }),
});

export const createScheduleSchema = Joi.object({
  body: Joi.object({
    startsAt: Joi.date().iso().required(),
    endsAt: Joi.date().iso().greater(Joi.ref("startsAt")).required(),
    teacherId: id, instrumentId: id,
    locationType: Joi.string().valid("STUDIO", "VISIT").required(),
    studioId: Joi.string().guid({ version: "uuidv4" }).allow(null),
    visitAddress: Joi.string().trim().min(10).max(500).allow(null, ""),
    visitNotes: Joi.string().trim().max(1000).allow(null, ""),
    capacity: Joi.number().integer().positive().required(),
  }).required(),
  params: Joi.object().empty({}), query: Joi.object().empty({}),
});

export const createScheduleWithEnrollmentSchema = Joi.object({
  body: Joi.object({
    studentId: id,
    instrumentId: Joi.string().guid({ version: "uuidv4" }),
    enrollmentType: Joi.string().valid("REGULER", "TRIAL").default("REGULER"),
    startsAt: Joi.date().iso().required(),
    endsAt: Joi.date().iso().greater(Joi.ref("startsAt")).required(),
    teacherId: id,
    locationType: Joi.string().valid("STUDIO", "VISIT").required(),
    studioId: Joi.string().guid({ version: "uuidv4" }).allow(null),
    visitAddress: Joi.string().trim().min(10).max(500).allow(null, ""),
    visitNotes: Joi.string().trim().max(1000).allow(null, ""),
    capacity: Joi.number().integer().positive().default(1),
  }).required(),
  params: Joi.object().empty({}), query: Joi.object().empty({}),
});

export const createRecurringScheduleSchema = Joi.object({
  body: Joi.object({
    studentId: id,
    instrumentId: Joi.string().guid({ version: "uuidv4" }),
    teacherId: id,
    firstDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
    untilDate: Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required(),
    startTime: Joi.string().pattern(/^([01]\d|2[0-3]):(00|30)$/).required(),
    durationMinutes: Joi.number().integer().valid(...env.lessonDurationsMinutes).required(),
    locationType: Joi.string().valid("STUDIO", "VISIT").required(),
    studioId: Joi.string().guid({ version: "uuidv4" }).allow(null),
    visitAddress: Joi.string().trim().min(10).max(500).allow(null, ""),
    visitNotes: Joi.string().trim().max(1000).allow(null, ""),
    capacity: Joi.number().integer().positive().default(1),
    enrollmentType: Joi.string().valid("REGULER", "TRIAL").default("REGULER"),
  }).required(),
  params: Joi.object().empty({}), query: Joi.object().empty({}),
});

export const updateScheduleSchema = Joi.object({
  body: Joi.object({
    startsAt: Joi.date().iso(), endsAt: Joi.date().iso(),
    teacherId: Joi.string().guid({ version: "uuidv4" }),
    instrumentId: Joi.string().guid({ version: "uuidv4" }),
    locationType: Joi.string().valid("STUDIO", "VISIT"),
    studioId: Joi.string().guid({ version: "uuidv4" }).allow(null),
    visitAddress: Joi.string().trim().min(10).max(500).allow(null, ""),
    visitNotes: Joi.string().trim().max(1000).allow(null, ""),
    capacity: Joi.number().integer().positive(),
    status: Joi.string().valid("DIBUKA", "DITUTUP", "DIBATALKAN", "SELESAI"),
    reason: Joi.string().trim().min(3).max(500),
  }).min(1).required(),
  params: Joi.object({ id }), query: Joi.object().empty({}),
});

export const createReplacementScheduleSchema = Joi.object({
  body: Joi.object({
    startsAt: Joi.date().iso().required(),
    endsAt: Joi.date().iso().greater(Joi.ref("startsAt")).required(),
    teacherId: Joi.string().guid({ version: "uuidv4" }),
    locationType: Joi.string().valid("STUDIO", "VISIT"),
    studioId: Joi.string().guid({ version: "uuidv4" }).allow(null),
    visitAddress: Joi.string().trim().min(10).max(500).allow(null, ""),
    visitNotes: Joi.string().trim().max(1000).allow(null, ""),
    reason: Joi.string().trim().min(3).max(500).required(),
  }).required(),
  params: Joi.object({ id }), query: Joi.object().empty({}),
});

export const scheduleIdSchema = Joi.object({
  body: Joi.object().empty({}), params: Joi.object({ id }), query: Joi.object().empty({}),
});

export const enrollStudentSchema = Joi.object({
  body: Joi.object({ studentId: id, type: Joi.string().valid("REGULER", "TRIAL").required() }).required(),
  params: Joi.object({ id }), query: Joi.object().empty({}),
});
