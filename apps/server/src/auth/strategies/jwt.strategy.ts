import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import * as fs from 'fs';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(cfg: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req) => req?.cookies?.['access_token'],
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: fs.readFileSync(cfg.get<string>('JWT_PUBLIC_KEY_PATH')!, 'utf8'),
      algorithms: ['RS256'],
      issuer: cfg.get<string>('JWT_ISSUER'),
      audience: cfg.get<string>('JWT_AUDIENCE'),
    });
  }
  async validate(payload: any) {
    return { userId: payload.sub };
  }
}
