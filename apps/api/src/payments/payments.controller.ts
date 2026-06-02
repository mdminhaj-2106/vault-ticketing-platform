/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call */
import {
  Controller,
  Post,
  Body,
  Headers,
  BadRequestException,
  Req,
} from '@nestjs/common';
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
    if (!eventId) {
      throw new BadRequestException('MISSING_EVENT_ID');
    }

    return this.paymentsService.processWebhook(eventId, body);
  }
}
