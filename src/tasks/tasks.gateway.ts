import { NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { JwtPayload } from '../common/interfaces/jwt-payload.interface';
import { UsersService } from '../users/users.service';
import { Task } from './entities/task.entity';

@WebSocketGateway()
export class TasksGateway implements OnGatewayConnection {
  @WebSocketServer()
  private server: Server;

  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
  ) {}

  async handleConnection(client: Socket): Promise<void> {
    const token = this.getToken(client);
    if (!token) {
      client.disconnect(true);
      return;
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      client.disconnect(true);
      return;
    }

    if (!payload || !Number.isSafeInteger(payload.sub) || payload.sub <= 0) {
      client.disconnect(true);
      return;
    }

    try {
      await this.usersService.findById(payload.sub);
    } catch (error) {
      if (error instanceof NotFoundException) {
        client.disconnect(true);
        return;
      }
      throw error;
    }

    await client.join(this.userRoom(payload.sub));
  }

  emitTaskAssigned(userId: number, task: Task): void {
    this.server.to(this.userRoom(userId)).emit('taskAssigned', task);
  }

  emitTaskStatusUpdated(userId: number, task: Task): void {
    this.server.to(this.userRoom(userId)).emit('taskStatusUpdated', task);
  }

  private getToken(client: Socket): string | undefined {
    const token = client.handshake.auth?.token ?? client.handshake.headers.authorization;
    if (typeof token !== 'string') return undefined;
    return token.replace(/^Bearer\s+/i, '').trim() || undefined;
  }

  private userRoom(userId: number): string {
    return `user_${userId}`;
  }
}
