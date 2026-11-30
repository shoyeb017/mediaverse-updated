const readline=require('node:readline/promises');
const {Writable}=require('node:stream');
const pool=require('../routes/db');
const {passwordForStorage}=require('../lib/password');
const {transaction}=require('../lib/http');
const config={admin:['admin','admin_id'],user:['users','user_id'],company:['company','com_id']};
async function main(){
  if(!process.env.DATABASE_URL)throw new Error('Set DATABASE_URL in backend/.env first.');
  const args=process.argv.slice(2);
  const option=(key)=>args[args.indexOf(key)+1];
  const role=args.includes('--role')?option('--role'):'admin';
  if(!config[role])throw new Error('Role must be admin, user, or company.');
  let muted=false;
  const output=new Writable({write(chunk,encoding,callback){if(!muted)process.stdout.write(chunk,encoding);callback();}});
  const prompt=readline.createInterface({input:process.stdin,output,terminal:Boolean(process.stdin.isTTY)});
  let username,password;
  try{
    username=(args.includes('--username')?option('--username'):await prompt.question(`${role} username: `)).trim();
    if(!/^[a-zA-Z0-9_]{3,40}$/.test(username))throw new Error('Username needs 3–40 letters, numbers, or underscores.');
    process.stdout.write('New password (minimum 4 characters): ');muted=true;
    password=await prompt.question('');
    muted=false;process.stdout.write('\n');
  }finally{muted=false;prompt.close();}
  if(password.length<4 || password.length>128)throw new Error('Password must contain 4–128 characters.');
  const storedPassword=passwordForStorage(password);
  const [table,column]=config[role];
  await transaction(pool,async client=>{
    let account=(await client.query(`SELECT ${column} AS id,user_name FROM ${table} WHERE LOWER(user_name)=LOWER($1)`,[username])).rows[0];
    if(!account)account=(await client.query(`INSERT INTO ${table}(user_name,name) VALUES($1,$1) RETURNING ${column} AS id,user_name`,[username])).rows[0];
    if(role==='user')await client.query("INSERT INTO preferredgenre(user_id,genres) VALUES($1,'ACTION,DRAMA') ON CONFLICT DO NOTHING",[account.id]);
    await client.query(`INSERT INTO login(user_name,password,role,id) VALUES($1,$2,$3,$4)
      ON CONFLICT(role,id) DO UPDATE SET password=EXCLUDED.password,user_name=EXCLUDED.user_name`,[account.user_name,storedPassword,role.toUpperCase(),account.id]);
    await client.query('DELETE FROM app_sessions WHERE login_id IN(SELECT login_id FROM login WHERE role=$1 AND id=$2)',[role.toUpperCase(),account.id]);
  });
  console.log(`${role} account ${username} is ready. Sign in through the app.`);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>pool.end());
