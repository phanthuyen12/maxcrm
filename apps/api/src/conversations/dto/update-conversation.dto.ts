import { IsBoolean, IsIn, IsOptional, IsString } from 'class-validator';

export class UpdateConversationDto {
  @IsOptional()
  @IsIn(['UNREAD', 'PROCESSING', 'RESOLVED'])
  status?: string;

  @IsOptional()
  @IsString()
  assignedToId?: string;

  /** Tắt/bật trợ lý AI riêng cho hội thoại này (mặc định bật). */
  @IsOptional()
  @IsBoolean()
  aiEnabled?: boolean;
}
