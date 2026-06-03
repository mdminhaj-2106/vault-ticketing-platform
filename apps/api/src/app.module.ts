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
import { AuthModule } from './auth/auth.module';
import { EventsModule } from './events/events.module';
import { GroupsModule } from './groups/groups.module';
import { LoggerModule } from 'nestjs-pino';
import { APP_FILTER } from '@nestjs/core';
import { GlobalExceptionFilter } from './filters/global-exception.filter';
import { DevOpsModule } from './dev-ops/dev-ops.module';
import { isDevOpsEnabled } from './dev-ops/dev-ops.enabled';

const devOpsImports = isDevOpsEnabled() ? [DevOpsModule] : [];

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validationSchema: envSchema,
    }),
    LoggerModule.forRoot({
      pinoHttp: {
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty', options: { colorize: true } }
            : undefined,
      },
    }),
    PrismaModule,
    RedisModule,
    CheckoutModule,
    QueuesModule,
    PaymentsModule,
    ArenaModule,
    AuthModule,
    EventsModule,
    GroupsModule,
    ...devOpsImports,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
