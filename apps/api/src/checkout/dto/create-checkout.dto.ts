import { IsUUID, IsNumber, IsOptional, Min } from 'class-validator';

export class CreateCheckoutDto {
  @IsUUID()
  eventId: string;

  @IsUUID()
  tierId: string;

  @IsNumber()
  @Min(1)
  quantity: number;

  @IsUUID()
  @IsOptional()
  groupId?: string;
}
