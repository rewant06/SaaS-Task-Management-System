import { Injectable } from '@nestjs/common';
import { PrismaService } from '../infra/prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async upsertFromOAuth(params: { email: string; name?: string; picture?: string; provider: string; providerId: string; }) {
    const { email, name, picture, provider, providerId } = params;
    const user = await this.prisma.user.upsert({
      where: { email },
      update: { name, picture },
      create: { email, name, picture }
    });
    await this.prisma.oAuthAccount.upsert({
      where: { provider_providerId: { provider, providerId } },
      update: { userId: user.id },
      create: { provider, providerId, userId: user.id }
    });
    return user;
  }

  async me(userId: string) {
    return this.prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true, name: true, picture: true } });
  }
}
