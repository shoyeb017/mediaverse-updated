const router = require('express').Router();
const pool = require('./db');
const { asyncRoute, fail } = require('../lib/http');
const { spotify, track, configured } = require('../lib/spotify');
const validId = (id) => typeof id === 'string' && /^[a-zA-Z0-9]{22}$/.test(id);

async function catalog(order = 'popularity DESC') {
  return (await pool.query(`SELECT * FROM music_catalog ORDER BY ${order} LIMIT 30`)).rows;
}
async function details(id) {
  if (!validId(id)) throw fail(400, 'Invalid Spotify track ID.');
  const local = (await pool.query('SELECT * FROM music_catalog WHERE id=$1', [id])).rows[0];
  let song = local;
  if (!song && configured()) song = track(await spotify(`tracks/${id}`));
  if (!song) throw fail(404, 'This track is not in the catalog.');
  const related = (await pool.query(`SELECT * FROM music_catalog WHERE id<>$1 AND artists ? $2 LIMIT 10`, [id, song.artists[0] || ''])).rows;
  return {
    ...song, artist: song.artists.join(', '), coverImage: song.image, cover_image: song.image,
    rating: song.popularity / 10, spotify_url: `https://open.spotify.com/track/${id}`,
    songs_from_same_artist: related.map(s => ({ ...s, cover_image: s.image })),
  };
}
for (const [route, env, order] of [
  ['/trending/songs','SPOTIFY_TRENDING_PLAYLIST_ID','popularity DESC'],
  ['/moststm','SPOTIFY_MOST_STREAMED_PLAYLIST_ID','popularity DESC'],
  ['/newrelease',null,'release_date DESC NULLS LAST'],
]) router.get(route, asyncRoute(async (req, res) => {
  const playlist = env && process.env[env];
  if (playlist && validId(playlist) && configured()) {
    try {
      const result = await spotify(`playlists/${playlist}/tracks?limit=20`);
      return res.json((result.items || []).map(s => s.track || s.item).filter(s => s?.id).map(track));
    } catch { /* Keep the Supabase catalog usable if Spotify is unavailable. */ }
  }
  res.json(await catalog(order));
}));
router.post('/page', asyncRoute(async (req, res) => res.json(await details(req.body.music_id))));
router.post('/artist/page', asyncRoute(async (req, res) => {
  const id = req.body.artist_id;
  if (!validId(id)) throw fail(400, 'Invalid artist ID.');
  const songs = (await pool.query('SELECT * FROM music_catalog WHERE artist_id=$1', [id])).rows;
  res.json({ id, name: songs[0]?.artists?.[0] || '', songs });
}));
router.get('/search', asyncRoute(async (req, res) => {
  const query = String(req.query.q || '').trim().slice(0, 100);
  const songs = (await pool.query(`SELECT * FROM music_catalog WHERE title ILIKE $1 OR artists::text ILIKE $1 ORDER BY popularity DESC LIMIT 30`, [`%${query}%`])).rows;
  if (!songs.length && query && configured()) {
    try { return res.json((await spotify(`search?type=track&limit=10&q=${encodeURIComponent(query)}`)).tracks.items.map(track)); }
    catch { /* Return local results when Spotify is unavailable. */ }
  }
  res.json(songs);
}));
module.exports = router;
module.exports.details = details;
