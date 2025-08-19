import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('tasks')
@UseGuards(AuthGuard('jwt'))
export class TasksController {
  constructor(private tasks: TasksService) {}

  @Post()
  create(@Req() req: any, @Body() body: { orgId: string; projectId: string; title: string; description?: string; assigneeId?: string; }) {
    return this.tasks.create(req.user.userId, body);
  }

  @Get()
  list(@Req() req: any, @Query('orgId') orgId: string, @Query('projectId') projectId?: string) {
    return this.tasks.list(req.user.userId, orgId, projectId);
  }

  @Patch(':id')
  update(@Req() req: any, @Param('id') id: string, @Body() patch: any) {
    return this.tasks.update(req.user.userId, id, patch);
  }
}
