import { Module, NestModule, MiddlewareConsumer } from '@nestjs/common';
import { BullBoardModule } from '@bull-board/nestjs';
import { ExpressAdapter } from '@bull-board/express';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { DevOpsController } from './dev-ops.controller';
import { DevOpsService } from './dev-ops.service';
import { QueuesModule } from '../queues/queues.module';

@Module({
  imports: [
    QueuesModule,
    BullBoardModule.forRoot({
      route: '/dev/queues',
      adapter: ExpressAdapter,
    }),
    BullBoardModule.forFeature({
      name: 'ticket-queue',
      adapter: BullMQAdapter,
    }),
  ],
  controllers: [DevOpsController],
  providers: [DevOpsService],
})
export class DevOpsModule implements NestModule {
  configure(_consumer: MiddlewareConsumer) {
    // Bull Board registers its own middleware via BullBoardModule
  }
}
