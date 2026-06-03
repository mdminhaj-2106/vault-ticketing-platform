import { Controller, Get } from '@nestjs/common';
import { DevOpsService } from './dev-ops.service';

@Controller()
export class DevOpsController {
  constructor(private readonly devOps: DevOpsService) {}

  @Get('health')
  getHealth() {
    return this.devOps.getHealth();
  }

  @Get('dev/metrics')
  getMetrics() {
    return this.devOps.getMetrics();
  }
}
