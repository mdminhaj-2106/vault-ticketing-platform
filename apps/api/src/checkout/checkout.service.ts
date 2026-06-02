/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '@nestjs/config';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { v4 as uuidv4 } from 'uuid';
import * as jwt from 'jsonwebtoken';

@Injectable()
export class CheckoutService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
    private config: ConfigService,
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
    let isDuplicate = false;
    let firstScanTime: Date = new Date();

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

      // Check for duplicate check-ins
      if (credential.scanCount > 0) {
        isDuplicate = true;
        firstScanTime = credential.lastScannedAt || new Date();
        return null;
      }

      await tx.credentialToken.update({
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
      };
    });

    if (isDuplicate) {
      // Log ScanConflict outside the transaction so it persists
      await this.prisma.scanConflict.create({
        data: {
          ticketId,
          firstScanDevice: 'Primary Gate Terminal',
          firstScanTime,
          conflictScanDevice: 'Conflict Gate Terminal',
          conflictScanTime: new Date(),
          resolved: false,
        },
      });
      throw new BadRequestException('DUPLICATE_CHECKIN');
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
    const conflicts: Array<{
      ticketId: string;
      message: string;
      firstScannedAt: Date;
    }> = [];

    for (const scan of scans) {
      const { ticketId, scannedAt, scannerUserId } = scan;
      try {
        let isDuplicate = false;
        let firstScanTime: Date = new Date();

        await this.prisma.$transaction(async (tx) => {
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

          if (credential.scanCount > 0) {
            isDuplicate = true;
            firstScanTime = credential.lastScannedAt || new Date();
            return;
          }

          await tx.credentialToken.update({
            where: { ticketId },
            data: {
              scanCount: 1,
              lastScannedAt: new Date(scannedAt),
            },
          });
          successIds.push(ticketId);
        });

        if (isDuplicate) {
          // Log conflict outside transaction so it is not rolled back
          await this.prisma.scanConflict.create({
            data: {
              ticketId,
              firstScanDevice: 'Original Sync Terminal',
              firstScanTime,
              conflictScanDevice: `Offline Terminal (Scanner User: ${scannerUserId})`,
              conflictScanTime: new Date(scannedAt),
              resolved: false,
            },
          });
          conflicts.push({
            ticketId,
            message: 'DUPLICATE_OFFLINE_CHECKIN',
            firstScannedAt: firstScanTime,
          });
        }
      } catch {
        failedIds.push(ticketId);
      }
    }

    return {
      successIds,
      failedIds,
      conflicts,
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
}
