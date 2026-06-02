import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGroupDto } from './dto/create-group.dto';
import { JoinGroupDto } from './dto/join-group.dto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class GroupsService {
  constructor(private prisma: PrismaService) {}

  async createGroup(userId: string, dto: CreateGroupDto) {
    const { eventId, name } = dto;

    const event = await this.prisma.event.findUnique({
      where: { id: eventId },
    });
    if (!event) {
      throw new BadRequestException('EVENT_NOT_FOUND');
    }

    const inviteToken = `INV-${uuidv4().substring(0, 8).toUpperCase()}`;

    const group = await this.prisma.group.create({
      data: {
        eventId,
        leaderId: userId,
        name,
        inviteToken,
        memberCount: 1,
      },
    });

    return {
      groupId: group.id,
      inviteToken: group.inviteToken,
    };
  }

  async joinGroup(userId: string, dto: JoinGroupDto) {
    const { inviteToken } = dto;

    return this.prisma.$transaction(async (tx) => {
      const group = await tx.group.findUnique({
        where: { inviteToken },
      });
      if (!group) {
        throw new BadRequestException('GROUP_NOT_FOUND');
      }

      // Hardcoded cap of 5 as per PRD specifications (unless event overrides, default to 5)
      if (group.memberCount >= 5) {
        throw new BadRequestException('GROUP_MAX_LIMIT_REACHED');
      }

      const updatedGroup = await tx.group.update({
        where: { id: group.id },
        data: {
          memberCount: { increment: 1 },
        },
      });

      return {
        success: true,
        memberCount: updatedGroup.memberCount,
      };
    });
  }
}
