import { Module } from '@nestjs/common';
import { CheckoutService } from './checkout.service';
import { CheckoutController } from './checkout.controller';
import { CredentialsController } from './credentials.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { RedisModule } from '../redis/redis.module';
import { AuthModule } from '../auth/auth.module';
import { ArenaModule } from '../arena/arena.module';

@Module({
  imports: [PrismaModule, RedisModule, AuthModule, ArenaModule],
  controllers: [CheckoutController, CredentialsController],
  providers: [CheckoutService],
  exports: [CheckoutService],
})
export class CheckoutModule {}
