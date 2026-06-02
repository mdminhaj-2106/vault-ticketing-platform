import { Global, Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { TicketProcessor } from './processors/ticket.processor';
import { ArenaModule } from '../arena/arena.module';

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
    ArenaModule,
  ],
  providers: [TicketProcessor],
  exports: [BullModule],
})
export class QueuesModule {}
