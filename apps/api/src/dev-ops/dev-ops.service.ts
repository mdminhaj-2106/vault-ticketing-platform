import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

export type QueueCounts = {
  waiting: number;
  active: number;
  completed: number;
  failed: number;
  delayed: number;
};

@Injectable()
export class DevOpsService {
  private readonly startedAt = Date.now();

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    @InjectQueue('ticket-queue') private readonly ticketQueue: Queue,
  ) {}

  async getHealth() {
    const [db, redisOk, queueCounts] = await Promise.all([
      this.checkDatabase(),
      this.checkRedis(),
      this.getQueueCounts('ticket-queue'),
    ]);

    const healthy = db && redisOk;

    return {
      status: healthy ? 'healthy' : 'degraded',
      db,
      redis: redisOk,
      queues: {
        'ticket-queue': queueCounts,
      },
      uptime: Math.floor((Date.now() - this.startedAt) / 1000),
      version:
        process.env.npm_package_version ??
        process.env.GIT_SHA ??
        'vault-api-dev',
      timestamp: new Date().toISOString(),
    };
  }

  async getMetrics() {
    const [
      ticketsByStatus,
      pendingTransactions,
      webhookEvents,
      credentials,
      groups,
      users,
    ] = await Promise.all([
      this.prisma.ticket.groupBy({
        by: ['status'],
        _count: { status: true },
      }),
      this.prisma.transaction.count({
        where: { status: 'PENDING', webhookVerified: false },
      }),
      this.prisma.webhookEvent.count(),
      this.prisma.credentialToken.count(),
      this.prisma.group.count(),
      this.prisma.user.count(),
    ]);

    return {
      ticketsByStatus: ticketsByStatus.reduce(
        (acc, row) => {
          acc[row.status] = row._count.status;
          return acc;
        },
        {} as Record<string, number>,
      ),
      pendingTransactions,
      webhookEvents,
      credentials,
      groups,
      users,
      timestamp: new Date().toISOString(),
    };
  }

  getTicketQueue(): Queue {
    return this.ticketQueue;
  }

  private async checkDatabase(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  private async checkRedis(): Promise<boolean> {
    try {
      const pong = await this.redis.getClient().ping();
      return pong === 'PONG';
    } catch {
      return false;
    }
  }

  private async getQueueCounts(name: string): Promise<QueueCounts> {
    try {
      const counts = await this.ticketQueue.getJobCounts(
        'waiting',
        'active',
        'completed',
        'failed',
        'delayed',
      );
      return {
        waiting: counts.waiting ?? 0,
        active: counts.active ?? 0,
        completed: counts.completed ?? 0,
        failed: counts.failed ?? 0,
        delayed: counts.delayed ?? 0,
      };
    } catch {
      return {
        waiting: 0,
        active: 0,
        completed: 0,
        failed: 0,
        delayed: 0,
      };
    }
  }
}
