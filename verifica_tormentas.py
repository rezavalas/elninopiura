"""Comprobaciones previas a la publicación de la serie de Tormentas 3D."""
import json, sys, time, zlib, base64
from collections import Counter
from pathlib import Path
import numpy as np

def validate(data, now):
    rows=json.loads(Path(__file__).with_name('distritos.json').read_text())
    assert len({r[0] for r in rows})==len(rows)==199
    assert Counter(r[3] for r in rows)=={'Piura':65,'Tumbes':13,'Lambayeque':38,'La Libertad':83}
    coords=[(round((-2.8-r[4])*50),round((r[5]+82.6)*50)) for r in rows]
    assert all(0<=y<=340 and 0<=x<=320 for y,x in coords)
    frames=data['frames']
    assert data['version']==1 and 1<=len(frames)<=18
    assert 0<=now-frames[-1]['t']<=3600
    assert frames[-1]['t']<=data['generated']<=now+60
    for i,f in enumerate(frames):
        assert not i or f['t']-frames[i-1]['t']>=590
        r=np.frombuffer(zlib.decompress(base64.b64decode(f['rr'],validate=True)),dtype='<u2').reshape(341,321)
        assert np.any(r!=65535) and np.all((r==65535)|(r<=1000)|((r>=2000)&(r<=3000)))
        for k in ('h','c'):
            v=base64.b64decode(f[k],validate=True)
            assert len(v)==4485 and (k not in f['incomplete'] or v==bytes([255])*4485)
        assert set(f['incomplete'])<={'h','c'} and 0<=f['missing']<=30
        assert all(-82.6<=x<=-76.2 and -9.6<=y<=-2.8 for x,y in f['fl'])
        assert len(f['cores'])<=12
        for x,y,m in f['cores']:
            assert 0<=x<=320 and 0<=y<=340
            if m is not None:
                assert i>=2 and len(m)==2 and max(map(abs,m))<=6
                assert all(abs(frames[j]['t']-frames[j-1]['t']-600)<=5 for j in (i-1,i))
    print(len(frames),'barridos. Capitales con tasa válida en el último barrido:',sum(int(r[y,x]!=65535) for y,x in coords),'/ 199')
    print('Paquetes GLM ausentes:',sum(f['missing'] for f in frames),'Productos ABI incompletos:',sum(len(f['incomplete']) for f in frames))

if __name__=='__main__':
    validate(json.loads(Path(sys.argv[1]).read_text()),int(time.time()))
