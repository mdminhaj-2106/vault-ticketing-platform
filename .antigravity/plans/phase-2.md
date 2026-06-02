# Feature Plan: Phase 2 (High-Concurrency checkouts, payment webhooks, and queues)

> [!NOTE]
> This plan has been generated through detailed codebase analysis and is optimized for one-pass execution success. It implements **Phase 2: High-Concurrency APIs & Queues** of the main system architecture, featuring a multi-layered concurrency shield, asynchronous processing pipelines, and a rigorous, concurrency-focused automated testing strategy.

---

## 📋 Feature Overview & Business Value

In high-demand ticketing platforms, high concurrency can lead to critical failure modes such as over-selling capacity, transaction race conditions, and unresponsive API endpoints due to blocking calls (like synchronous PDF generation or SMTP sending). 

**Phase 2** builds the core high-concurrency engine of the Vault platform:
1. **Multi-Tier Concurrency Shield**: Defends against double-selling using Redis optimistic capacity checks, distributed locks, and database row-level locking (`SELECT FOR UPDATE`).
2. **Idempotent Webhook Gate**: Safely processes async payment webhooks from Razorpay, checking signatures and utilizing an idempotency table to avoid duplicate processing.
3. **Asynchronous Background Pipeline**: Moves slow cryptographical JWT signings, QR code generations, and SMTP communications off the main API thread into sandboxed **BullMQ** workers.
4. **WebSocket stream updates**: Pushes real-time checkout metrics and check-in confirmation events to admin consoles over a `/arena` Socket.io connection.

---

## 🏗️ Architectural Design & Scope

### Feature Type
High-Scale Core Capabilities, Payment Gateways & Queue Infrastructures

### Complexity
High

### Systems Affected
- **Config & Env Modules**: Environment schemas, strict validation, and secret definitions.
- **Checkout API (`apps/api/src/checkout`)**: Route handlers, Redis concurrency checks, transactional row locking.
- **Payments Gateway (`apps/api/src/payments`)**: HMAC signature checks, idempotency tables, queue dispatching.
- **Background Queues (`apps/api/src/queues`)**: BullMQ processors, cryptographic JWT signings, low-density bitmask QR codes.
- **WebSockets Gateway (`apps/api/src/arena`)**: Real-time Socket.io emitters.

### Dependencies
- `@nestjs/config` & `joi` for schema configuration validation.
- `bullmq` & `@nestjs/bullmq` for task scheduling and orchestration.
- `ioredis` for Layer 1 capacity DECR and Layer 2 locking.
- `razorpay` Node SDK for webhook validation.
- `jsonwebtoken` & `qrcode` for cryptographic QR ticket generation.
- `@nestjs/websockets` & `socket.io` for real-time tracking streams.

---

## 📖 Context References

