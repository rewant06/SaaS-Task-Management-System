import { Controller, Get, Post, Req, Res, UseGuards, HttpCode } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import type { Request, Response } from 'express';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}


  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleAuth() {}

  // Step 2: Google redirects user here
  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleCallback(@Req() req: any, @Res() res: Response) {
    const googleUser = req.user as {
      provider: 'google'; providerId: string; email?: string; name?: string; picture?: string;
    };

    const user = await this.auth.upsertFromGoogleProfile(googleUser);

    // Issue our tokens
    const tokens = (this.auth as any).issueTokens ? await (this.auth as any).issueTokens(user.id) : null;
    // If you're keeping issueTokens private, expose a small public wrapper, or move issuing here.

    const { accessToken, refreshToken } = tokens;

    const accessCookie = this.auth.makeCookie('access_token', accessToken, Number(process.env.JWT_ACCESS_TTL || 900), true);
    const refreshCookie = this.auth.makeCookie('refresh_token', refreshToken, Number(process.env.JWT_REFRESH_TTL || 2592000), true);

    res.setHeader('Set-Cookie', [accessCookie, refreshCookie]);
    return res.redirect('http://localhost:3000/dashboard');
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res() res: Response) {
    const refreshRaw = req.cookies?.['refresh_token'];
    const { accessCookie, refreshCookie } = await this.auth.refreshTokensFromCookie(refreshRaw);
    res.setHeader('Set-Cookie', [accessCookie, refreshCookie]);
    return res.json({ ok: true });
  }

  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res() res: Response) {
    const refreshRaw = req.cookies?.['refresh_token'];
    await this.auth.revokeRefreshFromCookie(refreshRaw);
    const clear = [
      this.auth.makeCookie('access_token', '', -1, true),
      this.auth.makeCookie('refresh_token', '', -1, true),
    ];
    res.setHeader('Set-Cookie', clear);
    return res.json({ ok: true });
  }
}
