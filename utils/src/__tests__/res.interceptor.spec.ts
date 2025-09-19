/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { ExecutionContext, CallHandler } from '@nestjs/common';
import { of } from 'rxjs';
import { ResponseInterceptor } from '../lib/interceptors/response.interceptor';
import { HttpResponseUtil } from '../lib/utils/http-response.util';

jest.mock('../lib/utils/http-response.util', () => ({
  HttpResponseUtil: {
    success: jest.fn((data, message, path) => ({
      success: true,
      message,
      data,
      path,
    })),
  },
}));

describe('ResponseInterceptor', () => {
  let interceptor: ResponseInterceptor<any>;
  let mockExecutionContext: any;
  let mockCallHandler: any;
  let mockRequest: any;

  beforeEach(() => {
    interceptor = new ResponseInterceptor();
    mockRequest = { url: '/test' };
    mockExecutionContext = {
      switchToHttp: () => ({
        getRequest: () => mockRequest,
      }),
    };
    mockCallHandler = { handle: jest.fn() };
  });

  it('should return data as-is if already formatted', (done) => {
    const formattedData = {
      success: true,
      message: 'Already formatted',
      data: { id: 1 },
    };

    mockCallHandler.handle.mockReturnValue(of(formattedData));

    interceptor
      .intercept(
        mockExecutionContext as ExecutionContext,
        mockCallHandler as CallHandler
      )
      .subscribe(
        (result: {
          success: boolean;
          message: string;
          data: any;
          path?: string;
        }) => {
          expect(result).toBe(formattedData);
          expect(HttpResponseUtil.success).not.toHaveBeenCalled();
          done();
        }
      );
  });

  it('should wrap unformatted data in success response', (done) => {
    const rawData = { id: 1, name: 'test' };

    mockCallHandler.handle.mockReturnValue(of(rawData));

    interface SuccessResponse<T = any> {
      success: boolean;
      message: string;
      data: T;
      path?: string;
    }

    interceptor
      .intercept(
        mockExecutionContext as ExecutionContext,
        mockCallHandler as CallHandler
      )
      .subscribe((result: SuccessResponse<typeof rawData>) => {
        expect(HttpResponseUtil.success).toHaveBeenCalledWith(
          rawData,
          'Success',
          '/test'
        );
        expect(result).toEqual({
          success: true,
          message: 'Success',
          data: rawData,
          path: '/test',
        });
        done();
      });
  });

  it('should handle null data', (done) => {
    mockCallHandler.handle.mockReturnValue(of(null));

    interceptor
      .intercept(
        mockExecutionContext as ExecutionContext,
        mockCallHandler as CallHandler
      )
      .subscribe(
        (result: {
          success: boolean;
          message: string;
          data: any;
          path?: string;
        }) => {
          expect(HttpResponseUtil.success).toHaveBeenCalledWith(
            null,
            'Success',
            '/test'
          );
          done();
        }
      );
  });

  it('should handle undefined data', (done) => {
    mockCallHandler.handle.mockReturnValue(of(undefined));

    interceptor
      .intercept(
        mockExecutionContext as ExecutionContext,
        mockCallHandler as CallHandler
      )
      .subscribe(
        (result: {
          success: boolean;
          message: string;
          data: any;
          path?: string;
        }) => {
          expect(HttpResponseUtil.success).toHaveBeenCalledWith(
            undefined,
            'Success',
            '/test'
          );
          done();
        }
      );
  });

  it('should handle string data', (done) => {
    mockCallHandler.handle.mockReturnValue(of('simple string'));

    interceptor
      .intercept(
        mockExecutionContext as ExecutionContext,
        mockCallHandler as CallHandler
      )
      .subscribe(
        (result: {
          success: boolean;
          message: string;
          data: any;
          path?: string;
        }) => {
          expect(HttpResponseUtil.success).toHaveBeenCalledWith(
            'simple string',
            'Success',
            '/test'
          );
          done();
        }
      );
  });

  it('should handle array data', (done) => {
    const arrayData = [{ id: 1 }, { id: 2 }];
    mockCallHandler.handle.mockReturnValue(of(arrayData));

    interceptor
      .intercept(
        mockExecutionContext as ExecutionContext,
        mockCallHandler as CallHandler
      )
      .subscribe(
        (result: {
          success: boolean;
          message: string;
          data: any;
          path?: string;
        }) => {
          expect(HttpResponseUtil.success).toHaveBeenCalledWith(
            arrayData,
            'Success',
            '/test'
          );
          done();
        }
      );
  });

  it('should handle object without success property', (done) => {
    const objData = { message: 'test', data: 'value' };
    mockCallHandler.handle.mockReturnValue(of(objData));

    interceptor
      .intercept(
        mockExecutionContext as ExecutionContext,
        mockCallHandler as CallHandler
      )
      .subscribe(
        (result: {
          success: boolean;
          message: string;
          data: any;
          path?: string;
        }) => {
          expect(HttpResponseUtil.success).toHaveBeenCalledWith(
            objData,
            'Success',
            '/test'
          );
          done();
        }
      );
  });
});
