const fs=require('node:fs');
const path=require('node:path');
const pool=require('../routes/db');
async function main(){
  if(!process.env.DATABASE_URL)throw new Error('Set DATABASE_URL in backend/.env first.');
  await pool.query(fs.readFileSync(path.join(__dirname,'../../supabase/seed.sql'),'utf8'));
  console.log('Original MediaVerse sample data imported. Existing rows were preserved.');
  console.log('Imported demo users can sign in with password 1234. Company/admin passwords can be assigned with account:password.');
}
main().catch(error=>{console.error('Seed import failed:',error.message);process.exitCode=1;}).finally(()=>pool.end());
