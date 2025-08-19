import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ProjectsService } from './projects.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('projects')
@UseGuards(AuthGuard('jwt'))
export class ProjectsController {
  constructor(private projects: ProjectsService) {}

  @Post()
  create(@Req() req: any, @Body() body: { orgId: string; name: string }) {
    return this.projects.create(req.user.userId, body.orgId, body.name);
  }

  @Get()
  list(@Req() req: any, @Query('orgId') orgId: string) {
    return this.projects.list(req.user.userId, orgId);
  }
}
