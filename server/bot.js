import { Bot, InlineKeyboard } from 'grammy';
import { upsertUser } from './db.js';

if (!process.env.BOT_TOKEN) {
  throw new Error('BOT_TOKEN не задан в .env');
}

export const bot = new Bot(process.env.BOT_TOKEN);

bot.command('start', async (ctx) => {
  const { id, username, first_name } = ctx.from;
  upsertUser(id, username, first_name);

  const kb = new InlineKeyboard().webApp(
    '🐻 Открыть Плюша',
    process.env.WEBAPP_URL || 'https://example.com'
  );

  await ctx.reply(
    `Привет, ${first_name}! 👋\n\n` +
    `Это «Плюш» — питомец, которого вы растите вдвоём.\n` +
    `Открывай мини-апп — там твой код для друзей 🐻`,
    { reply_markup: kb }
  );
});

bot.on('message:text', async (ctx) => {
  await ctx.reply('Нажми /start, чтобы открыть меню 😊');
});

bot.catch((err) => {
  console.error('Ошибка бота:', err);
});