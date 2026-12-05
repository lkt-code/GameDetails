const { Telegraf, Markup } = require('telegraf');
const { getIdGame, getGameDetails } = require('./GameDetails.js');
const https = require('https');
const express = require('express');
const bot = new Telegraf(process.env.token);
const app = express();
app.use(express.json());
app.use(bot.webhookCallback('/bot'));

app.get('/', (req, res) => res.sendStatus(200));
app.get('/ping', (req, res) =>
  res.status(200).json({ message: 'Ping successful' })
);
function keepAppRunning() {
  setInterval(() => {
    https
      .get(`${process.env.RENDER_EXTERNAL_URL}/ping`)
      .on('error', () => console.log('Ping failed'));
  }, 5 * 60 * 1000);
}

// ===== Helpers =====
const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const fmtNum = (n) => {
  if (n == null) return '—';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(Math.round(n));
};

const fmtMoney = (n) => (n == null ? '—' : '$' + fmtNum(n));

const fmtDate = (ts) =>
  ts
    ? new Date(ts).toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric',
      })
    : '—';

const flag = (code) =>
  String.fromCodePoint(...[...code.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));

const cut = (s, max) => (s.length > max ? s.slice(0, max - 1) + '…' : s);

// ===== Caption builder =====
function buildCaption(d) {
  const countries = Object.entries(d.countryData || {})
    .map(([c, p]) => `${flag(c)} ${p}%`)
    .join('  ');

  const lines = [
    `🎮 <b>${esc(d.name)}</b>`,
    `💵 <b>${d.price ? '$' + d.price : 'Free'}</b>  •  📅 ${fmtDate(d.firstReleaseDate)}`,
    ``,
    `📝 <i>${esc(cut(d.description || '', 250))}</i>`,
    ``,
    `🏢 <b>Dev:</b> ${esc((d.developers || []).join(', '))}`,
    `📦 <b>Publisher:</b> ${esc((d.publishers || []).join(', '))}`,
    `🎭 <b>Genres:</b> ${esc((d.genres || []).join(', '))}`,
    `🏷 <b>Tags:</b> ${esc((d.tags || []).slice(0, 6).join(' • '))}`,
    ``,
    `📊 <b>Statistics</b>`,
    `⭐️ Rating: <b>${d.reviewScore ?? '—'}%</b> (${fmtNum(d.reviews)} reviews)`,
    `🛒 Sales: <b>${fmtNum(d.copiesSold)}</b>`,
    `💰 Revenue: <b>${fmtMoney(d.revenue)}</b>`,
    `👥 Players: <b>${fmtNum(d.players)}</b>  •  ❤️ Followers: <b>${fmtNum(d.followers)}</b>`,
    `⏱️ Avg. playtime: <b>${d.avgPlaytime ? d.avgPlaytime.toFixed(1) + 'h' : '—'}</b>`,
    countries ? `🌍 ${countries}` : null,
  ];

  return lines.filter((l) => l !== null).join('\n');
}

// ===== Link buttons =====
const linkButtons = (steamId) =>
  Markup.inlineKeyboard([
    [
      Markup.button.url('🎮 Steam', `https://store.steampowered.com/app/${steamId}`),
      Markup.button.url('📈 SteamDB', `https://steamdb.info/app/${steamId}`),
    ],
    [Markup.button.url('📊 Gamalytic', `https://gamalytic.com/game/${steamId}`)],
  ]);

// ===== Bot =====
bot.start((ctx) =>
  ctx.reply('Welcome! Send me a game title and I will fetch its details for you.')
);

bot.on('text', async (ctx) => {
  const title = ctx.message.text.trim();
  if (!title) return;

  // Waiting message
  const waitMsg = await ctx.reply('⏳ Searching, please wait...');

  try {
    const steamId = await getIdGame(title);
    if (!steamId) {
      return ctx.reply('❌ Game not found. Try a different title.');
    }

    const gameDetails = await getGameDetails(steamId);
    const d = gameDetails?.data;
    if (!d) {
      return ctx.reply('❌ Could not fetch game details.');
    }

    const caption = buildCaption(d);
    const keyboard = linkButtons(steamId);

    if (caption.length <= 1024 && d.headerImageUrl) {
      await ctx.replyWithPhoto(
        { url: d.headerImageUrl },
        { caption, parse_mode: 'HTML', ...keyboard }
      );
    } else {
      if (d.headerImageUrl) {
        await ctx.replyWithPhoto({ url: d.headerImageUrl }).catch(() => {});
      }
      await ctx.reply(caption, {
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
        ...keyboard,
      });
    }
  } catch (error) {
    console.error(error);
    await ctx.reply(`⚠️ Sorry, we couldn't find the game you're looking for. Please check the game name and try again.`);
  } finally {
    // Delete the waiting message in all cases (success, not found, or error)
    ctx.telegram
      .deleteMessage(ctx.chat.id, waitMsg.message_id)
      .catch(() => {});
  }
});

app.listen(3000, () => {
  bot.telegram
    .setWebhook(`${process.env.RENDER_EXTERNAL_URL}/bot`)
    .then(() => {
      console.log('✅ Webhook set & server running on port 3000');
      keepAppRunning();
    });
});
