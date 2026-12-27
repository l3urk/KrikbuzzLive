"""Check every client against the same five live deliveries, then reconnect."""
import asyncio
import json
import os
import time
import urllib.request

from websockets.asyncio.client import connect

host = os.environ.get('URL', 'http://127.0.0.1:3000').rstrip('/')
url = host.replace('http', 'ws', 1) + '/ws?matchId=demo&since='
clients = 50
samples = 5


def snapshot():
    with urllib.request.urlopen(host + '/api/matches/demo', timeout=60) as response:
        return json.load(response)['seq']


async def run():
    start = await asyncio.to_thread(snapshot)
    data = [{} for _ in range(clients)]
    cursors = [start] * clients
    first = None

    async def fan(i):
        nonlocal first
        async with connect(url + str(start), open_timeout=65, close_timeout=1) as ws:
            async for raw in ws:
                ball = json.loads(raw)
                if ball.get('type') != 'ball':
                    continue
                seq = ball['seq']
                assert seq == cursors[i] + 1, (i, cursors[i], seq)
                cursors[i] = seq
                # Only begin measurement after every socket has received live traffic.
                if first is None and ball.get('createdAt'):
                    data[i]['live'] = True
                    if all(row.get('live') for row in data):
                        first = max(cursors) + 1
                        print('All clients ready. First measured sequence', first)
                if first is not None and seq >= first:
                    data[i][seq] = (time.time() * 1000, ball['createdAt'])
                    if seq == first + samples - 1:
                        return
            raise ConnectionError(f'Client {i} disconnected before completion')

    await asyncio.wait_for(asyncio.gather(*(fan(i) for i in range(clients))), 140)
    worst = 0
    for seq in range(first, first + samples):
        arrivals = [row[seq][0] for row in data]
        latency = max(received - stamp for received, stamp in (row[seq] for row in data))
        worst = max(worst, latency)
        print(seq, 'clients', clients, 'spread', round(max(arrivals)-min(arrivals)),
              'ms from event', round(latency), 'ms')

    since = first + samples - 4
    async with connect(url + str(since), open_timeout=45, close_timeout=1) as ws:
        replay = []
        while len(replay) < 3:
            event = json.loads(await asyncio.wait_for(ws.recv(), 15))
            if event['type'] == 'ball':
                replay.append(event['seq'])
        assert replay == list(range(since + 1, since + 4)), replay
        print('Replay OK', replay)
    assert worst < 1000, 'Exceeded one second. Check clock sync.'


if __name__ == '__main__':
    asyncio.run(run())
