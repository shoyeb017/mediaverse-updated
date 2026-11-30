const router = require('express').Router();
const pool = require('./db');
const { asyncRoute, fail, integer, transaction } = require('../lib/http');
const { allow } = require('../middleware/auth');

const base = `SELECT d.*,m.title,m.poster,dam.media_id,dam.dis_date,u.name AS username
  FROM discussion d JOIN discussionaboutmedia dam USING(dis_id) JOIN media m USING(media_id)
  LEFT JOIN userstartdiscussion usd USING(dis_id) LEFT JOIN users u USING(user_id)`;
router.get('/', asyncRoute(async (req,res) => res.json((await pool.query(`${base} WHERE d.parent_topic IS NULL ORDER BY dam.dis_date DESC,d.dis_id DESC LIMIT 100`)).rows)));
router.post('/my', allow('user'), asyncRoute(async (req,res) => res.json((await pool.query(`${base} WHERE usd.user_id=$1 AND d.parent_topic IS NULL ORDER BY dam.dis_date DESC`,[req.auth.id])).rows)));
router.post('/media', asyncRoute(async (req,res) => res.json((await pool.query(`${base} WHERE dam.media_id=$1 AND d.parent_topic IS NULL ORDER BY dam.dis_date DESC`,[integer(req.body.id)])).rows)));
router.post('/replies', asyncRoute(async (req,res) => res.json((await pool.query(`SELECT d.*,u.name FROM discussion d JOIN userstartdiscussion usd USING(dis_id) JOIN users u USING(user_id) WHERE parent_topic=$1 ORDER BY d.created_at,d.dis_id`,[integer(req.body.discussion_id)])).rows)));

router.get('/music', asyncRoute(async (req,res) => res.json((await pool.query(`SELECT d.*,dm.music_id,dm.dis_date,COALESCE(mc.title,'Spotify track') AS title,mc.image AS poster
  FROM discussion d JOIN discussionaboutmusic dm USING(dis_id) LEFT JOIN music_catalog mc ON mc.id=dm.music_id
  WHERE parent_topic IS NULL ORDER BY d.created_at DESC LIMIT 100`)).rows)));

for (const kind of ['media','music']) {
  router.post(kind === 'media' ? '/add' : '/music/add', allow('user'), asyncRoute(async (req,res) => {
    const { topic,description } = req.body;
    if (typeof topic !== 'string' || !topic.trim() || topic.length>300 || typeof description !== 'string' || !description.trim() || description.length>10000) throw fail(400,'Enter a topic and description.');
    const target = kind === 'media' ? integer(req.body.media_id) : String(req.body.music_id || '');
    if (kind === 'music' && !/^[a-zA-Z0-9]{22}$/.test(target)) throw fail(400,'Invalid music ID.');
    const id = await transaction(pool,async client => {
      const { rows } = await client.query('INSERT INTO discussion(topic,description) VALUES($1,$2) RETURNING dis_id',[topic.trim(),description.trim()]);
      const id=rows[0].dis_id;
      await client.query('INSERT INTO userstartdiscussion(dis_id,user_id) VALUES($1,$2)',[id,req.auth.id]);
      await client.query(`INSERT INTO discussionabout${kind}(dis_id,${kind}_id) VALUES($1,$2)`,[id,target]);
      return id;
    });
    res.status(201).json({ id });
  }));
}
router.post('/add/reply', allow('user'), asyncRoute(async (req,res) => {
  const parent=integer(req.body.discussion_id);
  const description=String(req.body.description || '').trim();
  if (!description || description.length>10000) throw fail(400,'Enter a reply of at most 10000 characters.');
  await transaction(pool,async client => {
    const root=await client.query('SELECT dis_id FROM discussion WHERE dis_id=$1 AND parent_topic IS NULL FOR UPDATE',[parent]);
    if (!root.rows.length) throw fail(404,'Discussion not found.');
    const { rows }=await client.query('INSERT INTO discussion(description,parent_topic) VALUES($1,$2) RETURNING dis_id',[description,parent]);
    await client.query('INSERT INTO userstartdiscussion(dis_id,user_id) VALUES($1,$2)',[rows[0].dis_id,req.auth.id]);
    await client.query('UPDATE discussion SET reply_count=reply_count+1 WHERE dis_id=$1',[parent]);
  });
  res.sendStatus(201);
}));
module.exports=router;
