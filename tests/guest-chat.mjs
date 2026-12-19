import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { guestRequest, githubPagesOrigin, supportRequest } from "../worker/support.mjs";

const db = new DatabaseSync(":memory:");
const read = file => readFileSync(new URL("../drizzle/"+file,import.meta.url),"utf8");
for (const {tag} of JSON.parse(read("meta/_journal.json")).entries) db.exec(read(tag+".sql"));
const env = {
  ELVORA_STAFF_EMAILS:"team@example.org",
  DB:{
    prepare(sql) {
      const stmt = db.prepare(sql);
      return {bind(...args) {
        return {
          first:()=>stmt.get(...args),
          all:()=>({results:stmt.all(...args)}),
          run:()=>({meta:stmt.run(...args)}),
          execute:()=>stmt.columns().length ? {results:stmt.all(...args)} : {meta:stmt.run(...args)}
        };
      }};
    },
    batch:items=>items.map(item=>item.execute())
  }
};
const site = "https://studio.example.org";
function visit(path,token,body,origin=githubPagesOrigin) {
  const headers = {origin,"content-type":"application/json"};
  if (token) headers["X-Elvora-Guest"]=token;
  return guestRequest(new Request(site+"/api/ospiti"+path,{
    method:body?"POST":"GET",headers,body:JSON.stringify(body)
  }),env);
}
const profile = {name:"Luna", email:"team@example.org"};
assert.equal((await visit("/sessione",null,profile,"https://other.example.org")).status,403);
assert.equal((await visit("/sessione",null,{...profile,email:"invalid"})).status,400);
const first = await visit("/sessione",null,profile);
assert.equal(first.headers.get("access-control-allow-origin"),githubPagesOrigin);
assert.equal(first.status,201);
const a = (await first.json()).token;
const b = (await (await visit("/sessione",null,profile)).json()).token;
assert.notEqual(a,b);
const key = crypto.randomUUID();
const post = {key,message:"Vorrei un sito"};
assert.equal((await visit("/chat",a,post)).status,201);
const path = "/chat/"+key;
assert.equal((await visit(path,b)).status,404);
assert.equal((await visit(path,b,post)).status,404);
assert.equal((await visit(path,null)).status,401);
assert.equal((await visit("/gestione",a)).status,404);
const inbox = await (await visit("",a)).json();
assert.equal(inbox.staff,false);
assert.match(inbox.threads[0].subject,/Luna/);
assert.equal((await (await visit("",b)).json()).threads.length,0);
const reply = new Request(site+"/api/gestione"+path,{
  method:"POST",headers:{origin:site,"content-type":"application/json",
    "oai-authenticated-user-id":"staff","oai-authenticated-user-email":"team@example.org"},
  body:JSON.stringify({key:crypto.randomUUID(),message:"Ciao Luna!"})
});
assert.ok((await supportRequest(reply,env)).ok);
const chat = await (await visit(path,a)).json();
assert.deepEqual(chat.messages.map(m=>m.sender),["visitor","staff"]);
assert.equal(chat.messages[1].body,"Ciao Luna!");
assert.ok((await visit("/esci",a,{})).ok);
assert.equal((await visit(path,a)).status,401);
db.exec("UPDATE guest_sessions SET expires_at=0");
assert.equal((await visit("",b)).status,401);
console.log("Guest chat checks passed");
