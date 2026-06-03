/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import { Controller, Post, Get, Param, Body, Req, UseGuards } from '@nestjs/common';
import { CheckoutService } from './checkout.service';
import { BatchScanDto } from './dto/batch-scan.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';
import { ConfigService } from '@nestjs/config';

@Controller('credentials')
export class CredentialsController {
  constructor(
    private checkoutService: CheckoutService,
    private config: ConfigService,
  ) {}

  @Get('public-key')
  getPublicKey() {
    const rawKey = this.config.get<string>('RSA_PUBLIC_KEY') || '';
    const formattedKey = rawKey.replace(/\\n/g, '\n');
    return {
      success: true,
      data: {
        publicKey: formattedKey,
      },
      timestamp: new Date().toISOString(),
    };
  }

  @Post('scan/batch')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCANNER, Role.ADMIN)
  async syncBatch(@Req() req: any, @Body() dto: BatchScanDto) {
    const data = await this.checkoutService.syncBatchScans(dto.scans);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }

  @Get('scan/:ticketId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCANNER, Role.ADMIN)
  async getScanProfile(@Param('ticketId') ticketId: string) {
    const data = await this.checkoutService.getScanProfile(ticketId);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
    };
  }
}
