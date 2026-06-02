import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { envSchema } from './config/env.config';
import { RedisModule } from './redis/redis.module';
import { CheckoutModule } from './checkout/checkout.module';
import { QueuesModule } from './queues/queues.module';
import { PaymentsModule } from './payments/payments.module';
import { ArenaModule } from './arena/arena.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envSchema,
    }),
    PrismaModule,
    RedisModule,
    CheckoutModule,
    QueuesModule,
    PaymentsModule,
    ArenaModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
