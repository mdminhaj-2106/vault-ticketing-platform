/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/require-await, @typescript-eslint/no-unsafe-return */
import { Test, TestingModule } from '@nestjs/testing';
import { CheckoutService } from './checkout.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { ConfigService } from '@nestjs/config';
import { BadRequestException } from '@nestjs/common';
import { ArenaGateway } from '../arena/arena.gateway';

describe('CheckoutService (Unit Tests)', () => {
  let service: CheckoutService;
  let redis: any;

  const mockConfig = {
    get: jest.fn().mockImplementation((key: string) => {
      if (key === 'RSA_PUBLIC_KEY') return 'mock_public_key';
      if (key === 'RSA_PRIVATE_KEY') return 'mock_private_key';
      return null;
    }),
  };

  const mockPrisma = {
    ticketTier: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    ticket: {
      create: jest.fn(),
    },
    transaction: {
      create: jest.fn(),
    },
    group: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
    $executeRaw: jest.fn(),
  };

  const mockRedisClient = {
    exists: jest.fn(),
    set: jest.fn(),
  };

  const mockRedis = {
    getClient: () => mockRedisClient,
    decrCapacity: jest.fn(),
    incrCapacity: jest.fn(),
    acquireLock: jest.fn(),
    releaseLock: jest.fn(),
  };

  const mockArenaGateway = {
    broadcastTicketConfirmed: jest.fn(),
    broadcastCredentialScanned: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CheckoutService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RedisService, useValue: mockRedis },
        { provide: ConfigService, useValue: mockConfig },
        { provide: ArenaGateway, useValue: mockArenaGateway },
      ],
    }).compile();

    service = module.get<CheckoutService>(CheckoutService);
    redis = module.get<RedisService>(RedisService);

    jest.clearAllMocks();
  });

  it('should successfully buy tickets when capacity is available and locks are acquired', async () => {
    mockRedisClient.exists.mockResolvedValue(1);
    redis.decrCapacity.mockResolvedValue(5);
    redis.acquireLock.mockResolvedValue('lock_token_xyz');

    const mockTier = { id: 'tier_1', capacity: 10, soldCount: 2, price: 100 };
    mockPrisma.$transaction.mockImplementation(async (callback) => {
      return callback(mockPrisma);
    });
    mockPrisma.ticketTier.findUnique.mockResolvedValue(mockTier);
    mockPrisma.ticketTier.update.mockResolvedValue({
      ...mockTier,
      soldCount: 4,
    });

    const mockTicket = { id: 'ticket_1', eventId: 'evt_1', userId: 'user_1' };
    mockPrisma.ticket.create.mockResolvedValue(mockTicket);
    mockPrisma.transaction.create.mockResolvedValue({
      id: 'tx_1',
      amount: 200,
    });

    const result = await service.checkout('user_1', {
      eventId: 'evt_1',
      tierId: 'tier_1',
      quantity: 2,
    });

    expect(result).toEqual({
      checkoutId: 'ticket_1',
      razorpayOrderId: expect.any(String),
      amount: 200,
    });

    expect(redis.decrCapacity).toHaveBeenCalledWith('tier_1', 2);
    expect(redis.acquireLock).toHaveBeenCalledWith('tier_1');
    expect(redis.releaseLock).toHaveBeenCalledWith('tier_1', 'lock_token_xyz');
  });

  it('should roll back Redis capacity and throw if Redis optimistic check fails', async () => {
    mockRedisClient.exists.mockResolvedValue(1);
    redis.decrCapacity.mockResolvedValue(-1); // less than 0 capacity

    await expect(
      service.checkout('user_1', {
        eventId: 'evt_1',
        tierId: 'tier_1',
        quantity: 2,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(redis.incrCapacity).toHaveBeenCalledWith('tier_1', 2);
    expect(redis.acquireLock).not.toHaveBeenCalled();
  });

  it('should roll back Redis capacity and throw if lock acquisition fails', async () => {
    mockRedisClient.exists.mockResolvedValue(1);
    redis.decrCapacity.mockResolvedValue(5);
    redis.acquireLock.mockResolvedValue(null); // lock busy

    await expect(
      service.checkout('user_1', {
        eventId: 'evt_1',
        tierId: 'tier_1',
        quantity: 2,
      }),
    ).rejects.toThrow(BadRequestException);

    expect(redis.incrCapacity).toHaveBeenCalledWith('tier_1', 2);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('should roll back Redis capacity and release lock if DB transaction fails', async () => {
    mockRedisClient.exists.mockResolvedValue(1);
    redis.decrCapacity.mockResolvedValue(5);
    redis.acquireLock.mockResolvedValue('lock_token_xyz');

    mockPrisma.$transaction.mockRejectedValue(
      new Error('Database unique constraint failed'),
    );

    await expect(
      service.checkout('user_1', {
        eventId: 'evt_1',
        tierId: 'tier_1',
        quantity: 2,
      }),
    ).rejects.toThrow('Database unique constraint failed');

    expect(redis.incrCapacity).toHaveBeenCalledWith('tier_1', 2);
    expect(redis.releaseLock).toHaveBeenCalledWith('tier_1', 'lock_token_xyz');
  });
});
