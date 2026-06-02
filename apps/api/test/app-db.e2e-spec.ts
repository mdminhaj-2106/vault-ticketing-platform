import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Application Bootstrapping & DB connectivity (E2E)', () => {
  let app: INestApplication;
  let prismaService: PrismaService;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    prismaService = moduleFixture.get<PrismaService>(PrismaService);
    await app.init();

    // Re-seed programmatic records for isolation
    await prismaService.organization.deleteMany();
    await prismaService.user.deleteMany();

    const org = await prismaService.organization.create({
      data: {
        name: 'Infinito Academy',
        slug: 'infinito-academy',
        contactEmail: 'contact@infinito.academy',
        tier: 'PRO',
      },
    });

    const event = await prismaService.event.create({
      data: {
        organizationId: org.id,
        name: 'Infinito Sports Fest 2026',
        slug: 'infinito-2k26',
        date: new Date('2026-06-02T13:53:29Z'),
        venue: 'Infinito Arena',
        isOpen: true,
        category: 'Sports',
      },
    });

    await prismaService.ticketTier.create({
      data: {
        eventId: event.id,
        name: 'General Admission',
        price: 499.0,
        capacity: 4000,
      },
    });

    await prismaService.ticketTier.create({
      data: {
        eventId: event.id,
        name: 'VIP Pass',
        price: 1499.0,
        capacity: 1000,
      },
    });

    await prismaService.user.create({
      data: {
        email: 'admin@vault.com',
        name: 'Vault Admin',
        role: 'ADMIN',
        passwordHash: '$2b$10$VaultSecureHashDummyForSeedingPurposes1234567890',
        isVerified: true,
      },
    });

    await prismaService.user.create({
      data: {
        email: 'scanner@vault.com',
        name: 'Vault Scanner',
        role: 'SCANNER',
        passwordHash: '$2b$10$VaultSecureHashDummyForSeedingPurposes1234567890',
        isVerified: true,
      },
    });

    await prismaService.user.create({
      data: {
        email: 'buyer@vault.com',
        name: 'Vault Buyer',
        role: 'BUYER',
        passwordHash: '$2b$10$VaultSecureHashDummyForSeedingPurposes1234567890',
        isVerified: true,
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('should successfully boot the application and serve GET / health route', async () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
    const response = await request(app.getHttpServer()).get('/').expect(200);

    expect(response.text).toBeDefined();
    console.log(`Root GET / returned: "${response.text}"`);
  });

  it('should verify direct NestJS service-to-database connection and query properties', async () => {
    // Assert PrismaService is fully injected
    expect(prismaService).toBeDefined();

    // Query databases directly via the service
    const orgs = await prismaService.organization.findMany();
    expect(orgs).toBeDefined();
    expect(Array.isArray(orgs)).toBe(true);
    console.log(`Database organization count: ${orgs.length}`);
  });

  it('should validate seeded test records exist and match expectations (seed validation)', async () => {
    // Check organization seeded
    const org = await prismaService.organization.findUnique({
      where: { slug: 'infinito-academy' },
    });
    expect(org).not.toBeNull();
    expect(org?.name).toBe('Infinito Academy');
    expect(org?.contactEmail).toBe('contact@infinito.academy');

    // Check event seeded
    const event = await prismaService.event.findUnique({
      where: { slug: 'infinito-2k26' },
    });
    expect(event).not.toBeNull();
    expect(event?.name).toBe('Infinito Sports Fest 2026');
    expect(event?.venue).toBe('Infinito Arena');

    // Check ticket tiers seeded
    const generalTier = await prismaService.ticketTier.findFirst({
      where: {
        eventId: event?.id,
        name: 'General Admission',
      },
    });
    expect(generalTier).not.toBeNull();
    expect(generalTier?.price).toBe(499.0);
    expect(generalTier?.capacity).toBe(4000);

    const vipTier = await prismaService.ticketTier.findFirst({
      where: {
        eventId: event?.id,
        name: 'VIP Pass',
      },
    });
    expect(vipTier).not.toBeNull();
    expect(vipTier?.price).toBe(1499.0);
    expect(vipTier?.capacity).toBe(1000);

    // Check users seeded
    const adminUser = await prismaService.user.findUnique({
      where: { email: 'admin@vault.com' },
    });
    expect(adminUser).not.toBeNull();
    expect(adminUser?.role).toBe('ADMIN');

    const scannerUser = await prismaService.user.findUnique({
      where: { email: 'scanner@vault.com' },
    });
    expect(scannerUser).not.toBeNull();
    expect(scannerUser?.role).toBe('SCANNER');

    const buyerUser = await prismaService.user.findUnique({
      where: { email: 'buyer@vault.com' },
    });
    expect(buyerUser).not.toBeNull();
    expect(buyerUser?.role).toBe('BUYER');
  });
});
