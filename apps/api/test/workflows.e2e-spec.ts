/* eslint-disable @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unused-vars */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { RedisService } from '../src/redis/redis.service';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';

describe('End-to-End Core Workflows (E2E Specs)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let redis: RedisService;
  let config: ConfigService;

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
    config = moduleFixture.get<ConfigService>(ConfigService);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    // Clear out data
    await prisma.scanConflict.deleteMany();
    await prisma.credentialToken.deleteMany();
    await prisma.transaction.deleteMany();
    await prisma.ticket.deleteMany();
    await prisma.group.deleteMany();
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
  });

  it('should successfully carry out all workflows: Auth, Events, Groups, and Scanning', async () => {
    // ----------------------------------------------------
    // 1. AUTH WORKFLOW
    // ----------------------------------------------------

    // A. Register Admin
    const regAdminRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'admin@vault.com',
        password: 'securepassword123',
        name: 'Admin User',
        role: 'ADMIN',
      })
      .expect(201);

    expect(regAdminRes.body.success).toBe(true);
    expect(regAdminRes.body.data.user.email).toBe('admin@vault.com');
    expect(regAdminRes.body.data.user.role).toBe('ADMIN');

    // B. Register Buyer
    const regBuyerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'buyer@vault.com',
        password: 'securepassword123',
        name: 'Buyer User',
        role: 'BUYER',
      })
      .expect(201);

    expect(regBuyerRes.body.success).toBe(true);

    // C. Register Scanner
    const regScannerRes = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'scanner@vault.com',
        password: 'securepassword123',
        name: 'Scanner User',
        role: 'SCANNER',
      })
      .expect(201);

    // D. Login Admin
    const loginAdminRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'admin@vault.com',
        password: 'securepassword123',
      })
      .expect(201);

    expect(loginAdminRes.body.success).toBe(true);
    expect(loginAdminRes.body.data.accessToken).toBeDefined();
    const adminToken = loginAdminRes.body.data.accessToken;

    // E. Login Buyer
    const loginBuyerRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'buyer@vault.com',
        password: 'securepassword123',
      })
      .expect(201);

    expect(loginBuyerRes.body.success).toBe(true);
    const buyerToken = loginBuyerRes.body.data.accessToken;
    const buyerId = loginBuyerRes.body.data.user.id;

    // F. Login Scanner
    const loginScannerRes = await request(app.getHttpServer())
      .post('/auth/login')
      .send({
        email: 'scanner@vault.com',
        password: 'securepassword123',
      })
      .expect(201);

    expect(loginScannerRes.body.success).toBe(true);
    const scannerToken = loginScannerRes.body.data.accessToken;
    const scannerUserId = loginScannerRes.body.data.user.id;

    // G. Verify GET /auth/me
    const meRes = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${buyerToken}`)
      .expect(200);

    expect(meRes.body.success).toBe(true);
    expect(meRes.body.data.user.email).toBe('buyer@vault.com');

    // ----------------------------------------------------
    // 2. EVENT ENGINE WORKFLOW
    // ----------------------------------------------------

    // A. Create Event (Admin Only)
    const createEventRes = await request(app.getHttpServer())
      .post('/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Tennis Cup 2026',
        slug: 'tennis-2k26',
        date: '2026-12-01T09:00:00.000Z',
        venue: 'Grand Center Court',
        category: 'Sports',
        isOpen: true,
        tiers: [
          { name: 'Standard Pass', price: 299.0, capacity: 100 },
          { name: 'VIP Pass', price: 999.0, capacity: 20 },
        ],
      })
      .expect(201);

    expect(createEventRes.body.success).toBe(true);
    expect(createEventRes.body.data.name).toBe('Tennis Cup 2026');
    const eventId = createEventRes.body.data.id;
    const tierId = createEventRes.body.data.tiers[0].id;

    // Verify Redis capacity keys initialized
    const tierCapacity = await redis
      .getClient()
      .get(`event:capacity:${tierId}`);
    expect(parseInt(tierCapacity || '0')).toBe(100);

    // B. List Events
    const listEventsRes = await request(app.getHttpServer())
      .get('/events')
      .expect(200);

    expect(listEventsRes.body.success).toBe(true);
    expect(listEventsRes.body.data.length).toBe(1);

    // C. Get Event by Slug
    const getEventRes = await request(app.getHttpServer())
      .get('/events/tennis-2k26')
      .expect(200);

    expect(getEventRes.body.success).toBe(true);
    expect(getEventRes.body.data.name).toBe('Tennis Cup 2026');

    // ----------------------------------------------------
    // 3. GROUP REGISTRATIONS WORKFLOW
    // ----------------------------------------------------

    // A. Create Group
    const createGroupRes = await request(app.getHttpServer())
      .post('/groups/create')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        eventId,
        name: 'Ace Smashers',
      })
      .expect(201);

    expect(createGroupRes.body.success).toBe(true);
    expect(createGroupRes.body.data.inviteToken).toBeDefined();
    const inviteToken = createGroupRes.body.data.inviteToken;

    // B. Join Group (Scanner user joining group as a buyer)
    const joinGroupRes = await request(app.getHttpServer())
      .post('/groups/join')
      .set('Authorization', `Bearer ${scannerToken}`)
      .send({
        inviteToken,
      })
      .expect(201);

    expect(joinGroupRes.body.success).toBe(true);
    expect(joinGroupRes.body.data.memberCount).toBe(2);

    // ----------------------------------------------------
    // 4. TICKETING & SCANNING WORKFLOW
    // ----------------------------------------------------

    // A. Checkout Ticket
    const checkoutRes = await request(app.getHttpServer())
      .post('/tickets/checkout')
      .set('x-user-id', buyerId)
      .send({
        eventId,
        tierId,
        quantity: 1,
      })
      .expect(201);

    expect(checkoutRes.body.success).toBe(true);
    const ticketId = checkoutRes.body.data.checkoutId;

    // B. Force Confirm Ticket in DB & Generate Cryptographic Credential
    const privateKeyEnv = config.get<string>('RSA_PRIVATE_KEY') || '';
    const privateKey = privateKeyEnv.replace(/\\n/g, '\n');
    const qrSignature = jwt.sign(
      { sub: buyerId, tkt: ticketId, evt: eventId, msk: 1 },
      privateKey,
      { algorithm: 'RS256', expiresIn: '1d' },
    );

    await prisma.ticket.update({
      where: { id: ticketId },
      data: { status: 'CONFIRMED' },
    });

    await prisma.credentialToken.create({
      data: {
        userId: buyerId,
        ticketId,
        payload: qrSignature,
        qrImageUrl: 'dummy_url',
      },
    });

    // C. Scan Ticket (Scanner Role Required)
    const scanRes = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/scan`)
      .set('Authorization', `Bearer ${scannerToken}`)
      .send({
        qrToken: qrSignature,
      })
      .expect(201);

    expect(scanRes.body.success).toBe(true);
    expect(scanRes.body.data.status).toBe('GRANTED');
    expect(scanRes.body.data.attendeeName).toBe('Buyer User');

    // D. Scan Same Ticket Again (Should succeed and increment scan count)
    const scanRes2 = await request(app.getHttpServer())
      .post(`/tickets/${ticketId}/scan`)
      .set('Authorization', `Bearer ${scannerToken}`)
      .send({
        qrToken: qrSignature,
      })
      .expect(201);

    expect(scanRes2.body.success).toBe(true);
    expect(scanRes2.body.data.status).toBe('GRANTED');
    expect(scanRes2.body.data.scanCount).toBe(2);

    // E. Create another ticket and test Batch Syncing
    const checkoutRes2 = await request(app.getHttpServer())
      .post('/tickets/checkout')
      .set('x-user-id', scannerUserId)
      .send({
        eventId,
        tierId,
        quantity: 1,
      })
      .expect(201);

    const ticketId2 = checkoutRes2.body.data.checkoutId;

    await prisma.ticket.update({
      where: { id: ticketId2 },
      data: { status: 'CONFIRMED' },
    });

    await prisma.credentialToken.create({
      data: {
        userId: scannerUserId,
        ticketId: ticketId2,
        payload: 'dummy_payload',
      },
    });

    const batchRes = await request(app.getHttpServer())
      .post('/credentials/scan/batch')
      .set('Authorization', `Bearer ${scannerToken}`)
      .send({
        scans: [
          {
            ticketId: ticketId2,
            scannedAt: Date.now(),
            scannerUserId,
          },
          // Scan 1 again
          {
            ticketId,
            scannedAt: Date.now(),
            scannerUserId,
          },
        ],
      })
      .expect(201);

    expect(batchRes.body.success).toBe(true);
    expect(batchRes.body.data.successIds).toContain(ticketId2);
    expect(batchRes.body.data.successIds).toContain(ticketId);
    expect(batchRes.body.data.conflicts.length).toBe(0);
  });
});
