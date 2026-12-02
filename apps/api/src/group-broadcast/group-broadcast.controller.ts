import { BadRequestException, Body, Controller, Delete, Get, InternalServerErrorException, Param, Post, Put, UploadedFiles, UseGuards, UseInterceptors } from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { Role } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser, CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { GroupBroadcastService } from './group-broadcast.service';
import { UpsertGroupBroadcastDto } from './dto/upsert-group-broadcast.dto';
import { displayImageName, imageExtension, resolveImageMime } from './broadcast-image';

@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN, Role.MANAGER)
@Controller('group-broadcasts')
export class GroupBroadcastController {
  constructor(private readonly broadcasts: GroupBroadcastService) {}

  @Get()
  list(@CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.list(user.userId, user.role);
  }

  @Get('accounts/:accountId/groups')
  groups(@Param('accountId') accountId: string, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.groups(accountId, user.userId, user.role);
  }

  /**
   * Tải ảnh gửi kèm — nhận nhiều ảnh trong một lượt. Tệp được giữ trong bộ nhớ rồi
   * kiểm tra nội dung trước khi ghi đĩa: tên tệp/định dạng do trình duyệt gửi không
   * đáng tin (ảnh `IMG_1.JPEG`, tệp không đuôi, định dạng sai), còn Zalo chỉ gửi được
   * tệp có đuôi ảnh hỗ trợ. Lỗi định dạng trả 400 để client hiện đúng thông báo.
   */
  @Post('images')
  @UseInterceptors(FilesInterceptor('files', 10, {
    storage: memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: 10 },
    fileFilter: (_req, file, callback) => {
      // Tệp PDF/ZIP/video... thì chặn sớm; còn lại cho qua để kiểm tra nội dung thật
      // (ảnh không đuôi hay định dạng lạ vẫn tải lên được như trước, tối đa 10MB/tệp).
      const knownOther = /^(application\/(pdf|zip|json)|text\/|video\/|audio\/)/i.test(file.mimetype ?? '')
        && !/\.(jpe?g|pjpeg|png|webp|gif|bmp)$/i.test(file.originalname ?? '');
      if (knownOther) return callback(new BadRequestException('Chỉ nhận ảnh JPG, PNG, WEBP, GIF hoặc BMP'), false);
      callback(null, true);
    },
  }))
  uploadImages(@UploadedFiles() files?: Express.Multer.File[]) {
    if (!files?.length) throw new BadRequestException('Vui lòng chọn ít nhất một ảnh');
    const tooLarge = files.find((file) => file.size > 10 * 1024 * 1024);
    if (tooLarge) throw new BadRequestException(`“${tooLarge.originalname?.normalize('NFC') || 'Ảnh'}” lớn hơn 10MB — hãy nén ảnh rồi tải lại`);
    // Kiểm tra toàn bộ ảnh trước khi ghi đĩa: một tệp hỏng thì báo lỗi luôn, không để
    // lại những ảnh hợp lệ khác trong thư mục uploads mà không ai dùng tới.
    const prepared = files.map((file, index) => {
      const mime = resolveImageMime(file.mimetype, file.buffer?.subarray(0, 12));
      if (!mime) {
        const name = file.originalname?.normalize('NFC') || `Tệp ${index + 1}`;
        const isHeic = /^(image\/hei[cf]|image\/heic-sequence)$/i.test(file.mimetype ?? '') || /\.(heic|heif)$/i.test(name);
        throw new BadRequestException(isHeic
          ? `“${name}” là ảnh HEIC/HEIF của iPhone — hãy chuyển sang JPG rồi tải lại`
          : `“${name}” không phải ảnh JPG, PNG, WEBP, GIF hoặc BMP`);
      }
      return { file, mime, index };
    });
    const directory = join(process.cwd(), 'uploads');
    try {
      mkdirSync(directory, { recursive: true });
      return prepared.map(({ file, mime, index }) => {
        const filename = `${randomUUID()}${imageExtension(mime)}`;
        writeFileSync(join(directory, filename), file.buffer);
        return { url: `/uploads/${filename}`, name: displayImageName(file.originalname, index, mime), size: file.size };
      });
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      // Đầy đĩa / không có quyền ghi: báo lỗi rõ thay vì "Lỗi 500" mơ hồ.
      throw new InternalServerErrorException(`Không lưu được ảnh trên máy chủ: ${error instanceof Error ? error.message : 'lỗi không xác định'}`);
    }
  }

  @Post('preview')
  preview(@Body() body: { contentHtml: string }) {
    return this.broadcasts.preview(body?.contentHtml ?? '');
  }

  @Get(':id')
  get(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.get(id, user.userId, user.role);
  }

  @Get(':id/runs')
  runs(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.runs(id, user.userId, user.role);
  }

  @Post()
  create(@Body() dto: UpsertGroupBroadcastDto, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.create(dto, user.userId, user.role);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() dto: UpsertGroupBroadcastDto, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.update(id, dto, user.userId, user.role);
  }

  @Post(':id/pause')
  pause(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.pause(id, user.userId, user.role);
  }

  @Post(':id/resume')
  resume(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.resume(id, user.userId, user.role);
  }

  @Post(':id/cancel')
  cancel(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.cancel(id, user.userId, user.role);
  }

  @Post(':id/run-now')
  runNow(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.runNow(id, user.userId, user.role);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @CurrentUser() user: CurrentUserPayload) {
    return this.broadcasts.remove(id, user.userId, user.role);
  }
}
