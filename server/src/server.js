const config = require('./config/env');
const createApp = require('./app');

const app = createApp();

app.listen(config.port, () => {
  console.log(`Sweety API running on http://localhost:${config.port}`);
});
