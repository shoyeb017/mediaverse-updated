const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../../..');
const {PGlite}=require(path.join(root,'backend/node_modules/@electric-sql/pglite'));
const {passwordForStorage}=require(path.join(root,'backend/lib/password'));
(async()=>{
  const db=new PGlite();await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;');
  await db.exec(fs.readFileSync(path.join(root,'supabase/schema.sql'),'utf8'));
  await db.exec(fs.readFileSync(path.join(root,'supabase/seed.sql'),'utf8'));
  const password=await passwordForStorage('Browser-test-123');
  for(const [role,table,column,name]of [['user','users','user_id','qa_user'],['company','company','com_id','qa_company'],['admin','admin','admin_id','qa_admin']]){
    const {rows}=await db.query(`INSERT INTO ${table}(user_name,name,email) VALUES($1,$1,$2) RETURNING ${column} AS id`,[name,name+'@example.com']);
    await db.query('INSERT INTO login(user_name,password,role,id) VALUES($1,$2,$3,$4)',[name,password,role.toUpperCase(),rows[0].id]);
    if(role==='user'){
      await db.query("INSERT INTO preferredgenre(user_id,genres) VALUES($1,'ACTION')",[rows[0].id]);
      await db.query('INSERT INTO preferenceforrole(user_id,role_id) VALUES($1,1)',[rows[0].id]);
      await db.query("INSERT INTO userwatchandfavorite(user_id,media_id,favorite,status) VALUES($1,1,'Y','PLAN_TO_WATCH'),($1,2,'N','WATCHED')",[rows[0].id]);
    }
    if(role==='company'){
 await db.query('INSERT INTO companyhasmedia(com_id,media_id) VALUES($1,1)',[rows[0].id]);
 await db.query("INSERT INTO collaborate(pro_id,com_id,mer_id,description,c_status) VALUES(101,$1,1235,'Layout check','WAITING')",[rows[0].id]);
 await db.query("INSERT INTO activity_log(user_id,com_id,action_type,media_id) SELECT user_id,$1,'WATCHLIST',1 FROM users WHERE user_name='qa_user'",[rows[0].id]);
 }
 if(role==='user'){
 await db.query('INSERT INTO userordersproduct(user_id,pro_id,order_quantity,unit_price) VALUES($1,101,1,10)',[rows[0].id]);
 await db.query("INSERT INTO discussion(dis_id,topic,description) VALUES(9999,'Responsive discussion','Longer description for responsive layout testing.')");
 await db.query('INSERT INTO userstartdiscussion(dis_id,user_id) VALUES(9999,$1)',[rows[0].id]);
 await db.query('INSERT INTO discussionaboutmedia(dis_id,media_id) VALUES(9999,1)');
 }
  }
  const adapter={query:(...a)=>db.query(...a),connect:async()=>({query:(...a)=>db.query(...a),release(){}}),on(){}};
  const dbPath=require.resolve(path.join(root,'backend/routes/db'));
  require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:adapter};
  process.env.FRONTEND_URL='http://127.0.0.1:5300';
  const api=require(path.join(root,'backend/index'));
  const express=require(path.join(root,'backend/node_modules/express'));
  const app=express();app.use('/api',api);app.use(express.static(path.join(root,'frontend/dist')));
  app.get('*',(req,res)=>res.sendFile(path.join(root,'frontend/dist/index.html')));
  const server=app.listen(5300,'127.0.0.1',()=>console.log('QA server ready on 5300'));
  process.on('SIGINT',()=>server.close(async()=>{await db.close();process.exit();}));
})().catch(e=>{console.error(e.message);process.exit(1);});
