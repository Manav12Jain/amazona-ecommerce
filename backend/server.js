import 'dotenv/config';
import http from 'node:http';
import { Server } from 'socket.io';
import mongoose from 'mongoose';
import registerChat from './chat.js';
import { configure } from './runtime/config.js';
import { createApp } from './app.js';

async function start() {
  configure();
  const app = createApp();
  const server = http.createServer(app);
  const port = process.env.PORT || 5000;
  const production = process.env.NODE_ENV === 'production';
  const origin = process.env.STOREFRONT_URL && new URL(process.env.STOREFRONT_URL).origin;
  const io = new Server(server, {
    cors: { origin: production ? origin : true },
    allowRequest(req, done) {
      const source = req.headers.origin;
      done(null, !production || !source || source === origin);
    },
    maxHttpBufferSize: 65536,
  });
  app.set('io', io);
  registerChat(io);
  await mongoose.connect(process.env.MONGODB_URL || 'mongodb://127.0.0.1/amazona');
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
  server.listen(port, () => console.log('Amazona listening on port ' + port));
  function shutdown() {
    const timeout = setTimeout(() => process.exit(1), 25000);
    timeout.unref();
    io.close(async () => {
      await mongoose.disconnect();
      clearTimeout(timeout);
    });
  }
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
}

start().catch((error) => {
  console.error(JSON.stringify({ level: 'error', event: 'startup_failed', type: error.name,
    message: error.message.startsWith('Set ') ? error.message : 'Check configuration and database availability.' }));
  process.exit(1);
});
