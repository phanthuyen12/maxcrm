import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    // Lỗi của multer (tệp quá lớn, quá nhiều tệp) không phải HttpException nên mặc định
    // sẽ bị trả 500 kèm câu tiếng Anh khó hiểu — đổi thành 400 với thông báo rõ ràng.
    const multerCode = (exception as { code?: string })?.code;
    if (multerCode === 'LIMIT_FILE_SIZE') {
      return response.status(HttpStatus.BAD_REQUEST).json({ statusCode: HttpStatus.BAD_REQUEST, message: 'Tệp quá lớn — mỗi tệp tối đa 10MB' });
    }
    if (multerCode === 'LIMIT_FILE_COUNT' || multerCode === 'LIMIT_UNEXPECTED_FILE') {
      return response.status(HttpStatus.BAD_REQUEST).json({ statusCode: HttpStatus.BAD_REQUEST, message: 'Tối đa 10 ảnh cho mỗi lần tải lên' });
    }

    const isHttp = exception instanceof HttpException;
    const status = isHttp
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const body = isHttp ? exception.getResponse() : null;
    const rawMessage =
      typeof body === 'string'
        ? body
        : (body as any)?.message ?? (exception as Error)?.message ?? 'Đã có lỗi xảy ra';
    const message = Array.isArray(rawMessage) ? rawMessage.join(', ') : String(rawMessage);

    // Lỗi không lường trước: ghi log đầy đủ (kèm URL/method) để tra được khi người dùng
    // chỉ báo "Lỗi 500", nhưng không lộ chi tiết nội bộ ra client.
    if (status >= 500) {
      const request = ctx.getRequest<Request>();
      new Logger('ExceptionsHandler').error(
        `${request?.method ?? ''} ${request?.originalUrl ?? ''} → ${status}: ${message}`,
        (exception as Error)?.stack,
      );
    }

    response.status(status).json({
      statusCode: status,
      message,
    });
  }
}
