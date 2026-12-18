import express from 'express';
import {
  getUser, setUserTz, setUserCode, setTargetCode, getUserByCode,
  createPair, getUserPairs,
  createPlushie, getAlivePlushie, markSeen,
  getPairById
} from './db.js';

export const api = express.Router();

function auth(req, res, next) {
  const tgId = Number(req.header('X-Tg-Id'));
  if (!tgId) return res.status(401).json({ error: 'no tg id' });
  const user = getUser(tgId);
  if (!user) return res.status(401).json({ error: 'user not found' });
  req.user = user;
  next();
}

function generateCode() {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

function ensureCode(user) {
  if (user.invite_code) return user.invite_code;
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = generateCode();
    if (!getUserByCode(code)) {
      setUserCode(user.tg_id, code);
      return code;
    }
  }
  throw new Error('failed to generate code');
}

// /me
api.get('/me', auth, (req, res) => {
  const code = ensureCode(req.user);
  const pairs = getUserPairs(req.user.tg_id);
  const result = pairs.map((p) => {
    const partner = p.user1_id === req.user.tg_id
      ? { tg_id: p.user2_id, name: p.user2_name, username: p.user2_username }
      : { tg_id: p.user1_id, name: p.user1_name, username: p.user1_username };

    let plushie = getAlivePlushie(p.id);
    if (plushie) {
      plushie = markSeen(plushie.id, req.user.tg_id);
    }

    return {
      pair_id: p.id,
      partner,
      plushie,
      banner: !plushie ? 'Плюш ушёл 😢 Создайте нового' : null,
    };
  });

  // Кого ты ждёшь (если ввёл чужой код, но тот ещё не ввёл твой)
  let pendingPartner = null;
  if (req.user.target_code) {
    const candidate = getUserByCode(req.user.target_code);
    if (candidate && candidate.tg_id !== req.user.tg_id) {
      const alreadyPaired = pairs.some(
        (p) => p.user1_id === candidate.tg_id || p.user2_id === candidate.tg_id
      );
      if (!alreadyPaired) {
        pendingPartner = {
          tg_id: candidate.tg_id,
          name: candidate.first_name,
          code: candidate.invite_code,
        };
      }
    }
  }

  res.json({ user: req.user, my_code: code, pairs: result, pending_partner: pendingPartner });
});

// таймзона
api.post('/me/tz', auth, (req, res) => {
  const { tz } = req.body;
  if (!tz) return res.status(400).json({ error: 'no tz' });
  setUserTz(req.user.tg_id, tz);
  res.json({ ok: true });
});

// ВВЕСТИ КОД ДРУГА
api.post('/pairs/join', auth, (req, res) => {
  const raw = (req.body.code || '').toString().trim().toUpperCase();
  if (!raw || raw.length < 4) {
    return res.status(400).json({ error: 'Введи код друга' });
  }

  const target = getUserByCode(raw);
  if (!target) return res.status(404).json({ error: 'Код не найден' });
  if (target.tg_id === req.user.tg_id) {
    return res.status(400).json({ error: 'Это твой же код 😄' });
  }

  const pairs = getUserPairs(req.user.tg_id);
  const exists = pairs.find((p) =>
    (p.user1_id === target.tg_id || p.user2_id === target.tg_id)
  );
  if (exists) {
    return res.status(400).json({ error: 'Вы уже в паре' });
  }

  setTargetCode(req.user.tg_id, raw);

  const myCode = ensureCode(req.user);
  if (target.target_code === myCode) {
    const pair = createPair(req.user.tg_id, target.tg_id);
    if (!getAlivePlushie(pair.id)) {
      createPlushie(pair.id, 'Плюш');
    }
    return res.json({ paired: true, pair_id: pair.id });
  }

  res.json({ paired: false, message: 'Код сохранён. Ждём, пока друг введёт твой код.' });
});

// ДЕТАЛИ ПАРЫ
api.get('/pairs/:pairId', auth, (req, res) => {
  const pairId = Number(req.params.pairId);
  const pairs = getUserPairs(req.user.tg_id);
  const p = pairs.find((x) => x.id === pairId);
  if (!p) return res.status(403).json({ error: 'not your pair' });

  const partner = p.user1_id === req.user.tg_id
    ? { tg_id: p.user2_id, name: p.user2_name, username: p.user2_username }
    : { tg_id: p.user1_id, name: p.user1_name, username: p.user1_username };

  let plushie = getAlivePlushie(p.id);
  if (plushie) {
    plushie = markSeen(plushie.id, req.user.tg_id);
  }

  // Статус партнёра
  const partnerUser = getUser(partner.tg_id);
  const partnerLastSeenField = p.user1_id === partner.tg_id
    ? plushie?.last_seen_user1
    : plushie?.last_seen_user2;

  res.json({
    pair_id: p.id,
    partner,
    plushie,
    banner: !plushie ? 'Плюш ушёл 😢 Создайте нового' : null,
    partner_last_seen: partnerLastSeenField,
    my_role: p.user1_id === req.user.tg_id ? 1 : 2,
  });
});

// пересоздать плюша
api.post('/pairs/:pairId/recreate', auth, (req, res) => {
  const pairId = Number(req.params.pairId);
  const pairs = getUserPairs(req.user.tg_id);
  const pair = pairs.find((p) => p.id === pairId);
  if (!pair) return res.status(403).json({ error: 'not your pair' });

  if (getAlivePlushie(pairId)) {
    return res.status(400).json({ error: 'plushie is alive' });
  }

  const plushie = createPlushie(pairId, 'Плюш');
  res.json({ plushie });
});