import cron from 'node-cron';
import { getAllAlivePlushies, killPlushie, getUser, createPlushie } from './db.js';
import { bot } from './bot.js';
import db from './db.js';

// Раз в час проверяем, кто не заходил 3 дня
cron.schedule('0 * * * *', async () => {
  console.log('🕐 Крон: проверка плюшей...');
  const alive = getAllAlivePlushies();
  const now = Date.now();

  for (const plushie of alive) {
    const pair = db.get('SELECT * FROM pairs WHERE id = ?', [plushie.pair_id]);
    if (!pair) continue;

    const u1 = getUser(pair.user1_id);
    const u2 = getUser(pair.user2_id);

    const last1 = plushie.last_seen_user1 ? new Date(plushie.last_seen_user1 + 'Z').getTime() : null;
    const last2 = plushie.last_seen_user2 ? new Date(plushie.last_seen_user2 + 'Z').getTime() : null;

    // если кто-то вообще ни разу не заходил со дня рождения — считаем от born_at
    const born = new Date(plushie.born_at + 'Z').getTime();
    const ref1 = last1 ?? born;
    const ref2 = last2 ?? born;

    const days1 = (now - ref1) / (1000 * 60 * 60 * 24);
    const days2 = (now - ref2) / (1000 * 60 * 60 * 24);

    // 1. Напоминание за ~1 день до ухода (>= 2 дней пропуска)
    if (days1 >= 2 && days1 < 3 && u1) {
      try {
        await bot.api.sendMessage(
          u1.tg_id,
          `🐻 Плюш с ${u2?.first_name || 'партнёром'} скучает! Зайди, пока он не ушёл 😢`
        );
      } catch (e) { console.error('send err', e.message); }
    }
    if (days2 >= 2 && days2 < 3 && u2) {
      try {
        await bot.api.sendMessage(
          u2.tg_id,
          `🐻 Плюш с ${u1?.first_name || 'партнёром'} скучает! Зайди, пока он не ушёл 😢`
        );
      } catch (e) { console.error('send err', e.message); }
    }

    // 2. Уход, если кто-то пропустил 3+ дня
    if (days1 >= 3 || days2 >= 3) {
      killPlushie(plushie.id);
      console.log(`💔 Плюш #${plushie.id} ушёл`);

      for (const u of [u1, u2]) {
        if (!u) continue;
        try {
          await bot.api.sendMessage(
            u.tg_id,
            `😢 Плюш ушёл грустить... Открой мини-апп, чтобы создать нового.`
          );
        } catch (e) { console.error('send err', e.message); }
      }
    }
  }
});

console.log('⏰ Крон запущен');