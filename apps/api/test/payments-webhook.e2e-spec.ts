/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/unbound-method */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { getQueueToken } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import * as crypto from 'crypto';

describe('Payments Webhook Idempotency (E2E Specs)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let ticketQueue: Queue;
  const webhookSecret = 'test_webhook_secret_key';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get<PrismaService>(PrismaService);
    ticketQueue = moduleFixture.get<Queue>(getQueueToken('ticket-queue'));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await prisma.webhookEvent.deleteMany();
    jest.spyOn(ticketQueue, 'add').mockResolvedValue({} as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should successfully capture signature-verified webhook and ignore subsequent duplicate webhook attempts', async () => {
    const eventId = 'evt_razorpay_999888';

    // Sample Razorpay payload structure
    const payload = {
      id: eventId,
      entity: 'event',
      account_id: 'acc_111',
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_ABC123XYZ',
            amount: 49900,
            currency: 'INR',
            status: 'captured',
            order_id: 'order_999XYZ',
          },
        },
      },
      created_at: 1623456789,
    };

    const rawBody = JSON.stringify(payload);

    // Generate valid HMAC SHA-256 signature
    const signature = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    // 1. Send first webhook request (should succeed and queue the job)
    const res1 = await request(app.getHttpServer())
      .post('/payments/razorpay-webhook')
      .set('x-razorpay-signature', signature)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res1.status).toBe(201);
    expect(res1.body).toEqual({
      success: true,
      message: 'Event queued for execution',
    });

    // 2. Send second identical webhook request (should succeed but bypass queueing)
    const res2 = await request(app.getHttpServer())
      .post('/payments/razorpay-webhook')
      .set('x-razorpay-signature', signature)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res2.status).toBe(201);
    expect(res2.body).toEqual({
      success: true,
      message: 'Event already processed',
    });

    // 3. Send third identical webhook request (should also succeed but bypass queueing)
    const res3 = await request(app.getHttpServer())
      .post('/payments/razorpay-webhook')
      .set('x-razorpay-signature', signature)
      .set('Content-Type', 'application/json')
      .send(payload);

    expect(res3.status).toBe(201);
    expect(res3.body).toEqual({
      success: true,
      message: 'Event already processed',
    });

    // Verify queue.add was called EXACTLY ONCE
    expect(ticketQueue.add).toHaveBeenCalledTimes(1);
    expect(ticketQueue.add).toHaveBeenCalledWith('confirm-ticket', {
      orderId: 'order_999XYZ',
      paymentId: 'pay_ABC123XYZ',
      webhookEventId: eventId,
    });

    // Verify that WebhookEvent is present in database
    const dbEvent = await prisma.webhookEvent.findUnique({
      where: { id: eventId },
    });
    expect(dbEvent).toBeDefined();
    expect(dbEvent?.id).toBe(eventId);
  });

  it('should reject requests with missing signature', async () => {
    const res = await request(app.getHttpServer())
      .post('/payments/razorpay-webhook')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('MISSING_SIGNATURE');
  });

  it('should reject requests with invalid signature', async () => {
    const res = await request(app.getHttpServer())
      .post('/payments/razorpay-webhook')
      .set('x-razorpay-signature', 'invalid_sig_value')
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('INVALID_SIGNATURE');
  });
});
