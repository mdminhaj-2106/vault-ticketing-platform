import ws from 'k6/ws';
import { check } from 'k6';

export const options = {
  vus: 10,
  duration: '10s',
};

export default function () {
  const host = __ENV.WS_URL || 'ws://localhost:3000';
  const url = `${host}/socket.io/?EIO=4&transport=websocket`;
  
  const response = ws.connect(url, {}, function (socket) {
    socket.on('open', function () {
      socket.send('40'); // Init handshake
    });

    socket.on('message', function (msg) {
      if (msg === '2') {
        socket.send('3'); // Respond to ping with pong
      }
    });

    socket.on('close', () => {});
  });

  check(response, {
    'socket handshake resolved': (r) => r && r.status === 101,
  });
}
