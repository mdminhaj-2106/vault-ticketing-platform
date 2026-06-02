/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';

@Injectable()
export class EventsService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async listEvents(category?: string, isOpen?: string) {
    const where: any = {};
    if (category) {
      where.category = category;
    }
    if (isOpen !== undefined) {
      where.isOpen = isOpen === 'true';
    }

    return this.prisma.event.findMany({
      where,
      include: {
        tiers: true,
      },
      orderBy: {
        date: 'asc',
      },
    });
  }

  async getEventBySlug(slug: string) {
    const event = await this.prisma.event.findUnique({
      where: { slug },
      include: {
        tiers: true,
      },
    });
    if (!event) {
      throw new BadRequestException('EVENT_NOT_FOUND');
    }
    return event;
  }

  async createEvent(dto: CreateEventDto) {
    const { name, slug, date, venue, isOpen, category, tiers } = dto;

    const existing = await this.prisma.event.findUnique({
      where: { slug },
    });
    if (existing) {
      throw new BadRequestException('EVENT_ALREADY_EXISTS');
    }

    let org = await this.prisma.organization.findFirst();
    if (!org) {
      org = await this.prisma.organization.create({
        data: {
          name: 'Infinito Academy',
          slug: 'infinito-academy',
          contactEmail: 'contact@infinito.academy',
          tier: 'PRO',
        },
      });
    }

    // Wrap event and tier creation in transaction
    const event = await this.prisma.$transaction(async (tx) => {
      const createdEvent = await tx.event.create({
        data: {
          organizationId: org.id,
          name,
          slug,
          date: new Date(date),
          venue,
          isOpen: isOpen !== undefined ? isOpen : true,
          category,
        },
      });

      const createdTiers = [];
      for (const tier of tiers) {
        const createdTier = await tx.ticketTier.create({
          data: {
            eventId: createdEvent.id,
            name: tier.name,
            price: tier.price,
            capacity: tier.capacity,
          },
        });
        createdTiers.push(createdTier);
      }

      return {
        ...createdEvent,
        tiers: createdTiers,
      };
    });

    // Seeding capacities in Redis
    for (const tier of event.tiers) {
      const key = `event:capacity:${tier.id}`;
      await this.redis.getClient().set(key, tier.capacity);
    }

    return event;
  }

  async updateEvent(id: string, dto: UpdateEventDto) {
    const { name, slug, date, venue, isOpen, category } = dto;

    const event = await this.prisma.event.findUnique({
      where: { id },
    });
    if (!event) {
      throw new BadRequestException('EVENT_NOT_FOUND');
    }

    if (slug && slug !== event.slug) {
      const existing = await this.prisma.event.findUnique({
        where: { slug },
      });
      if (existing) {
        throw new BadRequestException('EVENT_ALREADY_EXISTS');
      }
    }

    return this.prisma.event.update({
      where: { id },
      data: {
        name,
        slug,
        date: date ? new Date(date) : undefined,
        venue,
        isOpen,
        category,
      },
      include: {
        tiers: true,
      },
    });
  }

  async deleteEvent(id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: { tiers: true },
    });
    if (!event) {
      throw new BadRequestException('EVENT_NOT_FOUND');
    }

    const deletedEvent = await this.prisma.event.delete({
      where: { id },
    });

    // Clean up Redis keys for all ticket tiers associated with this event
    for (const tier of event.tiers) {
      const key = `event:capacity:${tier.id}`;
      await this.redis.getClient().del(key);
    }

    return deletedEvent;
  }
}
