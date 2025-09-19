import { HttpStatus } from '@nestjs/common';
import {
  CustomHttpException,
  BadRequestException,
  UnauthorizedException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
  ValidationException,
} from '../lib/exceptions/http-exception';

describe('CustomHttpException', () => {
  it('should create a custom http exception with default status', () => {
    const exception = new CustomHttpException('Something went wrong');
    const response = exception.getResponse();

    expect(exception.getStatus()).toBe(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response).toMatchObject({
      message: 'Something went wrong',
      code: 'INTERNAL_ERROR',
    });
  });
  it('should use default code if code not provided', () => {
    const exception = new CustomHttpException('Test message', HttpStatus.OK);
    const response = exception.getResponse();

    // This hits the branch where code is undefined
    expect(response).toMatchObject({ code: 'INTERNAL_ERROR' });
  });
  it('should allow overriding status code and code', () => {
    const exception = new CustomHttpException(
      'Custom error',
      HttpStatus.BAD_REQUEST,
      'CUSTOM_CODE'
    );
    const response = exception.getResponse();

    expect(exception.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(response).toMatchObject({
      message: 'Custom error',
      code: 'CUSTOM_CODE',
    });
  });
});

describe('Specific Custom Exceptions', () => {
  it('should create BadRequestException with proper defaults', () => {
    const exception = new BadRequestException();
    const response = exception.getResponse();

    expect(exception.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(response).toMatchObject({
      message: 'Bad Request',
      code: 'BAD_REQUEST',
    });
  });

  it('should create UnauthorizedException with proper defaults', () => {
    const exception = new UnauthorizedException('Custom Unauthorized');
    const response = exception.getResponse();

    expect(exception.getStatus()).toBe(HttpStatus.UNAUTHORIZED);
    expect(response).toMatchObject({
      message: 'Custom Unauthorized',
      code: 'UNAUTHORIZED',
    });
  });

  it('should create ForbiddenException', () => {
    const exception = new ForbiddenException();
    expect(exception.getStatus()).toBe(HttpStatus.FORBIDDEN);
  });
  it('should allow details to be set in ForbiddenException', () => {
    const details = { reason: 'No access' };
    const exception = new ForbiddenException('Forbidden', details);
    const response = exception.getResponse();

    expect(response).toMatchObject({ details });
  });
  it('should create NotFoundException', () => {
    const exception = new NotFoundException('Not here');
    const response = exception.getResponse();

    expect(exception.getStatus()).toBe(HttpStatus.NOT_FOUND);
    expect(response).toMatchObject({
      message: 'Not here',
      code: 'NOT_FOUND',
    });
  });

  it('should create ConflictException', () => {
    const exception = new ConflictException('Already exists');
    const response = exception.getResponse();

    expect(exception.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(response).toMatchObject({
      message: 'Already exists',
      code: 'CONFLICT',
    });
  });

  it('should create ValidationException with errors', () => {
    const errors = [{ field: 'email', message: 'Invalid email' }];
    const exception = new ValidationException(undefined, errors);
    const response = exception.getResponse();

    expect(exception.getStatus()).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(response).toMatchObject({
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: errors,
    });
  });
});
