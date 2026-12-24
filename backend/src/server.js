const { createApp } = require('./app');
const { configuration } = require('./config');
const { prisma } = require('./config/database');

const { port } = configuration();
const server = createApp().listen(port, () => console.log('Momentum listening on port', port));

function stop() {
  server.close(async () => {
    await prisma.$disconnect();
  });
}
process.once('SIGTERM', stop);
process.once('SIGINT', stop);
