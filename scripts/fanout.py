import asyncio,time,json,os,urllib.request
from websockets.asyncio.client import connect
host=os.environ.get('URL','http://127.0.0.1:3000')
url=host.replace('http','ws',1)+'/ws?matchId=demo&since='
def snapshot():
 return json.load(urllib.request.urlopen(host+'/api/matches/demo',timeout=25))['seq']
async def run():
 start=snapshot()
 ready=set()
 data=[{} for i in range(50)]
 async def fan(i):
  async with connect(url+str(start),open_timeout=30,close_timeout=1) as ws:
   ready.add(i)
   last=start
   async for raw in ws:
    b=json.loads(raw)
    if b.get('type')!='ball':continue
    assert b['seq']==last+1,(last,b['seq'])
    last+=1
    if len(ready)==50:data[i][last]=(time.time()*1000,b.get('createdAt'))
    if len(data[i])>=7:return
 await asyncio.wait_for(asyncio.gather(*(fan(i) for i in range(50))),75)
 common=sorted(set.intersection(*(set(c) for c in data)))[1:]
 assert len(common)>=3,common
 for seq in common:
  delays=[c[seq][0] for c in data]
  stamp=data[0][seq][1]
  print(seq,'clients',len(delays),'spread',round(max(delays)-min(delays)),'ms','from event',round(max(delays)-stamp) if stamp else 'n/a',flush=True)
  assert stamp is not None
  if stamp: assert max(delays)-stamp < 1000, 'Exceeded one second. Check clock sync.'
 async with connect(url+str(common[-3]-1),open_timeout=20,close_timeout=1) as ws:
  replay=[]
  while len(replay)<3:
   b=json.loads(await asyncio.wait_for(ws.recv(),8))
   if b['type']=='ball':replay.append(b['seq'])
  assert replay==common[-3:]
  print('Replay OK',replay)
asyncio.run(run())
