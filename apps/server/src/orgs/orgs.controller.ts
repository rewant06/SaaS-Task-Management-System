import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { OrgsService } from './orgs.service';
import { AuthGuard } from '@nestjs/passport';

@Controller('orgs')
@UseGuards(AuthGuard('jwt'))
export class OrgsController {
  constructor(private orgs: OrgsService) {}

  @Get('mine')
  myOrgs(@Req() req: any) {
    return this.orgs.myOrgs(req.user.userId);
  }

  @Post()
  create(@Req() req: any, @Body() body: { name: string }) {
    return this.orgs.createOrg(req.user.userId, body.name);
  }
}
