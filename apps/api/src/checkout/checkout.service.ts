import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CheckoutService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async checkout(userId: string, dto: CreateCheckoutDto) {
    const { eventId, tierId, quantity, groupId } = dto;

    // Ensure Redis key exists and is populated
    const key = `event:capacity:${tierId}`;
    const exists = await this.redis.getClient().exists(key);
    if (!exists) {
      const tier = await this.prisma.ticketTier.findUnique({
        where: { id: tierId },
      });
      if (!tier) {
        throw new BadRequestException('TIER_NOT_FOUND');
      }
      const initialCapacity = tier.capacity - tier.soldCount;
      // Set the initial capacity in Redis if it does not exist
      await this.redis.getClient().set(key, initialCapacity, 'NX');
    }

    // 1. Layer 1 Check (Optimistic DECR in Redis)
    const newCap = await this.redis.decrCapacity(tierId, quantity);
    if (newCap < 0) {
      await this.redis.incrCapacity(tierId, quantity);
      throw new BadRequestException('INSUFFICIENT_CAPACITY');
    }

    // 2. Layer 2 Lock (Redis Distributed Lock)
    const lockToken = await this.redis.acquireLock(tierId);
    if (!lockToken) {
      await this.redis.incrCapacity(tierId, quantity);
      throw new BadRequestException('BUSY_INVENTORY_LOCK');
    }

    try {
      // 3. Layer 3 Transaction & DB Lock
      const result = await this.prisma.$transaction(async (tx) => {
        // Execute raw SELECT FOR UPDATE row-level write lock
        await tx.$executeRaw`SELECT id, capacity, "soldCount" FROM "TicketTier" WHERE id = ${tierId} FOR UPDATE`;

        const tier = await tx.ticketTier.findUnique({
          where: { id: tierId },
        });

        if (!tier || tier.soldCount + quantity > tier.capacity) {
          throw new BadRequestException('INSUFFICIENT_CAPACITY');
        }

        // Deduct inventory capacity in DB (increment soldCount)
        await tx.ticketTier.update({
          where: { id: tierId },
          data: { soldCount: { increment: quantity } },
        });

        const gatewayOrderId = `order_${uuidv4().substring(0, 16)}`;

        // Save pending tickets and transactions
        const ticket = await tx.ticket.create({
          data: {
            eventId,
            tierId,
            userId,
            groupId,
            referenceCode: `TKT-${uuidv4().substring(0, 8).toUpperCase()}`,
            status: 'PENDING',
          },
        });

        const transaction = await tx.transaction.create({
          data: {
            ticketId: ticket.id,
            gatewayOrderId,
            amount: tier.price * quantity,
            status: 'PENDING',
          },
        });

        return {
          checkoutId: ticket.id,
          razorpayOrderId: gatewayOrderId,
          amount: transaction.amount,
        };
      });

      return result;
    } catch (err) {
      // Revert Redis Capacity Count
      await this.redis.incrCapacity(tierId, quantity);
      throw err;
    } finally {
      // 4. Release lock
      await this.redis.releaseLock(tierId, lockToken);
    }
  }

  async getDemoEvent() {
    return this.prisma.event.findFirst({
      include: {
        tiers: true,
      },
    });
  }
}
