/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '@nestjs/config';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { v4 as uuidv4 } from 'uuid';
import * as jwt from 'jsonwebtoken';
import { ArenaGateway } from '../arena/arena.gateway';

@Injectable()
export class CheckoutService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private config: ConfigService,
    private arenaGateway: ArenaGateway,
  ) {}

  async checkout(userId: string, dto: CreateCheckoutDto) {
    const { eventId, tierId, quantity, groupId } = dto;

    let resolvedGroupId = groupId;
    if (!resolvedGroupId) {
      const userGroup = await this.prisma.group.findFirst({
        where: { eventId, leaderId: userId },
      });
      if (userGroup) {
        resolvedGroupId = userGroup.id;
      }
    }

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
            groupId: resolvedGroupId,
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

  async scanTicket(ticketId: string, qrToken: string) {
    // 1. Verify cryptographic RS256 token signature
    const publicKeyEnv = this.config.get<string>('RSA_PUBLIC_KEY');
    if (!publicKeyEnv) {
      throw new Error('RSA_PUBLIC_KEY is not defined in the configuration');
    }
    const publicKey = publicKeyEnv.replace(/\\n/g, '\n');

    let decoded: any;
    try {
      decoded = jwt.verify(qrToken, publicKey, { algorithms: ['RS256'] });
    } catch {
      throw new BadRequestException('INVALID_CREDENTIALS_SIGNATURE');
    }

    const { tkt } = decoded;
    if (tkt !== ticketId) {
      throw new BadRequestException('TICKET_ID_MISMATCH');
    }

    // 2. Transactional check and check-in updates
    const result = await this.prisma.$transaction(async (tx) => {
      const ticket = await tx.ticket.findUnique({
        where: { id: ticketId },
        include: {
          user: true,
          credentialToken: true,
        },
      });

      if (!ticket) {
        throw new BadRequestException('TICKET_NOT_FOUND');
      }

      if (ticket.status !== 'CONFIRMED') {
        throw new BadRequestException('TICKET_NOT_CONFIRMED');
      }

      const credential = ticket.credentialToken;
      if (!credential) {
        throw new BadRequestException('CREDENTIAL_NOT_FOUND');
      }

      const updatedCredential = await tx.credentialToken.update({
        where: { ticketId },
        data: {
          scanCount: { increment: 1 },
          lastScannedAt: new Date(),
        },
      });

      return {
        status: 'GRANTED',
        attendeeName: ticket.user.name,
        ticketCode: ticket.referenceCode,
        scanCount: updatedCredential.scanCount,
        lastScannedAt: updatedCredential.lastScannedAt,
      };
    });

    if (result && result.status === 'GRANTED') {
      this.arenaGateway.broadcastCredentialScanned(
        ticketId,
        result.scanCount,
        result.lastScannedAt,
      );
    }

    return result;
  }

  async syncBatchScans(
    scans: Array<{
      ticketId: string;
      scannedAt: number;
      scannerUserId: string;
    }>,
  ) {
    const successIds: string[] = [];
    const failedIds: string[] = [];

    for (const scan of scans) {
      const { ticketId, scannedAt } = scan;
      try {
        const result = await this.prisma.$transaction(async (tx) => {
          const ticket = await tx.ticket.findUnique({
            where: { id: ticketId },
            include: { credentialToken: true },
          });

          if (!ticket) {
            throw new Error('TICKET_NOT_FOUND');
          }

          const credential = ticket.credentialToken;
          if (!credential) {
            throw new Error('CREDENTIAL_NOT_FOUND');
          }

          const updatedCredential = await tx.credentialToken.update({
            where: { ticketId },
            data: {
              scanCount: { increment: 1 },
              lastScannedAt: new Date(scannedAt),
            },
          });

          return {
            scanCount: updatedCredential.scanCount,
            lastScannedAt: updatedCredential.lastScannedAt,
          };
        });

        successIds.push(ticketId);
        this.arenaGateway.broadcastCredentialScanned(
          ticketId,
          result.scanCount,
          result.lastScannedAt,
        );
      } catch {
        failedIds.push(ticketId);
      }
    }

    return {
      successIds,
      failedIds,
      conflicts: [],
    };
  }

  async getDemoEvent() {
    return this.prisma.event.findFirst({
      include: {
        tiers: true,
      },
    });
  }

  async getTicketDetails(ticketId: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        credentialToken: true,
        event: true,
        tier: true,
      },
    });

    if (!ticket) {
      throw new BadRequestException('TICKET_NOT_FOUND');
    }

    return {
      id: ticket.id,
      referenceCode: ticket.referenceCode,
      status: ticket.status,
      eventId: ticket.eventId,
      tierId: ticket.tierId,
      eventName: ticket.event.name,
      tierName: ticket.tier.name,
      qrImageUrl: ticket.credentialToken?.qrImageUrl || null,
      qrPayload: ticket.credentialToken?.payload || null,
      isReady: !!ticket.credentialToken?.qrImageUrl,
    };
  }

  async getDashboardStats() {
    const transactions = await this.prisma.transaction.aggregate({
      where: { status: 'SUCCESS' },
      _sum: { amount: true },
    });

    const ticketsSold = await this.prisma.ticket.count({
      where: { status: 'CONFIRMED' },
    });

    const tiers = await this.prisma.ticketTier.findMany();
    const capacityRemaining = tiers.reduce(
      (sum, tier) => sum + Math.max(0, tier.capacity - tier.soldCount),
      0,
    );

    const checkedIn = await this.prisma.credentialToken.count({
      where: { scanCount: { gt: 0 } },
    });

    return {
      totalSales: transactions._sum.amount || 0,
      ticketsSold,
      capacityRemaining,
      checkedIn,
    };
  }

  async getUserTickets(userId: string) {
    return this.prisma.ticket.findMany({
      where: { userId, status: 'CONFIRMED' },
      include: {
        credentialToken: true,
        event: true,
        tier: true,
      },
    });
  }

  async getAllTickets() {
    return this.prisma.ticket.findMany({
      include: {
        user: true,
        event: true,
        tier: true,
        credentialToken: true,
        group: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });
  }

  async getScanProfile(ticketId: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: {
        user: true,
        event: true,
        tier: true,
        credentialToken: true,
        group: true,
      },
    });

    if (!ticket) {
      throw new BadRequestException('TICKET_NOT_FOUND');
    }

    return {
      ticketId: ticket.id,
      referenceCode: ticket.referenceCode,
      status: ticket.status,
      attendee: {
        name: ticket.user.name,
        email: ticket.user.email,
      },
      event: {
        name: ticket.event.name,
        venue: ticket.event.venue,
        date: ticket.event.date,
      },
      tier: {
        name: ticket.tier.name,
        price: ticket.tier.price,
      },
      group: ticket.group ? { name: ticket.group.name } : null,
      scanCount: ticket.credentialToken?.scanCount ?? 0,
      lastScannedAt: ticket.credentialToken?.lastScannedAt ?? null,
    };
  }
}
