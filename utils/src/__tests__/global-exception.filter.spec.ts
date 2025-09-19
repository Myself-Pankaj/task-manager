/* eslint-disable @typescript-eslint/no-explicit-any */
import { HttpException } from '@nestjs/common';
import { MongoError } from 'mongodb';
import { Error as MongooseError } from 'mongoose';
import { GlobalExceptionFilter } from '../lib/filters/global-exception.filter';

jest.mock('@nestjs/common', () => ({
  ...jest.requireActual('@nestjs/common'),
  Logger: jest.fn(() => ({ error: jest.fn(), warn: jest.fn() })),
}));

describe('GlobalExceptionFilter', () => {
  let filter: GlobalExceptionFilter;
  let mockHost: any;
  let mockResponse: any;
  let mockRequest: any;

  beforeEach(() => {
    filter = new GlobalExceptionFilter();
    mockResponse = { status: jest.fn().mockReturnThis(), json: jest.fn() };
    mockRequest = {
      url: '/test',
      method: 'POST',
      body: {},
      query: {},
      params: {},
    };
    mockHost = {
      switchToHttp: () => ({
        getResponse: () => mockResponse,
        getRequest: () => mockRequest,
      }),
    };
  });

  it('should handle HttpException with string', () => {
    filter.catch(new HttpException('Error', 400), mockHost);
    expect(mockResponse.status).toHaveBeenCalledWith(400);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false, message: 'Error' })
    );
  });

  it('should handle HttpException with object', () => {
    filter.catch(
      new HttpException({ message: 'Test', details: 'info' }, 400),
      mockHost
    );
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'Test' })
    );
  });

  it('should handle validation errors', () => {
    filter.catch(
      new HttpException({ message: ['email must be valid'] }, 400),
      mockHost
    );
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Validation failed',
        error: expect.objectContaining({
          validationErrors: [
            { field: 'email', message: 'email must be valid' },
          ],
        }),
      })
    );
  });

  it('should handle MongoDB duplicate error', () => {
    const mongoError = new MongoError('Duplicate');
    mongoError.code = 11000;
    filter.catch(mongoError, mockHost);
    expect(mockResponse.status).toHaveBeenCalledWith(409);
  });

  it('should handle MongoDB generic error', () => {
    filter.catch(new MongoError('DB Error'), mockHost);
    expect(mockResponse.status).toHaveBeenCalledWith(500);
  });

  it('should handle Mongoose validation error', () => {
    const error = new MongooseError.ValidationError();
    error.errors = { name: { path: 'name', message: 'Required' } as any };
    filter.catch(error, mockHost);
    expect(mockResponse.status).toHaveBeenCalledWith(422);
  });

  it('should handle Mongoose cast error', () => {
    filter.catch(
      new MongooseError.CastError('ObjectId', 'invalid', '_id'),
      mockHost
    );
    expect(mockResponse.status).toHaveBeenCalledWith(400);
  });

  it('should handle generic error', () => {
    filter.catch(new Error('Generic'), mockHost);
    expect(mockResponse.status).toHaveBeenCalledWith(500);
  });

  it('should handle unknown error', () => {
    filter.catch('string error', mockHost);
    expect(mockResponse.status).toHaveBeenCalledWith(500);
  });

  it('should handle unknown status codes', () => {
    filter.catch(new HttpException('Test', 999 as any), mockHost);
    expect(mockResponse.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({ code: 'UNKNOWN_ERROR' }),
      })
    );
  });
});
