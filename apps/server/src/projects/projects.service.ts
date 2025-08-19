import { Injectable, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../infra/prisma/prisma.service';

@Injectable()
export class ProjectsService {
  constructor(private prisma: PrismaService) {}

  private async ensureMember(userId: string, orgId: string) {
    const member = await this.prisma.orgUser.findFirst({ where: { userId, orgId } });
    if (!member) throw new ForbiddenException('Not a member');
    return member;
  }

  async create(userId: string, orgId: string, name: string) {
    await this.ensureMember(userId, orgId);
    return this.prisma.project.create({ data: { orgId, name } });
  }

  async list(userId: string, orgId: string) {
    await this.ensureMember(userId, orgId);
    return this.prisma.project.findMany({ where: { orgId }, orderBy: { createdAt: 'desc' } });
  }
}
