const router=require('express').Router();
const pool=require('./db');
const {asyncRoute,fail,integer,transaction}=require('../lib/http');
router.post('/mymedia',asyncRoute(async(req,res)=>res.json((await pool.query(`SELECT m.*,c.name AS company_name FROM media m JOIN companyhasmedia ch USING(media_id) JOIN company c USING(com_id) WHERE ch.com_id=$1 ORDER BY m.release_date DESC`,[req.auth.id])).rows)));
router.get('/mediaform/roles',asyncRoute(async(req,res)=>res.json((await pool.query('SELECT * FROM role ORDER BY name')).rows)));
router.post('/mediaform/addmedia',asyncRoute(async(req,res)=>{
  const {title,description,type,selectedGenres,trailer,duration,releaseDate,episode,roles,imageUrl}=req.body;
  if(typeof title!=='string'||!title.trim()||title.length>300||typeof description!=='string'||!description.trim()||description.length>20000)throw fail(400,'Enter a title and description.');
  if(!['MOVIE','TV_SHOW','DOCUMENTARY','ANIME'].includes(type))throw fail(400,'Choose a valid media type.');
  if(!Array.isArray(selectedGenres)||!selectedGenres.length||selectedGenres.length>20||!selectedGenres.every(g=>typeof g==='string'&&/^[A-Z -]{2,30}$/.test(g)))throw fail(400,'Choose at least one genre.');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(releaseDate||'')||!Number.isFinite(Date.parse(releaseDate)))throw fail(400,'Enter a release date.');
  if(!Array.isArray(roles)||roles.length>100)throw fail(400,'Choose valid performers.');
  const roleIds=[...new Set(roles.map(r=>integer(r.role_id)))];
  const episodes=episode==null||episode===''?null:integer(episode,'Episode count');
  if(typeof imageUrl!=='string'||!/^https:\/\//.test(imageUrl))throw fail(400,'Upload a poster first.');
  const id=await transaction(pool,async client=>{
    const {rows}=await client.query(`INSERT INTO media(title,description,type,genre,trailer,poster,duration,release_date,episode)
      VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING media_id`,[title.trim(),description.trim(),type,selectedGenres.join(', '),trailer||'',imageUrl,String(duration||''),releaseDate,episodes]);
    const id=rows[0].media_id;
    for(const roleId of roleIds)await client.query('INSERT INTO mediahasrole(role_id,media_id) VALUES($1,$2)',[roleId,id]);
    await client.query('INSERT INTO companyhasmedia(com_id,media_id) VALUES($1,$2)',[req.auth.id,id]);
    return id;
  });
  res.status(201).json({message:'Media published.',media_id:id});
}));
router.post('/addNews',asyncRoute(async(req,res)=>{
  const mediaId=integer(req.body.mediaID),topic=String(req.body.topic||'').trim(),description=String(req.body.description||'').trim();
  if(!topic||topic.length>300||!description||description.length>20000)throw fail(400,'Enter a headline and description.');
  await transaction(pool,async client=>{
    const own=await client.query('SELECT 1 FROM companyhasmedia WHERE com_id=$1 AND media_id=$2',[req.auth.id,mediaId]);
    if(!own.rows.length)throw fail(403,'You can publish news only for your own media.');
    const {rows}=await client.query('INSERT INTO newsandupdates(headline,description) VALUES($1,$2) RETURNING news_id',[topic,description]);
    await client.query('INSERT INTO companygivenews(news_id,com_id) VALUES($1,$2)',[rows[0].news_id,req.auth.id]);
    await client.query('INSERT INTO newstomedia(news_id,media_id) VALUES($1,$2)',[rows[0].news_id,mediaId]);
  });
  res.sendStatus(201);
}));
module.exports=router;
