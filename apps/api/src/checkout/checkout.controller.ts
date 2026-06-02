/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
import {
  Controller,
  Post,
  Body,
  Req,
  Get,
  Param,
  UseGuards,
} from '@nestjs/common';
import { CheckoutService } from './checkout.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { ScanTicketDto } from './dto/scan-ticket.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('tickets')
export class CheckoutController {
  constructor(private checkoutService: CheckoutService) {}

  @Get('setup')
  async getSetup() {
    const event = await this.checkoutService.getDemoEvent();
    return {
      success: true,
      data: event,
    };
  }

  @Get(':id')
  async getTicket(@Param('id') ticketId: string) {
    const ticket = await this.checkoutService.getTicketDetails(ticketId);
    return {
      success: true,
      data: ticket,
    };
  }

  @Post('checkout')
  async createCheckout(@Req() req: any, @Body() dto: CreateCheckoutDto) {
    // Stub user ID. Future specs will authenticate through standard Guard
    const userId =
      req.headers['x-user-id'] || 'f745e5fb-fb83-4a11-a83d-3b7c93bc1ba9';
    const data = await this.checkoutService.checkout(userId, dto);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }

  @Post(':id/scan')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SCANNER, Role.ADMIN)
  async scanTicket(
    @Req() req: any,
    @Param('id') ticketId: string,
    @Body() dto: ScanTicketDto,
  ) {
    const data = await this.checkoutService.scanTicket(ticketId, dto.qrToken);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }
}
