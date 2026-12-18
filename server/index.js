import 'dotenv/config';
import express from 'express';
import { bot } from './bot.js';
import { api } from './api.js';
import './cron.js';   // ← запускает крон

const app = express();
app.use(express.json());

app.get('/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.use('/api', api);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`✅ API слушает http://localhost:${PORT}`);
});

bot.start({
  onStart: (botInfo) => {
    console.log(`✅ Бот запущен: @${botInfo.username}`);
  },
});