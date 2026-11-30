const { fail } = require('./http');
let token;
let tokenExpiry = 0;
let tokenRequest;
const cache = new Map();
const configured = () => Boolean(process.env.SPOTIFY_CLIENT_ID && process.env.SPOTIFY_CLIENT_SECRET);
async function accessToken() {
  if (token && Date.now() < tokenExpiry) return token;
  if (tokenRequest) return tokenRequest;
  tokenRequest = (async () => {
    const response = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST', signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: `Basic ${Buffer.from(`${process.env.SPOTIFY_CLIENT_ID}:${process.env.SPOTIFY_CLIENT_SECRET}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      }, body: 'grant_type=client_credentials',
    });
    if (!response.ok) throw fail(502, 'Spotify authentication failed.');
    const body = await response.json();
    token = body.access_token;
    tokenExpiry = Date.now() + (body.expires_in - 60) * 1000;
    return token;
  })();
  try { return await tokenRequest; } finally { tokenRequest = undefined; }
}
async function spotify(path) {
  const cached = cache.get(path);
  if (cached && cached.expires > Date.now()) return cached.value;
  if (!configured()) throw fail(503, 'Spotify API credentials are not configured.');
  const bearer = await accessToken();
  const response = await fetch(`https://api.spotify.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${bearer}` }, signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    if (response.status === 401) tokenExpiry = 0;
    throw fail(response.status === 404 ? 404 : 502, 'Spotify could not return this item.');
  }
  const value = await response.json();
  if (cache.size >= 100) cache.delete(cache.keys().next().value);
  cache.set(path, { value, expires: Date.now() + 300000 });
  return value;
}
function track(song) {
  return {
    id: song.id, title: song.name, artists: (song.artists || []).map(a => a.name),
    album: song.album?.name || '', release_date: song.album?.release_date || '',
    duration: Math.round((song.duration_ms || 0) / 1000), popularity: song.popularity || 0,
    image: song.album?.images?.[0]?.url || '', artist_id: song.artists?.[0]?.id,
  };
}
module.exports = { spotify, track, configured };
