import type { NextFunction, Request, Response } from "express";
import type Joi from "joi";
import { AppError } from "../errors/app-error.js";

export const validate = (schema: Joi.ObjectSchema) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    const { value, error } = schema.validate(
      { body: req.body, params: req.params, query: req.query },
      { abortEarly: false, stripUnknown: true },
    );

    if (error) {
      next(new AppError(400, "Data yang dikirim tidak valid", error.details.map((item) => item.message)));
      return;
    }

    req.body = value.body;
    req.params = value.params;
    Object.defineProperty(req, "query", { value: value.query, configurable: true, enumerable: true });
    next();
  };
