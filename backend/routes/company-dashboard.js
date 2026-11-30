const router=require('express').Router();
const pool=require('./db');
const {asyncRoute,fail,integer}=require('../lib/http');
router.get('/dashboard',asyncRoute(async(req,res)=>{
  const id=req.auth.id;
  const overview=(await pool.query(`SELECT COUNT(DISTINCT CASE WHEN w.status='PLAN_TO_WATCH' THEN w.user_id::text||':'||w.media_id END)::int AS planned,
    COUNT(DISTINCT CASE WHEN w.status='WATCHED' THEN w.user_id::text||':'||w.media_id END)::int AS watched,
    COUNT(DISTINCT ch.media_id)::int AS media_count
    FROM companyhasmedia ch LEFT JOIN userwatchandfavorite w USING(media_id) WHERE ch.com_id=$1`,[id])).rows[0];
  const activities=(await pool.query(`SELECT a.*,u.name AS username,m.title,m.poster FROM activity_log a
    LEFT JOIN users u USING(user_id) LEFT JOIN media m USING(media_id) WHERE a.com_id=$1 ORDER BY a.created_at DESC LIMIT 15`,[id])).rows;
  const chart=(await pool.query(`SELECT TO_CHAR(created_at,'YYYY-MM-DD') AS date,COUNT(*)::int AS engagements FROM activity_log
    WHERE com_id=$1 AND created_at>NOW()-INTERVAL '28 days' GROUP BY TO_CHAR(created_at,'YYYY-MM-DD') ORDER BY date`,[id])).rows;
  res.json({overview,activities,chart});
}));
router.get('/discussion/:id',asyncRoute(async(req,res)=>{
  const id=integer(req.params.id);
  const post=(await pool.query(`SELECT d.*,m.title,u.name AS username,dam.dis_date FROM discussion d
    JOIN discussionaboutmedia dam USING(dis_id) JOIN media m USING(media_id)
    LEFT JOIN userstartdiscussion usd USING(dis_id) LEFT JOIN users u USING(user_id)
    WHERE d.dis_id=$1 AND EXISTS(SELECT 1 FROM companyhasmedia ch WHERE ch.media_id=dam.media_id AND ch.com_id=$2)`,[id,req.auth.id])).rows[0];
  if(!post) throw fail(404,'Discussion not found.');
  const replies=(await pool.query('SELECT d.*,u.name FROM discussion d JOIN userstartdiscussion usd USING(dis_id) JOIN users u USING(user_id) WHERE parent_topic=$1 ORDER BY d.created_at',[id])).rows;
  res.json({...post,replies});
}));
module.exports=router;
