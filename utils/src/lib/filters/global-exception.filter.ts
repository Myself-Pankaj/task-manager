/* eslint-disable @typescript-eslint/no-explicit-any */
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { MongoError } from 'mongodb';
import { Error as MongooseError } from 'mongoose';

import {
  ErrorResponse,
  ValidationError,
} from '../interfaces/api-response.interface';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const path = request.url;

    let errorResponse: ErrorResponse;

    // Handle different types of exceptions
    if (exception instanceof HttpException) {
      errorResponse = this.handleHttpException(exception, path);
    } else if (exception instanceof MongoError) {
      errorResponse = this.handleMongoError(exception, path);
    } else if (exception instanceof MongooseError.ValidationError) {
      errorResponse = this.handleMongooseValidationError(exception, path);
    } else if (exception instanceof MongooseError.CastError) {
      errorResponse = this.handleMongoCastError(exception, path);
    } else {
      errorResponse = this.handleGenericError(exception, path);
    }

    // Log the error
    this.logError(exception, request, errorResponse);

    response.status(errorResponse.statusCode).json(errorResponse);
  }

  private handleHttpException(
    exception: HttpException,
    path: string
  ): ErrorResponse {
    const status = exception.getStatus();
    const exceptionResponse = exception.getResponse();

    let message = 'An error occurred';
    let validationErrors: ValidationError[] = [];
    let details: any = null;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (typeof exceptionResponse === 'object') {
      const response = exceptionResponse as any;
      message = response.message || response.error || message;

      // Handle validation errors from class-validator
      if (response.message && Array.isArray(response.message)) {
        validationErrors = response.message.map((msg: string) => ({
          field: this.extractFieldFromMessage(msg),
          message: msg,
        }));
        message = 'Validation failed';
      }

      details = response.details;
    }

    return {
      success: false,
      message,
      error: {
        code: this.getErrorCode(status),
        details,
        ...(validationErrors.length > 0 && { validationErrors }),
      },
      statusCode: status,
      timestamp: new Date().toISOString(),
      path,
    };
  }

  private handleMongoError(exception: MongoError, path: string): ErrorResponse {
    let message = 'Database error occurred';
    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;

    // Handle duplicate key error
    if (exception.code === 11000) {
      message = 'Resource already exists';
      statusCode = HttpStatus.CONFLICT;
    }

    return {
      success: false,
      message,
      error: {
        code: 'DATABASE_ERROR',
        details:
          process.env['NODE_ENV'] === 'development'
            ? exception.message
            : undefined,
      },
      statusCode,
      timestamp: new Date().toISOString(),
      path,
    };
  }

  private handleMongooseValidationError(
    exception: MongooseError.ValidationError,
    path: string
  ): ErrorResponse {
    const validationErrors: ValidationError[] = Object.values(
      exception.errors
    ).map((error) => ({
      field: error.path,
      message: error.message,
    }));

    return {
      success: false,
      message: 'Validation failed',
      error: {
        code: 'VALIDATION_ERROR',
        validationErrors,
      },
      statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
      timestamp: new Date().toISOString(),
      path,
    };
  }

  private handleMongoCastError(
    exception: MongooseError.CastError,
    path: string
  ): ErrorResponse {
    return {
      success: false,
      message: `Invalid ${exception.path}: ${exception.value}`,
      error: {
        code: 'INVALID_ID',
        details: {
          field: exception.path,
          value: exception.value,
        },
      },
      statusCode: HttpStatus.BAD_REQUEST,
      timestamp: new Date().toISOString(),
      path,
    };
  }

  private handleGenericError(exception: unknown, path: string): ErrorResponse {
    const message =
      exception instanceof Error ? exception.message : 'Internal server error';

    return {
      success: false,
      message: 'Internal server error',
      error: {
        code: 'INTERNAL_ERROR',
        details:
          process.env['NODE_ENV'] === 'development' ? message : undefined,
      },
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      timestamp: new Date().toISOString(),
      path,
    };
  }

  private getErrorCode(status: HttpStatus): string {
    const codes: Record<number, string> = {
      [HttpStatus.BAD_REQUEST]: 'BAD_REQUEST',
      [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
      [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
      [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
      [HttpStatus.CONFLICT]: 'CONFLICT',
      [HttpStatus.UNPROCESSABLE_ENTITY]: 'VALIDATION_ERROR',
      [HttpStatus.INTERNAL_SERVER_ERROR]: 'INTERNAL_ERROR',
    };
    return codes[status] || 'UNKNOWN_ERROR';
  }

  private extractFieldFromMessage(message: string): string {
    // Extract field name from validation messages like "email must be an email"
    const words = message.split(' ');
    return words[0] || 'unknown';
  }

  private logError(
    exception: unknown,
    request: Request,
    errorResponse: ErrorResponse
  ) {
    const { method, body, query, params } = request;

    const logData = {
      timestamp: errorResponse.timestamp,
      path: errorResponse.path,
      method,
      statusCode: errorResponse.statusCode,
      message: errorResponse.message,
      ...(process.env['NODE_ENV'] === 'development' && {
        body: JSON.stringify(body),
        query: JSON.stringify(query),
        params: JSON.stringify(params),
        stack: exception instanceof Error ? exception.stack : undefined,
      }),
    };

    if (errorResponse.statusCode >= 500) {
      this.logger.error(logData);
    } else {
      this.logger.warn(logData);
    }
  }
}
