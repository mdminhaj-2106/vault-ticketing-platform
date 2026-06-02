import {
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class IndividualScanDto {
  @IsUUID()
  @IsNotEmpty()
  ticketId: string;

  @IsNumber()
  @IsNotEmpty()
  scannedAt: number;

  @IsString()
  @IsNotEmpty()
  scannerUserId: string;
}

export class BatchScanDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => IndividualScanDto)
  scans: IndividualScanDto[];
}
