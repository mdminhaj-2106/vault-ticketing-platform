/* eslint-disable @typescript-eslint/no-unused-vars */
import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
} from '@nestjs/websockets';
import { Server } from 'socket.io';
import { WsEvents } from '@vault/types';

@WebSocketGateway({
  namespace: 'arena',
  cors: { origin: '*' },
})
export class ArenaGateway implements OnGatewayInit {
  @WebSocketServer()
  server: Server;

  afterInit(_server: Server) {
    console.log('🏟️  WebSocket Arena Gateway initialized');
  }

  broadcastTicketConfirmed(ticket: any, amount: number) {
    if (this.server) {
      this.server.emit(WsEvents.TICKET_CONFIRMED, {
        ticket,
        amount,
        timestamp: new Date().toISOString(),
      });
    }
  }

  broadcastCredentialScanned(ticketId: string, scanCount: number, lastScannedAt: Date | null) {
    if (this.server) {
      this.server.emit(WsEvents.CREDENTIAL_SCANNED, {
        ticketId,
        scanCount,
        lastScannedAt: lastScannedAt ? lastScannedAt.toISOString() : null,
        timestamp: new Date().toISOString(),
      });
    }
  }
}
