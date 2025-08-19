import { Injectable, OnModuleInit } from '@nestjs/common';
import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import * as fs from 'fs';
import * as jwt from 'jsonwebtoken';
import * as cookie from 'cookie';

@WebSocketGateway({
  namespace: '/ws',
  cors: { origin: ['http://localhost:3000'], credentials: true },
})
@Injectable()
export class RealtimeGateway implements OnModuleInit {
  @WebSocketServer() server!: Server;
  private publicKey!: string;
  private issuer!: string;
  private audience!: string;

  onModuleInit() {
    this.publicKey = fs.readFileSync(process.env.JWT_PUBLIC_KEY_PATH!, 'utf8');
    this.issuer = process.env.JWT_ISSUER!;
    this.audience = process.env.JWT_AUDIENCE!;
    this.server.on('connection', (socket) => this.handleConnection(socket));
  }

  private handleConnection(socket: Socket) {
    try {
      const cookies = cookie.parse(socket.handshake.headers.cookie || '');
      const token = cookies['access_token'];
      if (!token) throw new Error('No token');
      const payload = jwt.verify(token, this.publicKey, {
        algorithms: ['RS256'],
        issuer: this.issuer,
        audience: this.audience,
      }) as any;
      socket.data.userId = payload.sub;
    } catch {
      socket.disconnect(true);
      return;
    }

    socket.on('join_org', (orgId: string) => {
      if (typeof orgId === 'string' && orgId.length > 0) {
        socket.join(`org:${orgId}`);
      }
    });
  }

  broadcastToOrg(orgId: string, event: string, data: any) {
    this.server.to(`org:${orgId}`).emit(event, data);
  }
}

