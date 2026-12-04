import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: '20kb' }));
app.use(express.static(path.join(__dirname, 'public')));

const clean = (v, max = 120) => String(v ?? '').trim().replace(/[<>]/g, '').slice(0, max);

app.post('/api/apply', async (req, res) => {
  const name = clean(req.body?.name);
  const phone = clean(req.body?.phone, 40);
  const city = clean(req.body?.city);
  const contact = clean(req.body?.contact, 40);
  if (!name || !phone || !city) return res.status(400).json({ ok: false, message: 'Заполните имя, телефон и город.' });
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) {
    return res.status(503).json({ ok: false, message: 'Приём заявок пока не настроен. Попробуйте позже.' });
  }
  const message = [
    '📩 НОВАЯ ЗАЯВКА С САЙТА',
    '',
    `Имя: ${name}`,
    `Телефон: ${phone}`,
    `Город: ${city}`,
    `Связь: ${contact || 'Не указано'}`,
    '',
    `Время: ${new Date().toLocaleString('ru-RU', { timeZone: 'Europe/Moscow' })}`
  ].join('\n');
  try {
    const tg = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: message })
    });
    const result = await tg.json();
    if (!tg.ok || !result.ok) throw new Error('Telegram delivery failed');
    res.json({ ok: true });
  } catch {
    res.status(502).json({ ok: false, message: 'Не удалось отправить заявку. Попробуйте ещё раз.' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Site listening on ${port}`));
