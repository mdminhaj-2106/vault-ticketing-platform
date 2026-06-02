/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import {
  Controller,
  Post,
  Get,
  Body,
  Res,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { GetUser } from './decorators/get-user.decorator';
import type { Response } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('register')
  async register(@Req() req: any, @Body() dto: RegisterDto) {
    const user = await this.authService.register(dto);
    return {
      success: true,
      data: { user },
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }

  @Post('login')
  async login(
    @Req() req: any,
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.authService.login(dto);

    res.cookie('refreshToken', result.accessToken, {
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    return {
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@Req() req: any, @GetUser('id') userId: string) {
    const user = await this.authService.me(userId);
    return {
      success: true,
      data: { user },
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'req_123',
    };
  }
}