### Mandatory Codebase Files to Read
- [PRD.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/PRD.md#L345-L469) - Checkout specifications, bitmask structure, and first-to-sync win protocols.
- [reference/architecture.md](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/reference/architecture.md#L22-L92) - Multi-Tier concurrency shield diagram and async pipelines.
- [packages/types/index.ts](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/packages/types/index.ts) - SSOT models and WebSocket events.
- [apps/api/prisma/schema.prisma](file:///Users/sufi_spryzen/Knowledge%20Base/Dev_Workspace/Projects/contributions/vault/apps/api/prisma/schema.prisma) - Relational db models (`Transaction`, `WebhookEvent`, `Ticket`).

### Files to Modify
- `apps/api/package.json` - Add dependency packages.
- `apps/api/src/app.module.ts` - Integrate Config, Redis, Queue, Checkout, Payment, and WebSocket modules.

### New Files to Create
- `apps/api/src/config/env.config.ts` - Environment validation scheme.
- `apps/api/src/redis/redis.service.ts` & `redis.module.ts` - NestJS wrapper for Redis client.
- `apps/api/src/checkout/checkout.service.ts`, `checkout.controller.ts` & `checkout.module.ts` - Ticket sales endpoint.
- `apps/api/src/payments/payments.service.ts`, `payments.controller.ts` & `payments.module.ts` - Razorpay signature/idempotency handler.
- `apps/api/src/queues/queues.service.ts` & `queues.module.ts` - BullMQ queues registrar.
- `apps/api/src/queues/processors/ticket.processor.ts` - Asynchronous QR pass compiler and mail dispatcher stub.
- `apps/api/src/arena/arena.gateway.ts` & `arena.module.ts` - Real-time stats gateway.
- `apps/api/test/checkout-concurrency.integration-spec.ts` - **[NEW]** Concurrency load simulator.
- `apps/api/test/payments-webhook.e2e-spec.ts` - **[NEW]** Webhook idempotency test suite.
- `scripts/validate-phase-2.sh` - **[NEW]** Verification script for Phase 2 validation gates.

---

## 🛠️ Step-by-Step Tasks

### Phase 1: Dependencies & App Config

#### Task 1.1: UPDATE `apps/api/package.json`
- **IMPLEMENT**: Add required packages matching NestJS v11 ecosystem:
```json
"dependencies": {
  ...
  "@nestjs/config": "^11.0.1",
  "@nestjs/bullmq": "^11.0.1",
  "@nestjs/jwt": "^11.0.1",
  "@nestjs/websockets": "^11.0.1",
  "@nestjs/platform-socket.io": "^11.0.1",
  "joi": "^17.13.3",
  "bullmq": "^5.40.0",
  "ioredis": "^5.4.1",
  "razorpay": "^2.9.2",
  "jsonwebtoken": "^9.0.2",
  "qrcode": "^1.5.3",
  "socket.io": "^4.7.5"
},
"devDependencies": {
  ...
  "@types/jsonwebtoken": "^9.0.6",
  "@types/qrcode": "^1.5.5"
}
```
- **VALIDATION**: Run `npm install` from workspace root.

#### Task 1.2: UPDATE `.env` in root
- **IMPLEMENT**: Add required environment parameters:
```env
REDIS_URL="redis://localhost:6379"
RAZORPAY_WEBHOOK_SECRET="test_webhook_secret_key"
RSA_PRIVATE_KEY="-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA0...\n-----END RSA PRIVATE KEY-----"
RSA_PUBLIC_KEY="-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0...\n-----END PUBLIC KEY-----"
JWT_SECRET="vault_jwt_sec_123"
```
- **VALIDATION**: Confirm that local Docker PostgreSQL and Redis are both online and reachable.

#### Task 1.3: CREATE `apps/api/src/config/env.config.ts`
- **IMPLEMENT**: Strict environment schema validation using Joi:
```typescript
import Joi from 'joi';

export const envSchema = Joi.object({
  PORT: Joi.number().default(3000),
  DATABASE_URL: Joi.string().required(),
  REDIS_URL: Joi.string().required(),
  RAZORPAY_WEBHOOK_SECRET: Joi.string().required(),
  RSA_PRIVATE_KEY: Joi.string().required(),
  RSA_PUBLIC_KEY: Joi.string().required(),
  JWT_SECRET: Joi.string().required(),
});
```

#### Task 1.4: UPDATE `apps/api/src/app.module.ts`
- **IMPLEMENT**: Initialize `ConfigModule` globally inside NestJS:
```typescript
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { envSchema } from './config/env.config';
...
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envSchema,
    }),
    PrismaModule,
  ],
})
export class AppModule {}
```
- **VALIDATION**: Verify successful compilation: `npm run build --workspace=@vault/api`.

---

### Phase 2: Redis Support & Concurrency Shield

#### Task 2.1: CREATE `apps/api/src/redis/redis.service.ts`
- **IMPLEMENT**: Establish global connection to Redis container using `ioredis`. Ensure graceful connection releases:
```typescript
import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private client: Redis;

  constructor(private configService: ConfigService) {}

  onModuleInit() {
    const redisUrl = this.configService.get<string>('REDIS_URL');
    this.client = new Redis(redisUrl);
  }

  onModuleDestroy() {
    this.client.disconnect();
  }

  getClient(): Redis {
    return this.client;
  }
}
```

#### Task 2.2: CREATE `apps/api/src/redis/redis.module.ts`
- **IMPLEMENT**: Register `RedisService` in a global module:
```typescript
import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
```

#### Task 2.3: ADD Lock/Optimistic shield helpers to `RedisService`
- **IMPLEMENT**: Write methods for optimistic capacity reservation and Redlock locking:
```typescript
// Atomic decrement check (Layer 1)
async decrCapacity(tierId: string, qty: number): Promise<number> {
  const key = `event:capacity:${tierId}`;
  return this.client.decrby(key, qty);
}

// Rollback capacity decrement on transaction failure
async incrCapacity(tierId: string, qty: number): Promise<number> {
  const key = `event:capacity:${tierId}`;
  return this.client.incrby(key, qty);
}

// Redlock distributed locking helper (Layer 2)
async acquireLock(resource: string, ttl: number = 3000): Promise<string | null> {
  const value = Math.random().toString(36).substring(2);
  const key = `lock:${resource}`;
  const result = await this.client.set(key, value, 'PX', ttl, 'NX');
  return result === 'OK' ? value : null;
}

async releaseLock(resource: string, token: string): Promise<boolean> {
  const key = `lock:${resource}`;
  const script = `
    if redis.call("get", KEYS[1]) == ARGV[1] then
      return redis.call("del", KEYS[1])
    else
      return 0
    end
  `;
  const result = await this.client.eval(script, 1, key, token);
  return result === 1;
}
```

---

### Phase 3: High-Concurrency Checkouts

#### Task 3.1: CREATE `apps/api/src/checkout/dto/create-checkout.dto.ts`
- **IMPLEMENT**: Define request shape with validation:
```typescript
import { IsUUID, IsNumber, IsOptional, Min } from 'class-validator';

export class CreateCheckoutDto {
  @IsUUID()
  eventId: string;

  @IsUUID()
  tierId: string;

  @IsNumber()
  @Min(1)
  quantity: number;

  @IsUUID()
  @IsOptional()
  groupId?: string;
}
```

#### Task 3.2: CREATE `apps/api/src/checkout/checkout.service.ts`
- **IMPLEMENT**: Implement the complete multi-layered shield checkout flow:
  1. **Layer 1**: Optimistic DECR check. If `< 0`, immediately revert `INCRBY` and throw `BadRequestException('INSUFFICIENT_CAPACITY')`.
  2. **Layer 2**: Acquire Redis Distributed Lock (`acquireLock`).
  3. **Layer 3**: Inside a database interactive transaction, acquire row lock:
     `await tx.$executeRaw`SELECT * FROM "TicketTier" WHERE id = ${tierId} FOR UPDATE`;`
     Query database remaining capacity. If insufficient, throw error, release lock and increment back Redis key.
  4. **Layer 4**: Verify organization/user exist. Initialize "PENDING" ticket record and matching transaction.
```typescript
import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CheckoutService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  async checkout(userId: string, dto: CreateCheckoutDto) {
    const { eventId, tierId, quantity, groupId } = dto;

    // 1. Layer 1 Check
    const newCap = await this.redis.decrCapacity(tierId, quantity);
    if (newCap < 0) {
      await this.redis.incrCapacity(tierId, quantity);
      throw new BadRequestException('INSUFFICIENT_CAPACITY');
    }

    // 2. Layer 2 Lock
    const lockToken = await this.redis.acquireLock(tierId);
    if (!lockToken) {
      await this.redis.incrCapacity(tierId, quantity);
      throw new BadRequestException('BUSY_INVENTORY_LOCK');
    }

    try {
      // 3. Layer 3 Transaction & DB Lock
      const result = await this.prisma.$transaction(async (tx) => {
        // Execute raw SELECT FOR UPDATE row-level write lock
        await tx.$executeRaw`SELECT id, "remainingCapacity" FROM "TicketTier" WHERE id = ${tierId} FOR UPDATE`;

        const tier = await tx.ticketTier.findUnique({
          where: { id: tierId },
        });

        if (!tier || tier.remainingCapacity < quantity) {
          throw new BadRequestException('INSUFFICIENT_CAPACITY');
        }

        // Deduct inventory capacity in DB
        await tx.ticketTier.update({
          where: { id: tierId },
          data: { remainingCapacity: { decrement: quantity } },
        });

        const gatewayOrderId = `order_${uuidv4().substring(0, 16)}`;
        
        // Save pending transactions and tickets
        const transaction = await tx.transaction.create({
          data: {
            userId,
            eventId,
            gatewayOrderId,
            amount: tier.price * quantity,
            status: 'INITIATED',
          },
        });

        const ticket = await tx.ticket.create({
          data: {
            eventId,
            tierId,
            userId,
            groupId,
            referenceCode: `TKT-${uuidv4().substring(0, 8).toUpperCase()}`,
            status: 'PENDING',
          },
        });

        // Link Ticket to Transaction
        await tx.transaction.update({
          where: { id: transaction.id },
          data: { ticketId: ticket.id },
        });

        return {
          checkoutId: ticket.id,
          razorpayOrderId: gatewayOrderId,
          amount: transaction.amount,
        };
      });

      return result;
    } catch (err) {
      // Revert Redis Capacity Count
      await this.redis.incrCapacity(tierId, quantity);
      throw err;
    } finally {
      // 4. Release lock
      await this.redis.releaseLock(tierId, lockToken);
    }
  }
}
```

#### Task 3.3: CREATE `apps/api/src/checkout/checkout.controller.ts`
- **IMPLEMENT**: Wire route endpoint mapping user sessions:
```typescript
import { Controller, Post, Body, UseGuards, Req } from '@nestjs/common';
import { CheckoutService } from './checkout.service';
import { CreateCheckoutDto } from './dto/create-checkout.dto';

@Controller('tickets')
export class CheckoutController {
  constructor(private checkoutService: CheckoutService) {}

  @Post('checkout')
  async createCheckout(@Req() req: any, @Body() dto: CreateCheckoutDto) {
    // Stub user ID. Future specs will authenticate through standard Guard
    const userId = req.headers['x-user-id'] || 'f745e5fb-fb83-4a11-a83d-3b7c93bc1ba9'; 
    const data = await this.checkoutService.checkout(userId, dto);
    return {
      success: true,
      data,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }
}
```

#### Task 3.4: CREATE `apps/api/src/checkout/checkout.module.ts`
- **IMPLEMENT**: Assemble NestJS checkout module providers and export configurations.
- **VALIDATION**: Register `CheckoutModule` in imports inside `apps/api/src/app.module.ts`. Verify standard compiling processes.

---

### Phase 4: Idempotent Webhook Payment Gate

#### Task 4.1: CREATE `apps/api/src/payments/payments.service.ts`
- **IMPLEMENT**: Webhook HMAC validator, DB idempotency check via `WebhookEvent` and background job delegation:
```typescript
import { Injectable, BadRequestException, ConflictException } from '@nestjs/common';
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
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    return expected === signature;
  }

  async processWebhook(eventId: string, rawPayload: any) {
    const payload = JSON.parse(rawPayload);
    const orderId = payload.payload.payment.entity.order_id;
    const paymentId = payload.payload.payment.entity.id;

    // Check Idempotency Gate
    try {
      await this.prisma.webhookEvent.create({
        data: {
          id: eventId,
          status: 'PENDING',
          payload,
        },
      });
    } catch (e) {
      // Prisma duplicate entry error P2002
      return { success: true, message: 'Event already processed' };
    }

    // Queue Async confirming job in BullMQ
    await this.ticketQueue.add('confirm-ticket', {
      orderId,
      paymentId,
      webhookEventId: eventId,
    });

    return { success: true, message: 'Event queued for execution' };
  }
}
```

#### Task 4.2: CREATE `apps/api/src/payments/payments.controller.ts`
- **IMPLEMENT**: Expose webhook listener endpoint:
```typescript
import { Controller, Post, Body, Headers, BadRequestException, Req } from '@nestjs/common';
import { PaymentsService } from './payments.service';

@Controller('payments')
export class PaymentsController {
  constructor(private paymentsService: PaymentsService) {}

  @Post('razorpay-webhook')
  async handleWebhook(
    @Req() req: any,
    @Headers('x-razorpay-signature') signature: string,
    @Body() body: any,
  ) {
    if (!signature) {
      throw new BadRequestException('MISSING_SIGNATURE');
    }

    // Capture raw body buffer to compute HMAC hash accurately
    const rawBody = req.rawBody?.toString() || JSON.stringify(body);
    const isValid = this.paymentsService.verifySignature(rawBody, signature);
    
    if (!isValid) {
      throw new BadRequestException('INVALID_SIGNATURE');
    }

    const eventId = body.id; // Razorpay Event ID
    return this.paymentsService.processWebhook(eventId, rawBody);
  }
}
```

#### Task 4.3: CREATE `apps/api/src/payments/payments.module.ts`
- **IMPLEMENT**: Include `PaymentsModule` in API dependencies list.
- **VALIDATION**: Register inside the root `AppModule` imports lists. Ensure compilation succeeds.

---

### Phase 5: BullMQ Processing & Cryptographic Passes

#### Task 5.1: CREATE `apps/api/src/queues/queues.module.ts`
- **IMPLEMENT**: Define BullMQ queue configurations hooking to the active Redis server:
```typescript
import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';

@Global()
@Module({
  imports: [
    BullModule.forRootAsync({
      useFactory: (config: ConfigService) => ({
        connection: {
          url: config.get<string>('REDIS_URL'),
        },
      }),
      inject: [ConfigService],
    }),
    BullModule.registerQueue({
      name: 'ticket-queue',
    }),
  ],
  exports: [BullModule],
})
export class QueuesModule {}
```

#### Task 5.2: CREATE `apps/api/src/queues/processors/ticket.processor.ts`
- **IMPLEMENT**: Define asynchronous task worker generating RS256 ticket JWT structures, Bitmasks, and physical QR codes:
```typescript
import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { PrismaService } from '../../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import * as qrcode from 'qrcode';

@Processor('ticket-queue')
export class TicketProcessor extends WorkerHost {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {
    super();
  }

  async process(job: Job<any>): Promise<any> {
    const { orderId, paymentId, webhookEventId } = job.data;

    await this.prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.findUnique({
        where: { gatewayOrderId: orderId },
      });

      if (!transaction || transaction.status === 'SUCCESS') {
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

      // 16-bit binary payload bitmask mapping
      // Bit 0 = General Access, Bit 1 = Lunch Day 1, Bit 7 = VIP
      const bitmask = 0b00000011; // Standard admission + General Gate

      // RS256 Cryptographic pass compilation
      const privateKey = this.config.get<string>('RSA_PRIVATE_KEY').replace(/\\n/g, '\n');
      const payload = {
        sub: transaction.userId,
        tkt: ticket.id,
        evt: ticket.eventId,
        msk: bitmask,
      };

      const qrSignature = jwt.sign(payload, privateKey, { algorithm: 'RS256', expiresIn: '7d' });

      const qrDataUrl = await qrcode.toDataURL(qrSignature);

      // Save credential
      await tx.credentialToken.create({
        data: {
          userId: transaction.userId,
          ticketId: ticket.id,
          payload: qrSignature,
          qrImageUrl: qrDataUrl,
        },
      });

      // Update Ticket with Cryptographical signature reference
      await tx.ticket.update({
        where: { id: ticket.id },
        data: { qrSignature },
      });

      // Update Webhook processed state
      await tx.webhookEvent.update({
        where: { id: webhookEventId },
        data: {
          status: 'PROCESSED',
          processedAt: new Date(),
        },
      });
    });
  }
}
```

---

### Phase 6: WebSocket Arena Gateway

#### Task 6.1: CREATE `apps/api/src/arena/arena.gateway.ts`
- **IMPLEMENT**: Emitting client updates programmatically over Namespace `/arena`:
```typescript
import { WebSocketGateway, WebSocketServer, OnGatewayInit } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { WsEvents } from '@vault/types';

@WebSocketGateway({
  namespace: 'arena',
  cors: { origin: '*' },
})
export class ArenaGateway implements OnGatewayInit {
  @WebSocketServer()
  server: Server;

  afterInit(server: Server) {
    console.log('🏟️  WebSocket Arena Gateway initialized');
  }

  broadcastTicketConfirmed(ticketId: string, eventId: string, amount: number) {
    this.server.emit(WsEvents.TICKET_CONFIRMED, {
      ticketId,
      eventId,
      amount,
      timestamp: new Date().toISOString(),
    });
  }
}
```
- **INTEGRATE**: Inject `ArenaGateway` in the `TicketProcessor` constructor to broadcast a WebSocket event automatically on job success.

---

## 🧪 Comprehensive Concurrency Testing Strategy

### 🔬 Test Levels Mapping
1. **Unit Tests (`checkout.service.spec.ts`)**: Verify that the transactional methods increment Redis capacity indexes back correctly when internal database connections fail.
2. **Integration Tests (`checkout-concurrency.integration-spec.ts`)**: Concurrently trigger 5 identical checkout tasks targeting 1 remaining capacity ticket tier slot. Assert that **exactly 1** attempt completes successfully while the other **4** throw `'INSUFFICIENT_CAPACITY'`.
3. **E2E Tests (`payments-webhook.e2e-spec.ts`)**: Fire 3 identical webhook calls with matching event IDs. Assert that exactly one creates a BullMQ entry, while duplicates yield immediate early success responses without queueing duplicate executions.

---

## 📋 Test & Manual Validation Checklist

### ⚙️ Automated Concurrency Validation Script
Create a new file `scripts/validate-phase-2.sh` and populate:
```bash
#!/usr/bin/env bash
set -e

# Setup Env Variables
export DATABASE_URL="postgresql://vault_user:vault_secure_pass@localhost:5432/vault_test?schema=public"
export REDIS_URL="redis://localhost:6379"
export RAZORPAY_WEBHOOK_SECRET="test_webhook_secret_key"

echo "🧪 1. Resetting test database..."
npx prisma db push --schema=apps/api/prisma/schema.prisma --accept-data-loss

echo "🧪 2. Programmatically seeding core test database organizations..."
DATABASE_URL=$DATABASE_URL npx prisma db seed --schema=apps/api/prisma/schema.prisma

echo "🧪 3. Executing Unit tests..."
npm run test --workspace=@vault/api

echo "🧪 4. Executing high-concurrency and webhook validation E2E specs..."
DATABASE_URL=$DATABASE_URL npm run test:e2e --workspace=@vault/api -- --runInBand
```

- **VALIDATION**: Make script executable (`chmod +x scripts/validate-phase-2.sh`) and execute locally to verify absolute concurrency safety.
