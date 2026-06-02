/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import * as crypto from 'crypto';

@Injectable()
export class PaymentsService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    @InjectQueue('ticket-queue') private ticketQueue: Queue,
  ) {}

  verifySignature(rawBody: string, signature: string): boolean {
    const secret = this.config.get<string>('RAZORPAY_WEBHOOK_SECRET');
    if (!secret) {
      return false;
    }
    const expected = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');
    return expected === signature;
  }

  async processWebhook(eventId: string, rawPayload: any) {
    const payload =
      typeof rawPayload === 'string' ? JSON.parse(rawPayload) : rawPayload;
    const orderId = payload.payload?.payment?.entity?.order_id;
    const paymentId = payload.payload?.payment?.entity?.id;

    console.log('🔔 Processing webhook:', { eventId, orderId, paymentId });

    // Check Idempotency Gate
    try {
      await this.prisma.webhookEvent.create({
        data: {
          id: eventId,
          status: 'PENDING',
          payload,
        },
      });
      console.log('✅ Webhook event created in DB');
    } catch {
      // Prisma duplicate entry error P2002
      console.log('⚠️ Webhook already processed');
      return { success: true, message: 'Event already processed' };
    }

    // Queue Async confirming job in BullMQ
    console.log('📤 Enqueueing ticket confirmation job...');
    await this.ticketQueue.add('confirm-ticket', {
      orderId,
      paymentId,
      webhookEventId: eventId,
    });
    console.log('✅ Job enqueued');

    return { success: true, message: 'Event queued for execution' };
  }
}
