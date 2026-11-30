const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const {passwordForStorage,verifyPassword}=require('../lib/password');
let decodeImage;
let db,server,base,user,company,admin;
const uploaded=[];
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl1sAAAAASUVORK5CYII=';
async function request(route,{token,body,method,...options}={}){
  const response=await fetch(base+route,{
    method:method||(body?'POST':'GET'),
    headers:{...(token?{Authorization:`Bearer ${token}`} : {}),...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{}),...options,
  });
  const text=await response.text();let data;
  try{data=JSON.parse(text);}catch{data=text;}
  return {status:response.status,data};
}
before(async()=>{
  db=new PGlite();
  await db.exec('CREATE ROLE anon;CREATE ROLE authenticated;');
  await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/schema.sql'),'utf8'));
  await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/seed.sql'),'utf8'));
  const adapter={query:(...args)=>db.query(...args),connect:async()=>({query:(...args)=>db.query(...args),release(){}}),on(){}};
  require.cache[require.resolve('../routes/db')]={id:require.resolve('../routes/db'),filename:require.resolve('../routes/db'),loaded:true,exports:adapter};
  require('../DB/supabase');
  require.cache[require.resolve('../DB/supabase')].exports={getSupabase:()=>({storage:{from:bucket=>({
    upload:async(p,buffer,options)=>{uploaded.push({bucket,path:p,buffer,options});return {error:null};},
    getPublicUrl:p=>({data:{publicUrl:`https://example.supabase.co/storage/v1/object/public/${bucket}/${p}`}}),
    remove:async()=>({error:null}),
  })}})};
  ({decodeImage}=require('../lib/storage'));
  const app=require('../index');
  server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));base=`http://127.0.0.1:${server.address().port}`;
  const password=await passwordForStorage('Test-password-123');
  for(const [role,table,column,username]of [['admin','admin','admin_id','test_admin'],['company','company','com_id','test_company']]){
    const {rows}=await db.query(`INSERT INTO ${table}(user_name,name) VALUES($1,$1) RETURNING ${column} AS id`,[username]);
    await db.query('INSERT INTO login(user_name,password,role,id) VALUES($1,$2,$3,$4)',[username,password,role.toUpperCase(),rows[0].id]);
  }
  const registration=await request('/registration/user',{body:{username:'test_user',password:'Test-password-123',name:'Test User',email:'test@example.com',dob:'2000-01-01',genres:['ACTION'],city:'Dhaka',street:'Test',house:'1',phone:'01700000000'}});
  assert.equal(registration.status,201,JSON.stringify(registration));
  user=(await request('/login/user',{body:{username:'test_user',password:'Test-password-123'}})).data;
  company=(await request('/login/company',{body:{username:'test_company',password:'Test-password-123'}})).data;
  admin=(await request('/login/admin',{body:{username:'test_admin',password:'Test-password-123'}})).data;
  assert.ok(user.token && company.token && admin.token,'All account roles can sign in.');
});
after(async()=>{if(server)await new Promise(resolve=>server.close(resolve));if(db)await db.close();});

