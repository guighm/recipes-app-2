import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  IsNotEmpty,
  Matches,
  MaxLength,
} from 'class-validator';
import {
  EMAIL_MAX_LENGTH,
  EMAIL_PATTERN,
  EMAIL_PATTERN_MESSAGE,
} from '../../common/validators/email.js';
import {
  normalizeEmail,
  trimText,
} from '../../common/validators/normalizers.js';

const NAME_MAX_LENGTH = 255;

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Jane Doe', maxLength: NAME_MAX_LENGTH })
  @Transform(trimText)
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(NAME_MAX_LENGTH)
  name?: string;

  @ApiPropertyOptional({
    example: 'jane.doe@email.com',
    maxLength: EMAIL_MAX_LENGTH,
  })
  @Transform(normalizeEmail)
  @IsOptional()
  @IsString()
  @MaxLength(EMAIL_MAX_LENGTH)
  @Matches(EMAIL_PATTERN, { message: EMAIL_PATTERN_MESSAGE })
  email?: string;
}
