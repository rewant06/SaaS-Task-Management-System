import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { PrismaService } from '../infra/prisma/prisma.service';

@Controller('files')
@UseGuards(AuthGuard('jwt'))
export class FilesController {
  private s3 = new S3Client({ region: process.env.AWS_REGION });

  constructor(private prisma: PrismaService) {}

  @Post('presign')
  async presign(@Req() req: any, @Body() body: { orgId: string; taskId: string; fileName: string; contentType: string; size?: number }) {
    const { userId } = req.user;
    const { orgId, taskId, fileName, contentType, size } = body;

    // Basic membership check
    const member = await this.prisma.orgUser.findFirst({ where: { orgId, userId } });
    if (!member) throw new Error('Not a member');

    const key = `org/${orgId}/tasks/${taskId}/${Date.now()}_${fileName}`;
    const command = new PutObjectCommand({
      Bucket: process.env.S3_BUCKET!,
      Key: key,
      ContentType: contentType,
      ACL: 'private',
    });

    const url = await getSignedUrl(this.s3, command, { expiresIn: 60 }); // 1 minute
    // Optionally pre-create attachment record (URL filled after upload)
    await this.prisma.taskAttachment.create({
      data: { orgId, taskId, key, fileName, contentType, size: size ?? null, url: `${process.env.S3_PUBLIC_URL_BASE}/${key}` },
    });

    return { url, key };
  }
}
