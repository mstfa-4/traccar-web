import { WebSocketServer, WebSocket } from 'ws';
import { createFleet } from './fleet.js';
import { eventTypes, geofences, report, sampleEvent } from './reports.js';

export const demoServer = (server) => {
  const fleet = createFleet();
  const sockets = new WebSocketServer({ noServer: true });
  const settings = {
    id: 1,
    readonly: true,
    attributes: {},
  };
  const user = {
    id: 1,
    name: 'Demo',
    administrator: true,
    attributes: {},
  };
  server.middlewares.use((request, response, next) => {
    const url = new URL(request.url, 'http://localhost');
    if (!url.pathname.startsWith('/api/')) return next();
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Content-Type', 'text/plain; charset=utf-8');
    if (request.method === 'POST' && url.pathname === '/api/session') {
      response.setHeader('Content-Type', 'application/json');
      response.end(JSON.stringify(user));
      return;
    }
    if (request.method !== 'GET') {
      response.writeHead(403).end('This demo is read-only.');
      return;
    }
    fleet.advance();
    let data;
    switch (url.pathname) {
      case '/api/server':
        data = settings;
        break;
      case '/api/session':
        data = user;
        break;
      case '/api/devices':
        data = fleet.devices;
        break;
      case '/api/positions':
        data = fleet.query(url.searchParams);
        break;
      case '/api/geofences':
        data = geofences;
        break;
      case '/api/notifications/types':
        data = eventTypes.map((type) => ({ type }));
        break;
      case '/api/reports/route':
      case '/api/reports/combined':
      case '/api/reports/trips':
      case '/api/reports/stops':
      case '/api/reports/summary':
      case '/api/reports/events':
      case '/api/reports/geofences':
        data = report(fleet, url.pathname.split('/').at(-1), url.searchParams);
        break;
      case '/api/groups':
      case '/api/drivers':
      case '/api/maintenance':
      case '/api/calendars':
        data = [];
        break;
      case '/api/alerts': {
        const read = url.searchParams.get('read');
        const items = [];
        for (let i = 1; i <= 26; i += 1) {
          const isRead = i <= 23;
          if (read !== null && String(isRead) !== read) {
            continue;
          }
          items.push({
            id: i,
            deviceId: (i % 5) + 1,
            deviceName: `دستگاه آزمایشی ${i}`,
            deviceUniqueId: `demo-${(i % 5) + 1}`,
            deviceLastUpdate: new Date(Date.now() - i * 3600000).toISOString(),
            creationTime: new Date(Date.now() - i * 3600000 - 7200000).toISOString(),
            readTime: isRead ? new Date(Date.now() - i * 1800000).toISOString() : null,
            read: isRead,
          });
        }
        data = items;
        break;
      }
      default:
        if (/^\/api\/events\/\d+$/.test(url.pathname)) {
          const id = Number(url.pathname.split('/').at(-1));
          const type = eventTypes[id % 10];
          const [position] = fleet.query(new URLSearchParams({ id: Math.floor(id / 10) }));
          if (position && type) {
            data = sampleEvent(position, type);
            break;
          }
        }
        response.writeHead(404).end('Unavailable in this demo.');
        return;
    }
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify(data));
  });
  server.httpServer.on('upgrade', (request, socket, head) => {
    if (new URL(request.url, 'http://localhost').pathname === '/api/socket') {
      sockets.handleUpgrade(request, socket, head, (client) => {
        fleet.advance();
        client.send(JSON.stringify({ devices: fleet.devices, positions: fleet.positions }));
      });
    }
  });
  const timer = setInterval(() => {
    if (sockets.clients.size === 0) return;
    fleet.advance();
    const message = JSON.stringify({ devices: fleet.devices, positions: fleet.positions });
    sockets.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) client.send(message);
    });
  }, 5000);
  server.httpServer.on('close', () => {
    clearInterval(timer);
    sockets.clients.forEach((client) => client.terminate());
    sockets.close();
  });
};
