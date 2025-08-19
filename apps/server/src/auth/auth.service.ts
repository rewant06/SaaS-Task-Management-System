import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../infra/prisma/prisma.service';
import { UsersService } from '../users/users.service';
import { OrgsService } from '../orgs/orgs.service';
import * as crypto from 'crypto';
import * as fs from 'fs';

function base64url(input: Buffer | string) {
  return Buffer.from(input).toString('base64').replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
}

@Injectable()
export class AuthService {
  private privateKey: string;
  private publicKey: string;
  private issuer: string;
  private audience: string;
  private accessTtl: number;
  private refreshTtl: number;
  private cookieDomain: string;
  private secureCookies: boolean;

  constructor(
    private cfg: ConfigService,
    private prisma: PrismaService,
    private users: UsersService,
    private orgs: OrgsService
  ) {
    this.privateKey = fs.readFileSync(this.cfg.get<string>('JWT_PRIVATE_KEY_PATH')!, 'utf8');
    this.publicKey  = fs.readFileSync(this.cfg.get<string>('JWT_PUBLIC_KEY_PATH')!, 'utf8');
    this.issuer     = this.cfg.get<string>('JWT_ISSUER')!;
    this.audience   = this.cfg.get<string>('JWT_AUDIENCE')!;
    this.accessTtl  = Number(this.cfg.get('JWT_ACCESS_TTL') || 900);
    this.refreshTtl = Number(this.cfg.get('JWT_REFRESH_TTL') || 2592000);
    this.cookieDomain = this.cfg.get<string>('COOKIE_DOMAIN') || 'localhost';
    this.secureCookies = (this.cfg.get<string>('SECURE_COOKIES') || 'false') === 'true';
  }

  async upsertFromGoogleProfile(googleUser: {
    provider: 'google';
    providerId: string;
    email?: string;
    name?: string;
    picture?: string;
  }) {
    if (!googleUser.email) throw new UnauthorizedException('Google profile missing email');
    const user = await this.users.upsertFromOAuth({
      email: googleUser.email,
      name: googleUser.name,
      picture: googleUser.picture,
      provider: 'google',
      providerId: googleUser.providerId,
    });
    await this.orgs.ensurePersonalOrg(user.id, googleUser.email.split('@')[0]);
    return user;
  }

  async refreshTokensFromCookie(refreshRaw?: string) {
    if (!refreshRaw) throw new UnauthorizedException('No refresh token');
    const hash = crypto.createHash('sha256').update(refreshRaw).digest('hex');
    const record = await this.prisma.refreshToken.findUnique({ where: { tokenHash: hash } });
    if (!record || record.revokedAt) throw new UnauthorizedException('Token revoked');

    const { accessToken, refreshToken } = await this.issueTokens(record.userId, { rotateFrom: record.id });
    return {
      accessCookie: this.makeCookie('access_token', accessToken, this.accessTtl, true),
      refreshCookie: this.makeCookie('refresh_token', refreshToken, this.refreshTtl, true),
    };
  }

  async revokeRefreshFromCookie(refreshRaw?: string) {
    if (!refreshRaw) return;
    const hash = crypto.createHash('sha256').update(refreshRaw).digest('hex');
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: hash, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  private async issueTokens(userId: string, opts?: { rotateFrom?: string }) {
    const now = Math.floor(Date.now() / 1000);
    const header = { alg: 'RS256', typ: 'JWT' };
    const payload = { sub: userId, iat: now, iss: this.issuer, aud: this.audience, exp: now + this.accessTtl };
    const encodedHeader = base64url(JSON.stringify(header));
    const encodedPayload = base64url(JSON.stringify(payload));
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(`${encodedHeader}.${encodedPayload}`);
    const signature = base64url(signer.sign(this.privateKey));
    const accessToken = `${encodedHeader}.${encodedPayload}.${signature}`;

    const refreshRaw = crypto.randomBytes(64).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(refreshRaw).digest('hex');

    if (opts?.rotateFrom) {
      await this.prisma.refreshToken.update({ where: { id: opts.rotateFrom }, data: { revokedAt: new Date() } });
    }
    await this.prisma.refreshToken.create({
      data: { userId, tokenHash, userAgent: 'api', ip: 'local' },
    });

    return { accessToken, refreshToken: refreshRaw };
  }

  makeCookie(name: string, value: string, maxAgeSec: number, httpOnly = true) {
    const attrs = [
      `${name}=${value}`,
      `Path=/`,
      `Max-Age=${maxAgeSec}`,
      `SameSite=Lax`,
      `Domain=${this.cookieDomain}`,
    ];
    if (httpOnly) attrs.push(`HttpOnly`);
    if (this.secureCookies) attrs.push(`Secure`);
    return attrs.join('; ');
  }
}
