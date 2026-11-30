const router = require('express').Router();
const pool = require('./db');
const { asyncRoute, fail, integer, transaction, upper } = require('../lib/http');
const { allow } = require('../middleware/auth');
const product = (row) => upper({ ...row, price: Number(row.price) });
async function products(query, values = []) { return (await pool.query(query, values)).rows.map(product); }

router.get('/products', asyncRoute(async (req,res) => res.json(await products('SELECT * FROM products ORDER BY pro_id'))));
router.post('/products/details', asyncRoute(async (req,res) => {
  const rows = await products('SELECT * FROM products WHERE pro_id=$1',[integer(req.body.id)]);
  if (!rows.length) throw fail(404,'Product not found.');
  res.json(rows[0]);
}));
router.post('/media/products', asyncRoute(async (req,res) => res.json(await products(`SELECT p.* FROM products p JOIN productbasedonmedia pm USING(pro_id) WHERE pm.media_id=$1`,[integer(req.body.media_id)]))));
router.post('/products/review', asyncRoute(async (req,res) => res.json((await pool.query(`SELECT r.*,u.name FROM reviewrating r JOIN reviewaboutproduct rp USING(r_id) JOIN usergivereview ur USING(r_id) JOIN users u USING(user_id) WHERE rp.pro_id=$1 ORDER BY r.review_date DESC`,[integer(req.body.id)])).rows)));
router.post('/products/review/add',allow('user'),asyncRoute(async (req,res) => {
  const id=integer(req.body.product_id), rating=Number(req.body.rating), description=String(req.body.description || '').trim();
  if (!description || description.length>10000 || !Number.isFinite(rating) || rating<1 || rating>10) throw fail(400,'Enter a review and a rating from 1 to 10.');
  await transaction(pool,async client=>{
    const locked=await client.query('SELECT * FROM products WHERE pro_id=$1 FOR UPDATE',[id]);
    if (!locked.rows.length) throw fail(404,'Product not found.');
    const {rows}=await client.query("INSERT INTO reviewrating(description,rating,review_for) VALUES($1,$2,'PRODUCT') RETURNING r_id",[description,rating]);
    await client.query('INSERT INTO usergivereview(user_id,r_id) VALUES($1,$2)',[req.auth.id,rows[0].r_id]);
    await client.query('INSERT INTO reviewaboutproduct(pro_id,r_id) VALUES($1,$2)',[id,rows[0].r_id]);
    await client.query('UPDATE products SET rating=(rating*rating_count+$1)/(rating_count+1),rating_count=rating_count+1 WHERE pro_id=$2',[rating,id]);
  });
  res.sendStatus(201);
}));
router.post('/user/product/checkqty',allow('user'),asyncRoute(async (req,res)=>res.json(await products('SELECT pro_id,quantity FROM products WHERE pro_id=$1',[integer(req.body.PRO_ID)]))));
router.post('/user/order/confirm',allow('user'),asyncRoute(async (req,res)=>{
  const items=req.body.items;
  if (!Array.isArray(items) || !items.length || items.length>100) throw fail(400,'Your cart must contain 1–100 items.');
  const quantities=new Map();
  for (const item of items) {
    const id=integer(item.PRO_ID), qty=integer(item.quantity,'Quantity');
    quantities.set(id,(quantities.get(id)||0)+qty);
    if (quantities.get(id)>10000) throw fail(400,'Quantity is too large.');
  }
  const order=await transaction(pool,async client=>{
    // Server prices, stock, and timestamps are authoritative. Never trust cart prices.
    const time=(await client.query("SELECT CURRENT_DATE AS date, date_trunc('second',LOCALTIMESTAMP)::time AS time")).rows[0];
    for(const [id,qty] of [...quantities].sort((a,b)=>a[0]-b[0])) {
      const {rows}=await client.query('SELECT * FROM products WHERE pro_id=$1 FOR UPDATE',[id]);
      if (!rows.length) throw fail(404,'A product in your cart no longer exists.');
      if(rows[0].quantity<qty) throw fail(409,`Not enough stock for ${rows[0].name}.`);
      await client.query('UPDATE products SET quantity=quantity-$1 WHERE pro_id=$2',[qty,id]);
      await client.query(`INSERT INTO userordersproduct(user_id,pro_id,order_quantity,unit_price,order_date,order_time)
        VALUES($1,$2,$3,$4,$5,$6)`,[req.auth.id,id,qty,rows[0].price,time.date,time.time]);
    }
    return time;
  });
  res.status(201).json({message:'Order confirmed.',...order});
}));
router.post('/user/orderlist',allow('user'),asyncRoute(async(req,res)=>res.json((await pool.query("SELECT TO_CHAR(order_date,'YYYY-MM-DD') AS order_date,order_time,user_id,order_details,delivery_status,total_price FROM user_order_list WHERE user_id=$1 ORDER BY order_date DESC,order_time DESC",[req.auth.id])).rows.map(upper))));
router.post('/merchandiser/orderlist/products',allow('user'),asyncRoute(async(req,res)=>{
  const ids=Array.isArray(req.body.productIds)?req.body.productIds.slice(0,100).map(id=>integer(id)):[];
  res.json(await products('SELECT * FROM products WHERE pro_id=ANY($1::int[])',[ids]));
}));
router.post('/merchandiser/order/user/details',allow('user'),asyncRoute(async(req,res)=>{
  const row=(await pool.query('SELECT name,email,phone,full_address,city,street,house FROM users WHERE user_id=$1',[req.auth.id])).rows[0];
  res.json(row?upper(row):{});
}));
router.post('/order/delete',allow('user'),asyncRoute(async(req,res)=>{
  if(!/^\d{4}-\d{2}-\d{2}$/.test(req.body.order_date||'') || !/^\d{2}:\d{2}:\d{2}/.test(req.body.order_time||'')) throw fail(400,'Invalid order date or time.');
  await transaction(pool,async client=>{
    const {rows}=await client.query(`SELECT * FROM userordersproduct WHERE user_id=$1 AND order_date=$2 AND order_time=$3 AND delivery_status='PENDING' FOR UPDATE`,[req.auth.id,req.body.order_date,req.body.order_time]);
    if(!rows.length) throw fail(409,'This order cannot be cancelled.');
    for(const item of rows) await client.query('UPDATE products SET quantity=quantity+$1 WHERE pro_id=$2',[item.order_quantity,item.pro_id]);
    await client.query("UPDATE userordersproduct SET delivery_status='CANCELLED' WHERE order_id=ANY($1::int[])",[rows.map(r=>r.order_id)]);
  });
  res.json({message:'Order cancelled.'});
}));
router.get('/merchlist',allow('admin'),asyncRoute(async(req,res)=>res.json((await pool.query('SELECT * FROM merchandiser ORDER BY name')).rows.map(upper))));
router.post('/companydetailspage/advertisement',asyncRoute(async(req,res)=>res.json(await products(`SELECT DISTINCT p.* FROM products p JOIN collaborate c USING(pro_id) WHERE c.com_id=$1 AND c.c_status='ACCEPTED'`,[integer(req.body.com_id)]))));

