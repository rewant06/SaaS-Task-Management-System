import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../infra/prisma/prisma.service';
import { Role } from '@prisma/client';

@Injectable()
export class OrgsService {
  constructor(private prisma: PrismaService) {}

  async ensurePersonalOrg(userId: string, slugBase: string) {
    const name = `${slugBase}'s Workspace`;
    const org = await this.prisma.org.findFirst({ where: { name } });
    if (org) {
      const exists = await this.prisma.orgUser.findFirst({ where: { orgId: org.id, userId } });
      if (!exists) await this.prisma.orgUser.create({ data: { orgId: org.id, userId, role: 'ADMIN' } });
      return org;
    }
    const created = await this.prisma.org.create({ data: { name } });
    await this.prisma.orgUser.create({ data: { orgId: created.id, userId, role: 'ADMIN' } });
    return created;
  }

  async createOrg(userId: string, name: string) {
    const org = await this.prisma.org.create({ data: { name } });
    await this.prisma.orgUser.create({ data: { orgId: org.id, userId, role: 'ADMIN' } });
    return org;
  }

  async inviteMember(requesterId: string, orgId: string, targetUserId: string, role: Role) {
    const reqMembership = await this.prisma.orgUser.findFirst({ where: { orgId, userId: requesterId } });
    if (!reqMembership || (reqMembership.role !== 'ADMIN' && reqMembership.role !== 'MANAGER')) {
      throw new ForbiddenException('Not allowed');
    }
    const exists = await this.prisma.orgUser.findFirst({ where: { orgId, userId: targetUserId } });
    if (!exists) {
      await this.prisma.orgUser.create({ data: { orgId, userId: targetUserId, role } });
    }
    return { ok: true };
  }

  async myOrgs(userId: string) {
    return this.prisma.org.findMany({
      where: { users: { some: { userId } } },
      select: { id: true, name: true }
    });
  }
}
