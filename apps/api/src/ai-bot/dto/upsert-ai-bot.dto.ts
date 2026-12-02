import { IsArray, IsBoolean, IsIn, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export interface AiBotRule {
  label: string;
  content: string;
}

/** Ảnh AI được phép gửi: dán URL ảnh công khai (https) hoặc upload lên /uploads của hệ thống. */
export interface AiBotImage {
  url: string;
  caption: string;
}

export class UpsertAiBotDto {
  @IsOptional()
  @IsString()
  name?: string;

  @IsBoolean()
  isEnabled: boolean;

  @IsIn(['ANTHROPIC', 'OPENAI', 'GOOGLE', 'OPENROUTER', 'DEEPSEEK'])
  provider: 'ANTHROPIC' | 'OPENAI' | 'GOOGLE' | 'OPENROUTER' | 'DEEPSEEK';

  @IsString()
  apiKey: string;

  @IsString()
  model: string;

  @IsString()
  systemPrompt: string;

  @IsOptional()
  @IsArray()
  rules?: AiBotRule[];

  @IsOptional()
  @IsString()
  knowledgeBase?: string;

  @IsOptional()
  @IsArray()
  images?: AiBotImage[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  temperature?: number;

  /** Bot phải khai thác nhu cầu khách (kinh nghiệm, khó khăn, mục tiêu, vốn) trước khi tư vấn sản phẩm. */
  @IsOptional()
  @IsBoolean()
  discoverFirst?: boolean;

  /** Các câu hỏi khám phá, theo thứ tự — bot hỏi dần từng câu, không gộp. */
  @IsOptional()
  @IsArray()
  discoveryQuestions?: string[];

  /** Tự chào + hỏi nhu cầu ngay khi có hội thoại mới. */
  @IsOptional()
  @IsBoolean()
  greetFirst?: boolean;

  /** Mẫu câu chào mở đầu, có thể dùng biến {name}. */
  @IsOptional()
  @IsString()
  greeting?: string;
}
