import { PrismaClient, Role } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // 1. Seed Organization
  let org = await prisma.organization.findUnique({
    where: { slug: 'infinito-academy' },
  });

  if (!org) {
    org = await prisma.organization.create({
      data: {
        name: 'Infinito Academy',
        slug: 'infinito-academy',
        contactEmail: 'contact@infinito.academy',
        tier: 'PRO',
      },
    });
    console.log(`Created organization: ${org.name}`);
  } else {
    console.log(`Organization ${org.name} already exists`);
  }

  // 2. Seed Event
  let event = await prisma.event.findUnique({
    where: { slug: 'infinito-2k26' },
  });

  if (!event) {
    event = await prisma.event.create({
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
    console.log(`Created event: ${event.name}`);
  } else {
    console.log(`Event ${event.name} already exists`);
  }

  // 3. Seed Ticket Tiers
  const tiersData = [
    { name: 'General Admission', price: 499.0, capacity: 4000 },
    { name: 'VIP Pass', price: 1499.0, capacity: 1000 },
  ];

  for (const tierData of tiersData) {
    const existingTier = await prisma.ticketTier.findFirst({
      where: {
        eventId: event.id,
        name: tierData.name,
      },
    });

    if (!existingTier) {
      const tier = await prisma.ticketTier.create({
        data: {
          eventId: event.id,
          name: tierData.name,
          price: tierData.price,
          capacity: tierData.capacity,
        },
      });
      console.log(`Created ticket tier: ${tier.name} (Capacity: ${tier.capacity})`);
    } else {
      console.log(`Ticket tier ${tierData.name} already exists`);
    }
  }

  // 4. Seed Users
  const usersData = [
    {
      email: 'admin@vault.com',
      name: 'Vault Admin',
      role: Role.ADMIN,
      passwordHash: '$2b$10$VaultSecureHashDummyForSeedingPurposes1234567890',
    },
    {
      email: 'scanner@vault.com',
      name: 'Vault Scanner',
      role: Role.SCANNER,
      passwordHash: '$2b$10$VaultSecureHashDummyForSeedingPurposes1234567890',
    },
    {
      id: 'f745e5fb-fb83-4a11-a83d-3b7c93bc1ba9',
      email: 'buyer@vault.com',
      name: 'Vault Buyer',
      role: Role.BUYER,
      passwordHash: '$2b$10$VaultSecureHashDummyForSeedingPurposes1234567890',
    },
  ];

  for (const userData of usersData) {
    const existingUser = await prisma.user.findUnique({
      where: { email: userData.email },
    });

    if (!existingUser) {
      const user = await prisma.user.create({
        data: {
          id: userData.id,
          email: userData.email,
          name: userData.name,
          role: userData.role,
          passwordHash: userData.passwordHash,
          isVerified: true,
        },
      });
      console.log(`Created user: ${user.email} (Role: ${user.role})`);
    } else {
      console.log(`User ${userData.email} already exists`);
    }
  }

  console.log('🌱 Seeding process complete!');
}

main()
  .catch((e) => {
    console.error('❌ Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