test('original seed loads fully, preserves records, and can be imported twice',async()=>{
  const report=JSON.parse(fs.readFileSync(path.join(__dirname,'../../supabase/seed-report.json'),'utf8'));
  for(const table of ['media','role','products','discussion','reviewrating']){
    const count=(await db.query(`SELECT COUNT(*)::int AS n FROM ${table}`)).rows[0].n;
    assert.equal(count,report.counts[table],table);
  }
  await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/seed.sql'),'utf8'));
  assert.equal((await db.query('SELECT COUNT(*)::int AS n FROM media')).rows[0].n,109);
  const demo=(await db.query("SELECT COUNT(*)::int AS n FROM login WHERE role='USER' AND password='1234'")).rows[0].n;
  assert.equal(demo,11);
});
test('temporary demo mode stores actual passwords without returning them from login',async()=>{
  const row=(await db.query("SELECT password FROM login WHERE user_name='test_user'")).rows[0];
  assert.equal(row.password,'Test-password-123');
  assert.ok(await verifyPassword('Test-password-123',row.password));
  assert.equal(await verifyPassword('wrong',row.password),false);
  assert.equal(user.password,undefined);
  assert.equal((await request('/login/user',{body:{username:'test_user',password:'wrong'}})).status,401);
});
test('all imported dummy users can sign in with 1234',async()=>{
  const {demoAccounts}=JSON.parse(fs.readFileSync(path.join(__dirname,'../../supabase/seed-report.json'),'utf8'));
  for(const username of demoAccounts.usernames){
    const result=await request('/login/user',{body:{username,password:'1234'}});
    assert.equal(result.status,200,username);assert.ok(result.data.token);assert.equal(result.data.password,undefined);
    assert.equal((await request('/auth/logout',{token:result.data.token,method:'POST'})).status,204);
  }
});
test('four-character passwords are accepted while shorter passwords are rejected',async()=>{
  const body={username:'short_password_user',password:'1234',name:'Demo User',email:'demo@example.com',dob:'2000-01-01',genres:[]};
  assert.equal((await request('/registration/user',{body:{...body,password:'123'}})).status,400);
  assert.equal((await request('/registration/user',{body})).status,201);
  assert.equal((await db.query('SELECT password FROM login WHERE user_name=$1',[body.username])).rows[0].password,'1234');
  assert.equal((await request('/login/user',{body:{username:body.username,password:'1234'}})).status,200);
});
test('previously hashed accounts keep working and convert to plaintext after successful login',async()=>{
  const salt='0123456789abcdef0123456789abcdef';
  const hash=require('node:crypto').scryptSync('Previous-password',salt,64).toString('hex');
  const stored=`scrypt:${salt}:${hash}`;
  const {rows}=await db.query("INSERT INTO users(user_name,name) VALUES('legacy_login','Legacy User') RETURNING user_id");
  await db.query("INSERT INTO login(user_name,password,role,id) VALUES('legacy_login',$1,'USER',$2)",[stored,rows[0].user_id]);
  assert.equal((await request('/login/user',{body:{username:'legacy_login',password:'wrong'}})).status,401);
  assert.equal((await db.query("SELECT password FROM login WHERE user_name='legacy_login'")).rows[0].password,stored);
  const result=await request('/login/user',{body:{username:'legacy_login',password:'Previous-password'}});
  assert.equal(result.status,200);assert.equal(result.data.password,undefined);
  assert.equal((await db.query("SELECT password FROM login WHERE user_name='legacy_login'")).rows[0].password,'Previous-password');
  await request('/auth/logout',{token:result.data.token,method:'POST'});
});
test('demo password reset preserves other accounts and invalidates only demo sessions',async()=>{
  const dummy=await request('/login/user',{body:{username:'Siifu',password:'1234'}});
  await db.query("UPDATE login SET password='changed' WHERE user_name='Siifu' AND role='USER'");
  await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/demo-passwords.sql'),'utf8'));
  await db.exec(fs.readFileSync(path.join(__dirname,'../../supabase/demo-passwords.sql'),'utf8'));
  assert.equal((await request('/auth/me',{token:dummy.data.token})).status,401);
  assert.equal((await request('/auth/me',{token:user.token})).status,200);
  for(const username of ['test_user','test_company','test_admin'])assert.equal((await db.query('SELECT password FROM login WHERE user_name=$1',[username])).rows[0].password,'Test-password-123');
  assert.equal((await request('/login/user',{body:{username:'Siifu',password:'1234'}})).status,200);
});
test('sessions enforce identity and account roles',async()=>{
  assert.equal((await request('/health')).status,200);
  assert.equal((await request('/media')).status,401);
  assert.equal((await request('/admin/list/userlist',{token:user.token})).status,403);
  assert.equal((await request('/company/dashboard',{token:user.token})).status,403);
  const profile=await request('/user/profile',{token:user.token,body:{user_id:1234}});
  assert.equal(profile.status,200);assert.equal(profile.data.user_name,'test_user');
  const me=await request('/auth/me',{token:company.token});assert.equal(me.data.userType,'company');
  assert.equal((await request('/company/profile',{token:company.token,body:{userid:1}})).status,200);
  assert.equal((await request('/admin/profile',{token:admin.token,body:{user_id:1}})).status,200);
  const empty=await request('/company/discussion',{token:company.token,body:{}});
  assert.equal(empty.status,200);assert.deepEqual(empty.data,[]);
});
test('media discovery, details, search, companies, music and statistics work with seeded PostgreSQL data',async()=>{
  const cases=[
    ['/media',null],['/media/page',{id:1}],['/media/review',{id:1}],
    ['/media/search',{searchTerm:'',selectedGenres:['ACTION'],selectedMediaType:'MOVIE'}],
    ['/media/search/genre',{searchTerm:'',selectedGenres:['DRAMA']}],
    ['/media/search/browse/genre',{genre:'action'}],['/media/search/browse/popular',{}],
    ['/media/search/browse/new',{}],['/media/search/browse/alphabetical',{}],
    ['/user/common/media/featured',null],['/user/common/media/foryou',{}],
    ['/user/common/media/favRole',{user_id:1234}],['/user/common/media/rolemedia',{role_ids:[1]}],
    ['/user/common/home/news',null],['/user/companies',null],['/user/companies/page',{companyID:1}],
    ['/user/companies/medias',{com_id:1}],['/user/music/trending/songs',null],['/user/music/moststm',null],
    ['/user/music/newrelease',null],['/user/music/page',{music_id:'7qiZfU4dY1lWllzX7mPBI3'}],
    ['/user/music/review',{id:'7qiZfU4dY1lWllzX7mPBI3'}],['/products',null],['/products/details',{id:101}],
    ['/products/review',{id:101}],['/media/products',{media_id:1}],['/user/orderlist',{}],
    ['/companydetailspage/advertisement',{com_id:1}],
  ];
  for(const [route,body]of cases){
    const response=await request(route,{token:user.token,...(body===null?{}:{body})});
    assert.equal(response.status,200,`${route}: ${response.status} ${JSON.stringify(response.data)}`);
  }
  for(const route of ['user-stats','media-stats','genre-stats','type-stats','role-stats'])assert.equal((await request('/admin/'+route,{token:admin.token,body:{}})).status,200,route);
});
test('SQL injection in a genre remains a value and cannot alter the query',async()=>{
  const result=await request('/media/search',{token:user.token,body:{searchTerm:'',selectedGenres:["ACTION' OR 1=1 --"],selectedMediaType:'MOVIE'}});
  assert.equal(result.status,200);assert.deepEqual(result.data,[]);
});
test('watch status and favorites can be changed independently',async()=>{
  const send=(route,body)=>request('/user/list/media/'+route,{token:user.token,body:{media_id:1,...body}});
  assert.equal((await send('mylist/add',{status:'WATCHED'})).status,200);
  assert.equal((await send('favorite',{is_favorite:true})).status,200);
  assert.equal((await send('watched/delete',{})).status,200);
  assert.equal((await send('favorite/status',{})).status,200);
  assert.equal((await send('favorite/delete',{})).status,200);
  assert.equal((await send('favorite/status',{})).status,404);
});
test('media and music reviews write related records atomically',async()=>{
  const before=(await db.query('SELECT rating_count FROM media WHERE media_id=1')).rows[0].rating_count;
  const result=await request('/media/review/add',{token:user.token,body:{media_id:1,rating:8,description:'A test review'}});
  assert.equal(result.status,201);
  assert.equal((await db.query('SELECT rating_count FROM media WHERE media_id=1')).rows[0].rating_count,before+1);
  assert.equal((await request('/user/music/review/add',{token:user.token,body:{music_id:'7qiZfU4dY1lWllzX7mPBI3',rating:9,description:'Great track'}})).status,201);
  const reviews=await request('/user/music/review',{token:user.token,body:{id:'7qiZfU4dY1lWllzX7mPBI3'}});assert.equal(reviews.data.length,1);
  assert.equal((await request('/media/review/add',{token:user.token,body:{media_id:1,rating:99,description:'Invalid'}})).status,400);
});
test('discussions and replies persist, and reply counts come from the server',async()=>{
  const post=await request('/user/discussions/add',{token:user.token,body:{media_id:1,topic:'A test topic',description:'A test discussion'}});assert.equal(post.status,201);
  assert.equal((await request('/user/discussions/add/reply',{token:user.token,body:{discussion_id:post.data.id,description:'A reply',replyCount:9999}})).status,201);
  const replies=await request('/user/discussions/replies',{token:user.token,body:{discussion_id:post.data.id}});assert.equal(replies.data.length,1);
  assert.equal((await db.query('SELECT reply_count FROM discussion WHERE dis_id=$1',[post.data.id])).rows[0].reply_count,1);
});
test('company publishing, storage authorization, and media ownership are enforced',async()=>{
  const upload=await request('/uploads',{token:company.token,body:{folder:'media',image}});assert.equal(upload.status,201);assert.match(upload.data.url,/supabase/);
  assert.equal((await request('/uploads',{token:user.token,body:{folder:'media',image}})).status,403);
  assert.equal((await request('/uploads',{token:company.token,body:{folder:'roles',image}})).status,403);
  const add=await request('/company/mediaform/addmedia',{token:company.token,body:{title:'Test movie',description:'Test',type:'MOVIE',selectedGenres:['ACTION'],trailer:'https://example.com',duration:'1h',releaseDate:'2026-01-01',episode:1,roles:[],imageUrl:upload.data.url,com_id:1}});assert.equal(add.status,201);
  const movie=(await db.query("SELECT * FROM media WHERE title='Test movie'")).rows[0];
  assert.ok(movie.media_id>200,'Sequence advances past imported IDs.');
  const owner=(await db.query('SELECT com_id FROM companyhasmedia WHERE media_id=$1',[movie.media_id])).rows[0];assert.equal(owner.com_id,company.user_id);
  assert.equal((await request('/company/addNews',{token:company.token,body:{mediaID:1,topic:'Not owned',description:'Test'}})).status,403);
  assert.equal((await request('/company/addNews',{token:company.token,body:{mediaID:movie.media_id,topic:'Owned media news',description:'Test'}})).status,201);
  assert.equal((await request('/company/dashboard',{token:company.token})).status,200);
  assert.equal(uploaded.length,1);
});
test('image validation rejects disguised files and oversized payloads',()=>{
  assert.equal(decodeImage(image).contentType,'image/png');
  assert.throws(()=>decodeImage('data:image/png;base64,aGVsbG8='),/does not match/);
  assert.throws(()=>decodeImage('data:image/svg+xml;base64,PHN2Zz4='),/Choose/);
  assert.throws(()=>decodeImage('data:image/png;base64,'+Buffer.alloc(2*1024*1024+1).toString('base64')),/2 MB/);
});
test('company registration uploads to Supabase and rolls back invalid images',async()=>{
  const account={username:'new_company',password:'Company-password-123',name:'New Company',email:'new@example.com',description:'Registered through the API',image};
  const registration=await request('/registration/company',{body:account});assert.equal(registration.status,201);
  const row=(await db.query('SELECT img FROM company WHERE com_id=$1',[registration.data.userId])).rows[0];assert.match(row.img,/supabase/);
  const login=await request('/login/company',{body:{username:account.username,password:account.password}});assert.equal(login.status,200);
  const failed=await request('/registration/company',{body:{...account,username:'invalid_company',image:'data:image/png;base64,aGVsbG8='}});assert.equal(failed.status,400);
  assert.equal((await db.query("SELECT COUNT(*)::int AS n FROM company WHERE user_name='invalid_company'")).rows[0].n,0);
});
test('collaborations can be accepted and removed only by their company',async()=>{
  await db.query("INSERT INTO collaborate(pro_id,com_id,mer_id,c_status) VALUES(101,$1,1235,'WAITING')",[company.user_id]);
  const send=(route,body={})=>request(route,{token:company.token,body});
  const waiting=await send('/company/collaborate/show');assert.equal(waiting.status,200);assert.equal(waiting.data.length,1);
  assert.equal((await send('/company/collaborate/update',{mer_id:1235,status:'ACCEPTED',com_id:1})).status,200);
  const detail=await send('/company/collaborate/details',{mer_id:1235});assert.equal(detail.status,200);assert.equal(detail.data.PRODUCTS[0].PRO_ID,101);
  const ad=await request('/companydetailspage/advertisement',{token:user.token,body:{com_id:company.user_id}});assert.equal(ad.data.length,1);
  assert.equal((await send('/collaborate/delete',{mer_id:1235})).status,201);
  assert.deepEqual((await send('/company/collaborate/status')).data,[]);
});
test('Supabase browser roles cannot read private tables or views directly',async()=>{
  await db.exec('SET ROLE anon');
  try{
    await assert.rejects(()=>db.query('SELECT * FROM login'),/permission denied/);
    await assert.rejects(()=>db.query('SELECT * FROM media_view'),/permission denied/);
  }finally{await db.exec('RESET ROLE');}
});
test('checkout uses database prices, rolls back insufficient stock, and cancellation restores stock once',async()=>{
  const before=(await db.query('SELECT * FROM products WHERE pro_id=101')).rows[0];
  const order=await request('/user/order/confirm',{token:user.token,body:{items:[{PRO_ID:101,quantity:1,PRICE:0}]}});assert.equal(order.status,201);
  const stored=(await db.query('SELECT * FROM userordersproduct WHERE user_id=$1',[user.user_id])).rows[0];assert.equal(Number(stored.unit_price),Number(before.price));
  const failed=await request('/user/order/confirm',{token:user.token,body:{items:[{PRO_ID:101,quantity:10000}]}});assert.equal(failed.status,409);
  assert.equal((await db.query('SELECT quantity FROM products WHERE pro_id=101')).rows[0].quantity,before.quantity-1);
  const list=await request('/user/orderlist',{token:user.token,body:{}});assert.equal(list.status,200);const row=list.data[0];
  const cancel={order_date:row.ORDER_DATE,order_time:row.ORDER_TIME};
  assert.equal((await request('/order/delete',{token:user.token,body:cancel})).status,200);
  assert.equal((await request('/order/delete',{token:user.token,body:cancel})).status,409);
  assert.equal((await db.query('SELECT quantity FROM products WHERE pro_id=101')).rows[0].quantity,before.quantity);
});
test('logout revokes the session token',async()=>{
  const account=(await request('/login/user',{body:{username:'test_user',password:'Test-password-123'}})).data;
  assert.equal((await request('/auth/logout',{token:account.token,method:'POST'})).status,204);
  assert.equal((await request('/auth/me',{token:account.token})).status,401);
});
