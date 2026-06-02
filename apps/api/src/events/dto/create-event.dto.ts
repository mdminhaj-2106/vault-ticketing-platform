import {
  IsString,
  IsNotEmpty,
  IsDateString,
  IsOptional,
  IsBoolean,
  IsNumber,
  ValidateNested,
  ArrayMinSize,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class CreateTicketTierDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsNumber()
  @Min(0)
  price: number;

  @IsNumber()
  @Min(1)
  capacity: number;
}

export class CreateEventDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  slug: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsDateString()
  @IsNotEmpty()
  date: string;

  @IsString()
  @IsNotEmpty()
  venue: string;

  @IsBoolean()
  @IsOptional()
  isOpen?: boolean;

  @IsString()
  @IsNotEmpty()
  category: string;

  @IsBoolean()
  @IsOptional()
  isGroupEvent?: boolean;

  @IsNumber()
  @IsOptional()
  groupSizeMin?: number;

  @IsNumber()
  @IsOptional()
  groupSizeMax?: number;

  @ValidateNested({ each: true })
  @Type(() => CreateTicketTierDto)
  @ArrayMinSize(1)
  tiers: CreateTicketTierDto[];
}
