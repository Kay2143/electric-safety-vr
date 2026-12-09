# 꽁드리 목소리(안내판 문장) 파일 만들기
# 안내판 문장을 고친 뒤에는 이 순서로 voice/p/ 파일을 새로 만든다.
#  1) node build.mjs 후, 로컬 서버에서 elec.html을 열고 개발자 도구 콘솔에서:
#       copy(JSON.stringify(await __vr.sayAll()))   → say.json 으로 저장
#  2) pip install edge-tts
#  3) python tools/gen_say.py say.json voice/p
#  (이미 있는 파일은 건너뛴다. 목소리: ko-KR-InJoonNeural, 빠르기 +10%, 높이 +60Hz = 후보3)
import asyncio, json, os, sys
import edge_tts
src, outdir = sys.argv[1], sys.argv[2]
items = json.load(open(src, encoding='utf-8'))
os.makedirs(outdir, exist_ok=True)
sem = asyncio.Semaphore(6)
async def one(it):
    p = os.path.join(outdir, it['h'] + '.mp3')
    if os.path.exists(p) and os.path.getsize(p) > 1000: return 'skip'
    async with sem:
        for k in range(4):
            try:
                await edge_tts.Communicate(it['t'], 'ko-KR-InJoonNeural', rate='+10%', pitch='+60Hz').save(p)
                return 'ok'
            except Exception as e:
                await asyncio.sleep(2 + k * 3)
        return 'fail ' + it['t'][:30]
async def main():
    r = await asyncio.gather(*[one(it) for it in items])
    print({x: r.count(x) for x in set(r) if not x.startswith('fail')}, [x for x in r if x.startswith('fail')])
asyncio.run(main())
