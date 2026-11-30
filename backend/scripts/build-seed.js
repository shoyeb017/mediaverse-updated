// Converts the repository's original inserts into a fresh PostgreSQL seed.
// No database connection, credentials, or Python runtime required.
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');

function stripComments(source) {
  let out='',quoted=false;
  for(let i=0;i<source.length;i++) {
    if(source[i]==="'") {
      out+=source[i];
      if(quoted && source[i+1]==="'") {out+=source[++i];continue;}
      quoted=!quoted;continue;
    }
    if(!quoted && source[i]==='-' && source[i+1]==='-') {while(i<source.length && source[i]!=='\n')i++;out+='\n';continue;}
    out+=source[i];
  }
  if(quoted) throw new Error('Unterminated string in original seed.');
  return out;
}
function splitValues(source) {
  const values=[];let start=0,depth=0,quoted=false;
  for(let i=0;i<source.length;i++) {
    if(source[i]==="'") {if(quoted && source[i+1]==="'"){i++;continue;}quoted=!quoted;}
    if(!quoted){if(source[i]==='(')depth++;if(source[i]===')')depth--;if(source[i]===',' && depth===0){values.push(source.slice(start,i).trim());start=i+1;}}
  }
  values.push(source.slice(start).trim());return values;
}
const decode=(value)=>/^NULL$/i.test(value)?null:/^-?\d+(\.\d+)?$/.test(value)?Number(value):value.startsWith("'")?value.slice(1,-1).replace(/''/g,"'"):value;
function inserts(source) {
  source=stripComments(source);
  const result=[];const re=/INSERT\s+INTO\s+(\w+)\s*\(([^)]+)\)\s*VALUES\s*\(/gi;
  for(let m;(m=re.exec(source));) {
    let end=re.lastIndex,depth=1,quoted=false;
    for(;end<source.length;end++) {
      const c=source[end];
      if(c==="'"){if(quoted&&source[end+1]==="'"){end++;continue;}quoted=!quoted;}
      if(!quoted && c==='(')depth++;
      // Count closing parentheses separately so commas inside TO_DATE stay intact.
      if(!quoted&&c===')'){depth--;if(depth===0)break;}
    }
    if(depth!==0)throw new Error(`Unterminated VALUES in ${m[1]}`);
    const columns=m[2].split(',').map(s=>s.trim().toLowerCase());
    const values=splitValues(source.slice(re.lastIndex,end));
    if(columns.length!==values.length)throw new Error(`Column count mismatch in ${m[1]}`);
    result.push({table:m[1].toLowerCase(),row:Object.fromEntries(columns.map((c,i)=>[c,decode(values[i])]))});
    re.lastIndex=end+1;
  }
  return result;
}
const keyColumns={users:['user_id'],admin:['admin_id'],company:['com_id'],merchandiser:['mer_id'],media:['media_id'],role:['role_id'],products:['pro_id'],discussion:['dis_id'],newsandupdates:['news_id'],reviewrating:['r_id'],preferredgenre:['user_id'],userwatchandfavorite:['user_id','media_id'],preferenceforrole:['user_id','role_id'],mediahasrole:['role_id','media_id'],companyhasmedia:['media_id','com_id'],userstartdiscussion:['dis_id'],discussionaboutmedia:['dis_id','media_id'],companygivenews:['news_id','com_id'],newstomedia:['media_id','news_id'],usergivereview:['r_id'],reviewaboutmedia:['r_id'],reviewaboutproduct:['r_id'],merchproduceprod:['mer_id','pro_id'],productbasedonmedia:['pro_id','media_id'],collaborate:['pro_id','com_id','mer_id']};
function build() {
  const sourceFiles=['backend/DB/sqla/data.sql','backend/DB/sqla/insert.sql'];
  const tables=Object.fromEntries(Object.keys(keyColumns).map(k=>[k,new Map()]));
  const report={sources:sourceFiles,duplicates:[],repairs:[],excluded:['Legacy LOGIN rows are not imported. Demo USER logins are generated with temporary plaintext password 1234.'],counts:{}};
  for(const file of sourceFiles) for(const {table,row} of inserts(fs.readFileSync(path.join(root,file),'utf8'))) {
    if(table==='login')continue;
    if(!tables[table])throw new Error('Unmapped source table: '+table);
    if(row.address){const address=row.address.match(/^address_type\((.*)\)$/i);if(!address)throw new Error('Invalid address');[row.city,row.street,row.house]=splitValues(address[1]).map(decode);delete row.address;}
    delete row.age;
    if(row.c_status==='PENDING')row.c_status='WAITING';
    const key=keyColumns[table].map(k=>row[k]).join(':');
    if(tables[table].has(key)){report.duplicates.push({table,key});continue;}
    tables[table].set(key,row);
  }
  // The source contains relationship records for a few absent entities. Preserve
  // those links using explicitly labelled placeholders rather than discarding them.
  const references={user_id:'users',com_id:'company',mer_id:'merchandiser',media_id:'media',role_id:'role',pro_id:'products',r_id:'reviewrating',dis_id:'discussion'};
  for(const [table,map] of Object.entries(tables))for(const row of map.values())for(const [column,value]of Object.entries(row)) {
    const target=references[column];if(!target||value==null||keyColumns[table].length===1&&keyColumns[table][0]===column)continue;
    if(!tables[target].has(String(value))) {
      let placeholder;
      if(target==='users')placeholder={user_id:value,user_name:`imported_user_${value}`,name:`Imported user ${value}`};
      if(target==='company')placeholder={com_id:value,user_name:`imported_company_${value}`,name:`Imported company ${value}`};
      if(target==='merchandiser')placeholder={mer_id:value,user_name:`imported_merch_${value}`,name:`Imported merchandiser ${value}`};
      if(target==='media')placeholder={media_id:value,title:`Imported media ${value}`,description:'Referenced by the original dataset; metadata can be updated in Supabase.',type:'MOVIE'};
      if(!placeholder)throw new Error(`Missing ${target} ${value} referenced by ${table}`);
      tables[target].set(String(value),placeholder);report.repairs.push({table:target,id:value,reason:`Missing entity referenced by ${table}`});
    }
  }
  const sqlValue=(value)=>value==null?'NULL':typeof value==='number'?String(value):/^TO_DATE\(/i.test(value)?value:"'"+String(value).replace(/'/g,"''")+"'";
  let output='-- Generated from the original MediaVerse dataset by backend/scripts/build-seed.js.\n-- Run AFTER schema.sql on a fresh project. See seed-report.json for repairs.\n-- Existing rows are preserved on re-import. Demo USER passwords are temporarily 1234.\nBEGIN;\n';
  for(const [table,rows]of Object.entries(tables)) {
    report.counts[table]=rows.size;output+=`\n-- ${table}: ${rows.size} records\n`;
    for(const row of rows.values()) output+=`INSERT INTO ${table} (${Object.keys(row).join(',')}) VALUES (${Object.values(row).map(sqlValue).join(',')}) ON CONFLICT DO NOTHING;\n`;
  }
  const demoUsers=[...tables.users.values()].map(row=>({id:row.user_id,username:row.user_name}));
  const demoValues=demoUsers.map(row=>`(${sqlValue(row.id)},${sqlValue(row.username)})`).join(',\n');
  const demoSelection=`SELECT u.user_id,u.user_name FROM users u\nJOIN (VALUES ${demoValues}) AS demo(user_id,user_name)\nON u.user_id=demo.user_id AND u.user_name=demo.user_name`;
  output+=`\n-- Temporary demo logins; re-import does not reset an existing password.\nINSERT INTO login(user_name,password,role,id)\nSELECT u.user_name,'1234','USER',u.user_id FROM (${demoSelection}) u\nON CONFLICT DO NOTHING;\n`;
  const demoMigration=`-- Temporary demo password reset. Only the original 11 imported USER accounts are targeted.\n-- No company, admin, or newly registered user accounts are reset.\nBEGIN;\nINSERT INTO login(user_name,password,role,id)\nSELECT u.user_name,'1234','USER',u.user_id FROM (${demoSelection}) u\nON CONFLICT(role,id) DO UPDATE SET user_name=EXCLUDED.user_name,password=EXCLUDED.password;\nDELETE FROM app_sessions WHERE login_id IN (\n SELECT l.login_id FROM login l JOIN (${demoSelection}) u ON l.id=u.user_id WHERE l.role='USER'\n);\nCOMMIT;\n`;
  fs.writeFileSync(path.join(root,'supabase/demo-passwords.sql'),demoMigration);
  report.counts.login=demoUsers.length;
  report.demoAccounts={role:'USER',password:'1234',usernames:demoUsers.map(row=>row.username)};
  output+=`\nINSERT INTO music_catalog(id,title,artists,album,release_date,duration,popularity,image) VALUES
('7qiZfU4dY1lWllzX7mPBI3','Shape of You','["Ed Sheeran"]','Divide','2017-03-03',234,90,'https://i.scdn.co/image/ab67616d0000b273ba5db46f4b838ef6027e6f96'),
('0tgVpDi06FyKpA1z0VMD4v','Perfect','["Ed Sheeran"]','Divide','2017-03-03',263,88,'https://i.scdn.co/image/ab67616d0000b273ba5db46f4b838ef6027e6f96'),
('0VjIjW4GlUZAMYd2vXMi3b','Blinding Lights','["The Weeknd"]','After Hours','2020-03-20',200,92,'https://i.scdn.co/image/ab67616d0000b273ef017e899c0547766997d874'),
('7qEHsqek33rTcFNT9PFqLf','Someone You Loved','["Lewis Capaldi"]','Divinely Uninspired to a Hellish Extent','2019-05-17',182,85,'https://i.scdn.co/image/ab67616d0000b273fc210c6da435ad94885cbf85')
ON CONFLICT DO NOTHING;\n`;
  for(const table of ['users','company','admin','merchandiser','media','role','products','discussion','newsandupdates','reviewrating']) {
    const column=keyColumns[table][0];output+=`SELECT setval(pg_get_serial_sequence('${table}','${column}'),COALESCE((SELECT MAX(${column}) FROM ${table}),1),(SELECT COUNT(*)>0 FROM ${table}));\n`;
  }
  output+='COMMIT;\n';
  fs.writeFileSync(path.join(root,'supabase/seed.sql'),output);
  fs.writeFileSync(path.join(root,'supabase/seed-report.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Seed generated:',JSON.stringify(report.counts),'Repairs:',report.repairs.length,'Duplicates:',report.duplicates.length);
  return report;
}
if(require.main===module)build();
module.exports={build,inserts,splitValues};
