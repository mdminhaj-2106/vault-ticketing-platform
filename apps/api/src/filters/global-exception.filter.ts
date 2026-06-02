/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Response } from 'express';
import { Logger } from 'nestjs-pino';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  constructor(private readonly logger: Logger) {}

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<any>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;
    const message =
      exception instanceof HttpException
        ? exception.message
        : 'Internal server error';
    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    const errorDetails =
      typeof exceptionResponse === 'object' && exceptionResponse !== null
        ? (exceptionResponse as any).message || exceptionResponse
        : message;

    const errorBody = {
      success: false,
      message: Array.isArray(errorDetails)
        ? errorDetails.join(', ')
        : errorDetails,
      error: {
        code:
          exception instanceof HttpException
            ? (exception as any).code || 'BAD_REQUEST'
            : 'INTERNAL_SERVER_ERROR',
        message: Array.isArray(errorDetails)
          ? errorDetails.join(', ')
          : errorDetails,
      },
      timestamp: new Date().toISOString(),
      requestId: request.headers['x-request-id'] || 'req_global_err',
    };

    this.logger.error(
      { err: exception, requestId: errorBody.requestId },
      `API Exception: ${message}`,
    );
    response.status(status).json(errorBody);
  }
}
