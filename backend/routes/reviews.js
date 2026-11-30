const express=require('express');
const pool=require('./db');
const {asyncRoute,fail,integer,transaction}=require('../lib/http');
const {allow}=require('../middleware/auth');
function reviews(kind) {
  const router=express.Router();
  const target=(value)=>{
    if(kind==='media')return integer(value);
    if(typeof value!=='string'||!/^[a-zA-Z0-9]{22}$/.test(value))throw fail(400,'Invalid music ID.');
    return value;
  };
  router.post('/',asyncRoute(async(req,res)=>{
    const id=target(req.body.id);
    const join=kind==='media'?'JOIN usergivereview ur USING(r_id) JOIN users u USING(user_id)':'JOIN users u ON u.user_id=ram.user_id';
    res.json((await pool.query(`SELECT r.r_id AS id,r.description,r.rating,u.name,r.review_date FROM reviewrating r
      JOIN reviewabout${kind} ram USING(r_id) ${join} WHERE ram.${kind}_id=$1 ORDER BY r.review_date DESC,r.r_id DESC LIMIT 30`,[id])).rows);
  }));
  router.post('/add',allow('user'),asyncRoute(async(req,res)=>{
    const id=target(req.body[`${kind}_id`]),rating=Number(req.body.rating),description=String(req.body.description||'').trim();
    if(!Number.isFinite(rating)||rating<1||rating>10||!description||description.length>10000)throw fail(400,'Enter a review and rating from 1 to 10.');
    await transaction(pool,async client=>{
      if(kind==='media'){
        const media=await client.query('SELECT media_id FROM media WHERE media_id=$1 FOR UPDATE',[id]);
        if(!media.rows.length)throw fail(404,'Media not found.');
      }
      const {rows}=await client.query('INSERT INTO reviewrating(description,rating,review_for) VALUES($1,$2,$3) RETURNING r_id',[description,rating,kind.toUpperCase()]);
      const reviewId=rows[0].r_id;
      if(kind==='media'){
        await client.query('INSERT INTO usergivereview(user_id,r_id) VALUES($1,$2)',[req.auth.id,reviewId]);
        await client.query('INSERT INTO reviewaboutmedia(media_id,r_id) VALUES($1,$2)',[id,reviewId]);
        await client.query('UPDATE media SET rating=(rating*rating_count+$1)/(rating_count+1),rating_count=rating_count+1 WHERE media_id=$2',[rating,id]);
      }else await client.query('INSERT INTO reviewaboutmusic(music_id,r_id,user_id) VALUES($1,$2,$3)',[id,reviewId,req.auth.id]);
    });
    res.sendStatus(201);
  }));
  return router;
}
module.exports={media:reviews('media'),music:reviews('music')};
