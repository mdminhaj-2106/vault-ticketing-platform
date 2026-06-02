import { io, Socket } from 'socket.io-client';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';

export const socket: Socket = io(`${API_URL}/arena`, {
  autoConnect: false,
  transports: ['websocket'],
});
