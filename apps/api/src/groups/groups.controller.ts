/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import { Controller, Post, Body, Req, UseGuards } from '@nestjs/common';
import { GroupsService } from './groups.service';
import { CreateGroupDto } from './dto/create-group.dto';
import { JoinGroupDto } from './dto/join-group.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetUser } from '../auth/decorators/get-user.decorator';

@Controller('groups')
export class GroupsController {
  constructor(private groupsService: GroupsService) {}

  @Post('create')
  @UseGuards(JwtAuthGuard)
  async createGroup(
    @Req() req: any,
    @GetUser('id') userId: string,
    @Body() dto: CreateGroupDto,
  ) {
    const data = await this.groupsService.createGroup(userId, dto);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }

  @Post('join')
  @UseGuards(JwtAuthGuard)
  async joinGroup(
    @Req() req: any,
    @GetUser('id') userId: string,
    @Body() dto: JoinGroupDto,
  ) {
    const data = await this.groupsService.joinGroup(userId, dto);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }
}