const collaborationList=async(comId,status)=> (await pool.query(`SELECT m.mer_id,m.name AS mer_name,m.description, c.c_status,COUNT(DISTINCT c.pro_id)::int AS product_count,$1::int AS com_id
  FROM collaborate c JOIN merchandiser m USING(mer_id) WHERE c.com_id=$1 AND ${status}
  GROUP BY m.mer_id,m.name,m.description,c.c_status`,[comId])).rows.map(upper);
router.post('/company/collaborate/show',allow('company'),asyncRoute(async(req,res)=>res.json(await collaborationList(req.auth.id,"c.c_status='WAITING'"))));
router.post('/company/collaborate/status',allow('company'),asyncRoute(async(req,res)=>res.json(await collaborationList(req.auth.id,"c.c_status<>'WAITING'"))));
router.post('/company/collaborate/update',allow('company'),asyncRoute(async(req,res)=>{
  if(!['ACCEPTED','REJECTED'].includes(req.body.status)) throw fail(400,'Invalid collaboration status.');
  await pool.query('UPDATE collaborate SET c_status=$1 WHERE com_id=$2 AND mer_id=$3',[req.body.status,req.auth.id,integer(req.body.mer_id)]);
  res.json({message:'Collaboration updated.'});
}));
router.post('/company/collaborate/details',allow('company'),asyncRoute(async(req,res)=>{
  const id=integer(req.body.mer_id);
  const row=(await pool.query(`SELECT m.* FROM merchandiser m WHERE mer_id=$1 AND EXISTS(SELECT 1 FROM collaborate c WHERE c.mer_id=m.mer_id AND c.com_id=$2)`,[id,req.auth.id])).rows[0];
  if(!row) throw fail(404,'Collaboration not found.');
  res.json({MER_NAME:row.name,DESCRIPTION:row.description,PRODUCTS:await products('SELECT p.* FROM products p JOIN collaborate c USING(pro_id) WHERE c.com_id=$1 AND c.mer_id=$2',[req.auth.id,id])});
}));
router.post('/collaborate/delete',allow('company'),asyncRoute(async(req,res)=>{
  await pool.query('DELETE FROM collaborate WHERE com_id=$1 AND mer_id=$2',[req.auth.id,integer(req.body.mer_id)]);
  res.status(201).json({message:'Collaboration removed.'});
}));
module.exports=router;
