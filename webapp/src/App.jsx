import { useEffect, useState } from 'react';
import { api } from './api.js';
import './styles.css';

export default function App() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [me, setMe] = useState(null);
  const [myCode, setMyCode] = useState('');
  const [friendCode, setFriendCode] = useState('');
  const [joinError, setJoinError] = useState(null);
  const [joinInfo, setJoinInfo] = useState(null);
  const [joinLoading, setJoinLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  // экран плюша
  const [pairId, setPairId] = useState(null);
  const [pairData, setPairData] = useState(null);

  async function load() {
    try {
      setLoading(true);
      setError(null);
      const data = await api.getMe();
      setMe(data);
      setMyCode(data.my_code || '');
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      api.setTz(tz).catch(() => {});
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function loadPair(id) {
    try {
      const data = await api.getPair(id);
      setPairData(data);
    } catch (e) {
      setError(e.message);
    }
  }

  useEffect(() => {
    window.Telegram?.WebApp?.ready();
    window.Telegram?.WebApp?.expand();
    load();
    const interval = setInterval(() => {
      if (pairId) loadPair(pairId);
      else load();
    }, 5000);
    return () => clearInterval(interval);
  }, [pairId]);

  useEffect(() => {
    if (pairId) loadPair(pairId);
  }, [pairId]);

  async function handleJoin(e) {
    e.preventDefault();
    setJoinError(null);
    setJoinInfo(null);
    setJoinLoading(true);
    try {
      const res = await api.joinByCode(friendCode);
      setFriendCode('');
      if (res.paired) {
        setJoinInfo('Вы соединены! 🎉');
        await load();
      } else {
        setJoinInfo(res.message || 'Код сохранён. Ждём друга.');
      }
    } catch (err) {
      setJoinError(err.message);
    } finally {
      setJoinLoading(false);
    }
  }

  async function handleRecreate(id) {
    try {
      await api.recreate(id);
      if (pairId) await loadPair(pairId);
      else await load();
    } catch (e) {
      setError(e.message);
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(myCode).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  }

  // ================== ЭКРАН ПЛЮША ==================
  if (pairId && pairData) {
    const { partner, plushie, banner, partner_last_seen } = pairData;
    return (
      <div className="app">
        <button className="back-btn" onClick={() => { setPairId(null); setPairData(null); load(); }}>
          ← Назад
        </button>

        <header className="hero">
          <div className="plush-face">🐻</div>
          <h1>{plushie ? plushie.name : 'Плюш'}</h1>
          <p className="greeting">ваш общий питомец с {partner.name || partner.username}</p>
        </header>

        {plushie ? (
          <>
            <section className="plushie-screen">
              <div className="plushie-big">🐻</div>
              <div className="plushie-status-big">Жив и ждёт вас ❤️</div>
            </section>

            <section className="status-card">
              <div className="status-row">
                <span className="status-label">Ты заходил</span>
                <span className="status-value ok">сегодня</span>
              </div>
              <div className="status-row">
                <span className="status-label">{partner.name || 'Партнёр'} заходил</span>
                <span className={`status-value ${partner_last_seen ? 'ok' : 'warn'}`}>
                  {partner_last_seen ? 'сегодня' : 'ещё нет'}
                </span>
              </div>
              <div className="status-hint">
                Плюш жив, пока <b>оба</b> заходите каждый день. 3 дня пропуска — и он уйдёт.
              </div>
            </section>
          </>
        ) : (
          <section className="plushie-gone-box big">
            <div className="gone-text big">{banner || 'Плюш ушёл 😢'}</div>
            <p className="gone-hint">Он скучал и ушёл грустить. Создайте нового — и заходите каждый день вместе.</p>
            <button
              className="btn-primary"
              onClick={() => handleRecreate(pairId)}
            >
              Создать нового Плюша
            </button>
          </section>
        )}
      </div>
    );
  }

  // ================== ГЛАВНЫЙ ЭКРАН ==================
  if (loading) return <div className="center">Загрузка...</div>;
  if (error) return <div className="center error">Ошибка: {error}</div>;
  if (!me) return null;

  const partnerCount = me.pairs.length;

  return (
    <div className="app">
      <header className="hero">
        <div className="plush-face">🐻</div>
        <h1>Плюш</h1>
        <p className="greeting">Привет, {me.user.first_name}!</p>
      </header>

      <section className="code-card">
        <div className="card-label">Мой код для друзей</div>
        <div className="code-value">{myCode}</div>
        <button className="btn-ghost" onClick={handleCopy}>
          {copied ? '✓ Скопировано' : 'Скопировать код'}
        </button>
      </section>

      <section className="join-card">
        <div className="card-label">Ввести код друга</div>
        <form className="join-form" onSubmit={handleJoin}>
          <input
            className="code-input"
            type="text"
            placeholder="ABCDEF"
            maxLength={6}
            value={friendCode}
            onChange={(e) => setFriendCode(e.target.value.toUpperCase())}
            disabled={joinLoading}
          />
          <button
            className="btn-primary"
            type="submit"
            disabled={joinLoading || friendCode.length < 4}
          >
            {joinLoading ? '...' : 'Соединиться'}
          </button>
        </form>
        {joinError && <div className="form-error">{joinError}</div>}
        {joinInfo && <div className="form-info">{joinInfo}</div>}
        {me.pending_partner && (
          <div className="pending-box">
            ⏳ Ты ввёл код <b>{me.pending_partner.name}</b>. Ждём, пока он введёт твой код <b>{myCode}</b>.
          </div>
        )}
      </section>

      <section className="pairs-section">
        <div className="section-title">
          <h2>Наши плюши</h2>
          {partnerCount > 0 && <span className="badge">{partnerCount}</span>}
        </div>

        {partnerCount === 0 && (
          <div className="empty-state">
            <div className="empty-emoji">🧸</div>
            <p>Пока нет пар.</p>
            <p className="empty-hint">Дайте друг другу свои коды и введите их — и у вас появится общий Плюш. Оба должны ввести код друг друга!</p>
          </div>
        )}

        {me.pairs.map((p) => (
          <div
            key={p.pair_id}
            className="pair-card clickable"
            onClick={() => setPairId(p.pair_id)}
          >
            <div className="pair-header">
              <div className="avatar">
                {(p.partner.name || p.partner.username || '?').slice(0, 1).toUpperCase()}
              </div>
              <div className="pair-info">
                <div className="pair-name">
                  {p.partner.name || p.partner.username || 'Партнёр'}
                </div>
                <div className="pair-sub">
                  {p.plushie ? '🐻 Плюш жив' : '😢 Плюш ушёл'}
                </div>
              </div>
              <div className="chevron">›</div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}