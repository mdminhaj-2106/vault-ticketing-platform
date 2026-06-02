/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { EventsService } from './events.service';
import { CreateEventDto } from './dto/create-event.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '@prisma/client';

@Controller('events')
export class EventsController {
  constructor(private eventsService: EventsService) {}

  @Get()
  async getEvents(
    @Req() req: any,
    @Query('category') category?: string,
    @Query('isOpen') isOpen?: string,
  ) {
    const events = await this.eventsService.listEvents(category, isOpen);
    return {
      success: true,
      data: events,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }

  @Get(':slug')
  async getEventBySlug(@Req() req: any, @Param('slug') slug: string) {
    const event = await this.eventsService.getEventBySlug(slug);
    return {
      success: true,
      data: event,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async createEvent(@Req() req: any, @Body() dto: CreateEventDto) {
    const event = await this.eventsService.createEvent(dto);
    return {
      success: true,
      data: event,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }
}
