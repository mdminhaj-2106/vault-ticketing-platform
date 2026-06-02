/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { RedisService } from '../src/redis/redis.service';

describe('Checkout Concurrency Shield (Integration Specs)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let eventId: string;
  let tierId: string;

  beforeAll(async () => {
    const dbUrl = process.env.DATABASE_URL || '';
    if (!dbUrl.includes('vault_test') && !dbUrl.includes('test')) {
      throw new Error(`[CRITICAL] Aborted test to prevent wiping the non-test database: ${dbUrl}`);
    }

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prisma = moduleFixture.get<PrismaService>(PrismaService);
    redis = moduleFixture.get<RedisService>(RedisService);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Clear out data
    await prisma.transaction.deleteMany();
    await prisma.ticket.deleteMany();
    await prisma.ticketTier.deleteMany();
    await prisma.event.deleteMany();
    await prisma.organization.deleteMany();
    await prisma.user.deleteMany();

    // Reset Redis keys
    const redisClient = redis.getClient();
    const keys = await redisClient.keys('*');
    if (keys.length > 0) {
      await redisClient.del(...keys);
    }

    // Create test user, organization, event, and a ticket tier with EXACTLY 1 remaining capacity
    await prisma.user.create({
      data: {
        id: 'f745e5fb-fb83-4a11-a83d-3b7c93bc1ba9',
        email: 'concurrency_buyer@vault.com',
        name: 'Concurrency Buyer',
        passwordHash: 'dummy_hash',
        role: 'BUYER',
      },
    });

    const org = await prisma.organization.create({
      data: {
        name: 'Concurrency Org',
        slug: 'concurrency-org',
        contactEmail: 'concurrency@org.com',
      },
    });

    const event = await prisma.event.create({
      data: {
        organizationId: org.id,
        name: 'Concurrency Event',
        slug: 'concurrency-event',
        date: new Date(),
        venue: 'Concurrency Arena',
        category: 'Sports',
      },
    });

    eventId = event.id;

    const tier = await prisma.ticketTier.create({
      data: {
        eventId: event.id,
        name: 'Limited VIP Pass',
        price: 1000.0,
        capacity: 1, // Only 1 ticket available!
        soldCount: 0,
      },
    });

    tierId = tier.id;
  });

  it('should successfully buy exactly 1 ticket and reject the other 4 concurrent requests with INSUFFICIENT_CAPACITY or BUSY_INVENTORY_LOCK', async () => {
    // We send 5 concurrent requests
    const promises = Array.from({ length: 5 }).map((_, i) =>
      request(app.getHttpServer())
        .post('/tickets/checkout')
        .set('x-user-id', 'f745e5fb-fb83-4a11-a83d-3b7c93bc1ba9')
        .set('x-request-id', `req_${i}`)
        .send({
          eventId,
          tierId,
          quantity: 1,
        }),
    );

    const responses = await Promise.all(promises);

    let successCount = 0;
    let failureCount = 0;
    const failureMessages: string[] = [];

    for (const res of responses) {
      if (res.status === 201 && res.body.success) {
        successCount++;
      } else {
        failureCount++;
        failureMessages.push(res.body.message);
      }
    }

    // Verify exactly 1 succeeded and 4 failed
    expect(successCount).toBe(1);
    expect(failureCount).toBe(4);

    // Verify all failures have correct exception messages
    for (const msg of failureMessages) {
      expect(['INSUFFICIENT_CAPACITY', 'BUSY_INVENTORY_LOCK']).toContain(msg);
    }

    // Verify that soldCount in database is exactly 1
    const finalTier = await prisma.ticketTier.findUnique({
      where: { id: tierId },
    });
    expect(finalTier?.soldCount).toBe(1);

    // Verify exactly 1 confirmed/pending ticket has been created in DB
    const ticketCount = await prisma.ticket.count({
      where: { tierId },
    });
    expect(ticketCount).toBe(1);
  });
});
