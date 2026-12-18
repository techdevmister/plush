import 'dotenv/config';
import express from 'express';
import { bot } from './bot.js';
import { api } from './api.js';
import './cron.js';

const app = express();
app.use(express.json());

// CORS: разрешаем всё (для MVP)
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, X-Tg-Id');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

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