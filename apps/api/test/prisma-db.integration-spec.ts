import { PrismaClient, Role, RegStatus } from '@prisma/client';

describe('Database Schema & Constraints Integration Tests', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient();
    await prisma.$connect();
  });

  afterAll(async () => {
    // Clean up database content
    try {
      await prisma.organization.deleteMany();
      await prisma.user.deleteMany();
    } catch (e) {
      console.error('Clean up error:', e);
    }
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    // Clear out tables before each test to ensure isolation
    await prisma.organization.deleteMany();
    await prisma.user.deleteMany();
  });

  it('should successfully perform CRUD operations on core models', async () => {
    // 1. Create Organization
    const org = await prisma.organization.create({
      data: {
        name: 'Integration Test Org',
        slug: 'int-test-org',
        contactEmail: 'test@org.com',
      },
    });
    expect(org.id).toBeDefined();
    expect(org.name).toBe('Integration Test Org');

    // 2. Create Event
    const event = await prisma.event.create({
      data: {
        organizationId: org.id,
        name: 'Integration Sports Event',
        slug: 'int-sports-event',
        date: new Date(),
        venue: 'Test Stadium',
        category: 'Sports',
      },
    });
    expect(event.id).toBeDefined();
    expect(event.organizationId).toBe(org.id);

    // 3. Create Ticket Tier
    const tier = await prisma.ticketTier.create({
      data: {
        eventId: event.id,
        name: 'VIP Pass',
        price: 1500.0,
        capacity: 100,
      },
    });
    expect(tier.id).toBeDefined();
    expect(tier.capacity).toBe(100);

    // 4. Create User
    const user = await prisma.user.create({
      data: {
        email: 'test_buyer@vault.com',
        name: 'Test Buyer',
        passwordHash: 'dummy_hash',
        role: Role.BUYER,
      },
    });
    expect(user.id).toBeDefined();

    // 5. Read operations
    const queriedOrg = await prisma.organization.findUnique({
      where: { id: org.id },
    });
    expect(queriedOrg).toBeDefined();
    expect(queriedOrg?.slug).toBe('int-test-org');

    // 6. Update operations
    const updatedOrg = await prisma.organization.update({
      where: { id: org.id },
      data: { name: 'Updated Integration Test Org' },
    });
    expect(updatedOrg.name).toBe('Updated Integration Test Org');
  });

  it('should enforce unique constraint @@unique([eventId, groupId]) on Ticket to prevent double booking', async () => {
    // Setup org, event, tier, user, group
    const org = await prisma.organization.create({
      data: {
        name: 'Unique Test Org',
        slug: 'uniq-test-org',
        contactEmail: 'uniq@org.com',
      },
    });

    const event = await prisma.event.create({
      data: {
        organizationId: org.id,
        name: 'Unique Constraint Event',
        slug: 'uniq-event',
        date: new Date(),
        venue: 'Uniq Arena',
        category: 'Tech',
      },
    });

    const tier = await prisma.ticketTier.create({
      data: {
        eventId: event.id,
        name: 'General Admission',
        price: 100.0,
        capacity: 100,
      },
    });

    const user1 = await prisma.user.create({
      data: {
        email: 'buyer1@vault.com',
        name: 'Buyer One',
        passwordHash: 'hash1',
        role: Role.BUYER,
      },
    });

    const user2 = await prisma.user.create({
      data: {
        email: 'buyer2@vault.com',
        name: 'Buyer Two',
        passwordHash: 'hash2',
        role: Role.BUYER,
      },
    });

    const group = await prisma.group.create({
      data: {
        eventId: event.id,
        leaderId: user1.id,
        name: 'Testing Group',
      },
    });

    // Create the first ticket with eventId and groupId
    const ticket1 = await prisma.ticket.create({
      data: {
        eventId: event.id,
        tierId: tier.id,
        groupId: group.id,
        userId: user1.id,
        referenceCode: 'TKT-UNIQUE-G1',
        status: RegStatus.CONFIRMED,
      },
    });
    expect(ticket1.id).toBeDefined();

    // Attempting to create a second ticket with same eventId and groupId must fail
    let errorThrown = false;
    try {
      await prisma.ticket.create({
        data: {
          eventId: event.id,
          tierId: tier.id,
          groupId: group.id,
          userId: user2.id,
          referenceCode: 'TKT-UNIQUE-G2',
          status: RegStatus.CONFIRMED,
        },
      });
    } catch (e) {
      errorThrown = true;
      // Prisma Unique constraint error code is P2002
      expect((e as { code?: string }).code).toBe('P2002');
      expect((e as { message?: string }).message).toContain(
        'Unique constraint failed on the fields',
      );
    }
    expect(errorThrown).toBe(true);
  });

  it('should verify cascade deletion behavior from Organization down to relational child tables', async () => {
    const org = await prisma.organization.create({
      data: {
        name: 'Cascade Test Org',
        slug: 'cas-test-org',
        contactEmail: 'cascade@org.com',
      },
    });

    const event = await prisma.event.create({
      data: {
        organizationId: org.id,
        name: 'Cascade Event',
        slug: 'cas-event',
        date: new Date(),
        venue: 'Cascade Arena',
        category: 'Concerts',
      },
    });

    const tier = await prisma.ticketTier.create({
      data: {
        eventId: event.id,
        name: 'General',
        price: 50.0,
        capacity: 1000,
      },
    });

    // Ensure the models are saved in the DB
    const fetchedEventBefore = await prisma.event.findUnique({
      where: { id: event.id },
    });
    const fetchedTierBefore = await prisma.ticketTier.findUnique({
      where: { id: tier.id },
    });
    expect(fetchedEventBefore).not.toBeNull();
    expect(fetchedTierBefore).not.toBeNull();

    // Delete organization
    await prisma.organization.delete({
      where: { id: org.id },
    });

    // Verify cascade deletes (event and tier should be deleted automatically)
    const fetchedEventAfter = await prisma.event.findUnique({
      where: { id: event.id },
    });
    const fetchedTierAfter = await prisma.ticketTier.findUnique({
      where: { id: tier.id },
    });
    expect(fetchedEventAfter).toBeNull();
    expect(fetchedTierAfter).toBeNull();
  });

  it('should assert high-speed retrieval of events by unique slug works under index optimization', async () => {
    const org = await prisma.organization.create({
      data: {
        name: 'Index Test Org',
        slug: 'index-test-org',
        contactEmail: 'index@org.com',
      },
    });

    const slugName = 'indexed-fast-slug-event-2026';
    await prisma.event.create({
      data: {
        organizationId: org.id,
        name: 'Indexed Event',
        slug: slugName,
        date: new Date(),
        venue: 'Index Arena',
        category: 'Festival',
      },
    });

    // Retrieve event by slug and assert performance or accuracy
    const startTime = process.hrtime.bigint();
    const fetchedEvent = await prisma.event.findUnique({
      where: { slug: slugName },
    });
    const endTime = process.hrtime.bigint();

    expect(fetchedEvent).not.toBeNull();
    expect(fetchedEvent?.slug).toBe(slugName);

    // Speed check (index-level queries are extremely fast, usually < 5-10ms in container)
    const durationMs = Number(endTime - startTime) / 1_000_000;
    console.log(
      `⏱️ Event lookup by slug index took: ${durationMs.toFixed(3)} ms`,
    );
    expect(durationMs).toBeLessThan(100); // Generous buffer for local DB container
  });
});
