const fs=require('node:fs');
const path=require('node:path');
const pool=require('../routes/db');
async function main(){
  if(!process.env.DATABASE_URL)throw new Error('Set DATABASE_URL in backend/.env first.');
  await pool.query(fs.readFileSync(path.join(__dirname,'../../supabase/schema.sql'),'utf8'));
  console.log('PostgreSQL schema installed.');
  const {getSupabase}=require('../DB/supabase');
  const client=getSupabase();
  const bucket=process.env.SUPABASE_STORAGE_BUCKET||'mediaverse';
  const options={public:true,fileSizeLimit:2097152,allowedMimeTypes:['image/jpeg','image/png','image/webp','image/gif']};
  const {data,error}=await client.storage.getBucket(bucket);
  if(error && !['404','400'].includes(String(error.statusCode)))throw new Error('Could not inspect storage. Check Supabase URL and service role key.');
  const result=data?await client.storage.updateBucket(bucket,options):await client.storage.createBucket(bucket,options);
  if(result.error)throw new Error('Could not create/update the storage bucket. Run supabase/storage.sql in the SQL Editor.');
  console.log('Supabase image bucket ready.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>pool.end());
