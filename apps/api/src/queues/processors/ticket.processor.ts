/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import { ArenaGateway } from '../../arena/arena.gateway';
import * as jwt from 'jsonwebtoken';
import * as qrcode from 'qrcode';

@Processor('ticket-queue')
export class TicketProcessor extends WorkerHost {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private arenaGateway: ArenaGateway,
  ) {
    super();
  }

  async process(job: Job<any>): Promise<any> {
    const { orderId, paymentId, webhookEventId } = job.data;

    console.log('🎫 Processing ticket job:', {
      orderId,
      paymentId,
      webhookEventId,
    });

    await this.prisma.$transaction(async (tx) => {
      // Find transaction and include its ticket
      const transaction = await tx.transaction.findUnique({
        where: { gatewayOrderId: orderId },
        include: { ticket: true },
      });

      console.log('💾 Transaction lookup:', {
        found: !!transaction,
        status: transaction?.status,
      });

      if (!transaction || transaction.status === 'SUCCESS') {
        console.log('⚠️ Skipping: transaction not found or already processed');
        return;
      }

      // Transition States programmatically
      await tx.transaction.update({
        where: { id: transaction.id },
        data: {
          status: 'SUCCESS',
          gatewayPaymentId: paymentId,
        },
      });

      const ticket = await tx.ticket.update({
        where: { id: transaction.ticketId },
        data: { status: 'CONFIRMED' },
      });

      console.log('✅ Ticket confirmed:', ticket.id);

      // 16-bit binary payload bitmask mapping
      // Bit 0 = General Access, Bit 1 = Lunch Day 1, Bit 7 = VIP
      const bitmask = 0b00000011; // Standard admission + General Gate

      // RS256 Cryptographic pass compilation
      const privateKeyEnv = this.config.get<string>('RSA_PRIVATE_KEY');
      if (!privateKeyEnv) {
        throw new Error('RSA_PRIVATE_KEY is not defined in the configuration');
      }
      const privateKey = privateKeyEnv.replace(/\\n/g, '\n');

      const payload = {
        sub: transaction.ticket.userId,
        tkt: ticket.id,
        evt: ticket.eventId,
        msk: bitmask,
      };

      const qrSignature = jwt.sign(payload, privateKey, {
        algorithm: 'RS256',
        expiresIn: '7d',
      });
      const qrDataUrl = await qrcode.toDataURL(qrSignature);

      console.log('🎨 QR generated for ticket:', ticket.id);

      // Save credential
      const credential = await tx.credentialToken.create({
        data: {
          userId: transaction.ticket.userId,
          ticketId: ticket.id,
          payload: qrSignature,
          qrImageUrl: qrDataUrl,
        },
      });

      console.log('💾 Credential saved:', credential.id);

      // Update Webhook processed state
      await tx.webhookEvent.update({
        where: { id: webhookEventId },
        data: {
          status: 'PROCESSED',
          processedAt: new Date(),
        },
      });

      // Fetch full ticket details for frontend real-time sync
      const fullTicket = await tx.ticket.findUnique({
        where: { id: ticket.id },
        include: {
          user: true,
          event: true,
          tier: true,
          credentialToken: true,
          group: true,
        },
      });

      console.log('✅ Webhook marked as processed');

      // Broadcast WebSocket real-time notification
      if (fullTicket) {
        this.arenaGateway.broadcastTicketConfirmed(
          fullTicket,
          transaction.amount,
        );
      }
    });
  }
}
