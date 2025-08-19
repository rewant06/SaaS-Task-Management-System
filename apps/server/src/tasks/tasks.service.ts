import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../infra/prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { TaskStatus } from '@prisma/client';

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService, private realtime: RealtimeGateway) {}

  private async ensureMember(userId: string, orgId: string) {
    const member = await this.prisma.orgUser.findFirst({ where: { userId, orgId } });
    if (!member) throw new ForbiddenException('Not a member');
    return member;
  }

  async create(userId: string, data: { orgId: string; projectId: string; title: string; description?: string; assigneeId?: string; }) {
    await this.ensureMember(userId, data.orgId);
    const task = await this.prisma.task.create({ data: { ...data, status: 'TODO' } });
    await this.prisma.taskActivity.create({
      data: { taskId: task.id, userId, type: 'created', meta: { title: data.title } as any },
    });
    this.realtime.broadcastToOrg(data.orgId, 'task.created', task);
    return task;
  }

  async list(userId: string, orgId: string, projectId?: string) {
    await this.ensureMember(userId, orgId);
    return this.prisma.task.findMany({
      where: { orgId, ...(projectId ? { projectId } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async update(userId: string, taskId: string, patch: Partial<{ title: string; description: string; status: TaskStatus; assigneeId: string | null }>) {
    const task = await this.prisma.task.findUnique({ where: { id: taskId } });
    if (!task) throw new NotFoundException('Task not found');
    await this.ensureMember(userId, task.orgId);
    const updated = await this.prisma.task.update({ where: { id: taskId }, data: patch });
    await this.prisma.taskActivity.create({ data: { taskId, userId, type: 'updated', meta: patch as any } });
    this.realtime.broadcastToOrg(task.orgId, 'task.updated', updated);
    return updated;
  }
}
