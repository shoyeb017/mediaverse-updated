const router=require('express').Router();
const pool=require('./db');
const {asyncRoute,fail,integer}=require('../lib/http');
const {allow}=require('../middleware/auth');
for(const [endpoint,condition]of [['/planToWatch',"w.status='PLAN_TO_WATCH'"],['/watched',"w.status='WATCHED'"],['/favorite/mylist',"w.favorite='Y'"]]) {
  router.post(endpoint,allow('user'),asyncRoute(async(req,res)=>res.json((await pool.query(`SELECT m.*,(SELECT com_id FROM companyhasmedia ch WHERE ch.media_id=m.media_id LIMIT 1) AS com_id FROM media m JOIN userwatchandfavorite w USING(media_id) WHERE w.user_id=$1 AND ${condition} ORDER BY m.title`,[req.auth.id])).rows)));
}
for(const [endpoint,field]of [['/planToWatch/delete','status'],['/watched/delete','status'],['/favorite/delete','favorite']]){
  router.post(endpoint,allow('user'),asyncRoute(async(req,res)=>{
    const id=integer(req.body.media_id);
    await pool.query(`UPDATE userwatchandfavorite SET ${field}=${field==='status'?'NULL':"'N'"} WHERE user_id=$1 AND media_id=$2`,[req.auth.id,id]);
    await pool.query("DELETE FROM userwatchandfavorite WHERE user_id=$1 AND media_id=$2 AND status IS NULL AND COALESCE(favorite,'N')='N'",[req.auth.id,id]);
    res.sendStatus(200);
  }));
}
router.post('/mylist/add',allow('user'),asyncRoute(async(req,res)=>{
  const status=req.body.status;
  if(!['WATCHED','PLAN_TO_WATCH'].includes(status))throw fail(400,'Invalid watch status.');
  await pool.query(`INSERT INTO userwatchandfavorite(user_id,media_id,status) VALUES($1,$2,$3)
    ON CONFLICT(user_id,media_id) DO UPDATE SET status=EXCLUDED.status`,[req.auth.id,integer(req.body.media_id),status]);
  res.sendStatus(200);
}));
router.post('/favorite',allow('user'),asyncRoute(async(req,res)=>{
  if(typeof req.body.is_favorite!=='boolean')throw fail(400,'Invalid favorite status.');
  await pool.query(`INSERT INTO userwatchandfavorite(user_id,media_id,favorite) VALUES($1,$2,$3)
    ON CONFLICT(user_id,media_id) DO UPDATE SET favorite=EXCLUDED.favorite`,[req.auth.id,integer(req.body.media_id),req.body.is_favorite?'Y':'N']);
  res.sendStatus(200);
}));
router.post('/favorite/status',allow('user'),asyncRoute(async(req,res)=>{
  const {rows}=await pool.query("SELECT 1 FROM userwatchandfavorite WHERE user_id=$1 AND media_id=$2 AND favorite='Y'",[req.auth.id,integer(req.body.media_id)]);
  res.sendStatus(rows.length?200:404);
}));
router.post('/favorite/roles',allow('user'),asyncRoute(async(req,res)=>res.json((await pool.query('SELECT r.* FROM role r JOIN preferenceforrole p USING(role_id) WHERE p.user_id=$1 ORDER BY r.name',[req.auth.id])).rows)));
router.post('/favorite/roles/delete',allow('user'),asyncRoute(async(req,res)=>{
  await pool.query('DELETE FROM preferenceforrole WHERE user_id=$1 AND role_id=$2',[req.auth.id,integer(req.body.role_id)]);res.sendStatus(200);
}));
router.post('/favorite/role',allow('user'),asyncRoute(async(req,res)=>{
  if(typeof req.body.is_favorite!=='boolean')throw fail(400,'Invalid favorite status.');
  const id=integer(req.body.role_id);
  if(req.body.is_favorite)await pool.query('INSERT INTO preferenceforrole(user_id,role_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[req.auth.id,id]);
  else await pool.query('DELETE FROM preferenceforrole WHERE user_id=$1 AND role_id=$2',[req.auth.id,id]);
  res.sendStatus(200);
}));
router.post('/favorite/role/status',allow('user'),asyncRoute(async(req,res)=>{
  const {rows}=await pool.query('SELECT 1 FROM preferenceforrole WHERE user_id=$1 AND role_id=$2',[req.auth.id,integer(req.body.role_id)]);
  res.sendStatus(rows.length?200:404);
}));
module.exports=router;
