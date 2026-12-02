import { IsArray, IsBoolean, IsIn, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';
import { AiBotImage, AiBotRule } from './upsert-ai-bot.dto';

export interface TestChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export class TestAiBotDto {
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

  @IsOptional()
  @IsBoolean()
  discoverFirst?: boolean;

  @IsOptional()
  @IsArray()
  discoveryQuestions?: string[];

  @IsOptional()
  @IsBoolean()
  greetFirst?: boolean;

  @IsOptional()
  @IsString()
  greeting?: string;

  @IsString()
  message: string;

  @IsOptional()
  @IsString()
  botId?: string;

  @IsOptional()
  @IsArray()
  history?: TestChatTurn[];
}
