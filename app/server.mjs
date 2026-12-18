import http from 'node:http';import crypto from 'node:crypto';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const dir=path.dirname(fileURLToPath(import.meta.url));const html=fs.readFileSync(path.join(dir,'index.html'),'utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
// ZecFundBNB — fund a BNB Chain wallet from shielded ZEC via NoirWallet, without
// publicly linking the shielded source to the BNB destination. The user seals a
// funding request (amount + BNB address) as a salted SHA-256 commitment; public /
// merchant see only the corridor, commitment and status. Funding executes only
// inside the sealed amount and corridor. A one-time proof code gives a merchant
// selective source-of-funds disclosure (amount, destination, shielded origin,
// commitment proof, canSpend:false) — like a viewing key, scoped to one request.
// Production path: @noir-wallet/sdk (verified live 2026-12-18: v2.1.0 installs and
// imports, 20 exports incl. getNoirWallet/isNoirWalletInstalled; without the Noir
// Wallet extension isNoirWalletInstalled()=false and getNoirWallet() throws — the
// extension gate is proven, see evidence/). In the browser: getNoirWallet(),
// wallet.zcash.connect() -> shielded address, wallet.zcash.getBalance(),
// wallet.zcash.sendTransaction({to, amount, fundingSource:'shielded'}); EVM side
// BSC mainnet 56 / testnet 97 via the EIP-1193 provider. Swap/confidential
// funding leg needs RHEA access + real ZEC — neither is used here.
// This demo moves no ZEC and no BNB.
let requests=[];
const pub=r=>({id:r.id,corridor:r.corridor,commitment:r.commitment,status:r.status,createdAt:r.createdAt,fundedAt:r.fundedAt||null});
const send=(r,c,o)=>{r.writeHead(c,{'content-type':'application/json'});r.end(JSON.stringify(o))};
const body=q=>new Promise(res=>{let d='';q.on('data',c=>d+=c);q.on('end',()=>{try{res(JSON.parse(d||'{}'))}catch{res({})}})});
export const handler=async(q,r)=>{const u=new URL(q.url,'http://x');
 if(u.pathname==='/'){r.writeHead(200,{'content-type':'text/html'});return r.end(html)}
 if(u.pathname==='/api/health')return send(r,200,{ok:true,app:'ZecFundBNB',track:'Shielded Labs x NoirWallet'});
 if(u.pathname==='/api/state'&&q.method==='GET')return send(r,200,{corridor:'shielded ZEC -> BNB Chain (BSC 56 prod / 97 testnet)',wallet:'NoirWallet (@noir-wallet/sdk)',requests:requests.map(pub)});
 if(u.pathname==='/api/fund-request'&&q.method==='POST'){const b=await body(q);const amount=Number(b.amountZec);
  if(!(amount>0))return send(r,400,{error:'amountZec>0'});
  if(!/^0x[0-9a-fA-F]{40}$/.test(b.bnbAddress||''))return send(r,400,{error:'bnbAddress must be a 0x address'});
  const salt=crypto.randomBytes(16).toString('hex');
  const req={id:sha(salt).slice(0,12),amountZec:amount,bnbAddress:b.bnbAddress,salt,
   corridor:'shielded ZEC -> BNB',commitment:sha(amount+':'+salt+':'+b.bnbAddress),
   status:'sealed',proofCodes:[],createdAt:new Date().toISOString(),fundedAt:null};
  requests.push(req);
  return send(r,200,{...pub(req),note:'Funding request sealed. Public sees corridor + commitment only — never the amount, the BNB address, or the shielded source.'})}
 if(u.pathname==='/api/fund'&&q.method==='POST'){const b=await body(q);
  const req=requests.find(x=>x.id===b.requestId);
  if(!req)return send(r,404,{error:'request not found'});
  if(req.status==='funded')return send(r,409,{error:'already funded'});
  if((b.corridor||'shielded ZEC -> BNB')!=='shielded ZEC -> BNB')return send(r,403,{error:'corridor not in sealed request'});
  const amount=Number(b.amountZec);
  if(!(amount>0))return send(r,400,{error:'amountZec>0'});
  if(amount>req.amountZec)return send(r,403,{error:'sealed amount exceeded'});
  req.status='funded';req.fundedAt=new Date().toISOString();req.fundedZec=amount;
  return send(r,200,{...pub(req),note:'BNB wallet funded from shielded ZEC (demo). Amount and source stay unlinked in public view.'})}
 if(u.pathname==='/api/proof-code'&&q.method==='POST'){const b=await body(q);
  const req=requests.find(x=>x.id===b.requestId);
  if(!req)return send(r,404,{error:'request not found'});
  const code=crypto.randomBytes(8).toString('hex');
  req.proofCodes.push({hash:sha(code),expires:Date.now()+10*60e3,used:false});
  return send(r,200,{proofCode:code,expiresInMinutes:10,scope:'source-of-funds for this funding request only',canSpend:false})}
 if(u.pathname==='/api/proof'&&q.method==='POST'){const b=await body(q);const h=sha(b.code||'');
  const req=requests.find(x=>x.proofCodes.some(c=>c.hash===h));
  const v=req?.proofCodes.find(x=>x.hash===h);
  if(!v||v.used||Date.now()>v.expires)return send(r,403,{error:'invalid, used, or expired proof code'});
  v.used=true;
  return send(r,200,{id:req.id,origin:'shielded ZEC via NoirWallet',amountZec:req.amountZec,fundedZec:req.fundedZec||null,
   bnbAddress:req.bnbAddress,status:req.status,createdAt:req.createdAt,fundedAt:req.fundedAt,
   canSpend:false,commitmentVerified:sha(req.amountZec+':'+req.salt+':'+req.bnbAddress)===req.commitment})}
 send(r,404,{error:'not found'})};
if(process.argv[1]===fileURLToPath(import.meta.url))http.createServer(handler).listen(process.env.PORT||3000);
