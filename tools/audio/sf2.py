"""Minimal SoundFont-2 reader (sample data + instrument zones). No external deps beyond numpy."""
import struct, numpy as np

def _chunks(buf, off, end):
    while off + 8 <= end:
        cid = buf[off:off+4]; size = struct.unpack_from('<I', buf, off+4)[0]
        yield cid, off+8, size
        off += 8 + size + (size & 1)

def load_sf2(path):
    buf = open(path, 'rb').read()
    assert buf[:4] == b'RIFF' and buf[8:12] == b'sfbk'
    ch = {}
    for cid, o, s in _chunks(buf, 12, len(buf)):
        if cid == b'LIST':
            for c2, o2, s2 in _chunks(buf, o+4, o+s):
                ch[c2] = (o2, s2)
    so, ss = ch[b'smpl']
    pcm = np.frombuffer(buf, dtype='<i2', count=ss//2, offset=so)
    def recs(cid, fmt):
        o, s = ch[cid]; n = struct.calcsize(fmt)
        return [struct.unpack_from(fmt, buf, o+i*n) for i in range(s//n)]
    shdr = recs(b'shdr', '<20sIIIIIBbHH')
    inst = recs(b'inst', '<20sH')
    ibag = recs(b'ibag', '<HH')
    igen = recs(b'igen', '<HH')
    out = []
    for ii in range(len(inst)-1):
        name = inst[ii][0].split(b'\0')[0].decode('latin1').strip()
        zones = []; glob = {}
        for b in range(inst[ii][1], inst[ii+1][1]):
            g = dict(glob)
            for gi in range(ibag[b][0], ibag[b+1][0]):
                g[igen[gi][0]] = igen[gi][1]
            if 53 not in g:
                glob = g; continue
            sh = shdr[g[53]]
            s16 = lambda v: v-65536 if v > 32767 else v
            kr = g.get(43, 0x7f00); vr = g.get(44, 0x7f00)
            root = g.get(58, 0xffff)
            if root > 127: root = sh[6]
            start = sh[1] + s16(g.get(0, 0)); end = sh[2] + s16(g.get(1, 0))
            ls = sh[3] + s16(g.get(2, 0)); le = sh[4] + s16(g.get(3, 0))
            zones.append(dict(
                sname=sh[0].split(b'\0')[0].decode('latin1').strip(),
                lokey=kr & 255, hikey=kr >> 8, lovel=vr & 255, hivel=vr >> 8,
                root=root, tune=s16(g.get(51, 0))*100 + s16(g.get(52, 0)) + sh[7],
                sr=sh[5], pan=s16(g.get(17, 0))/500.0, atten=s16(g.get(48, 0))/10.0,
                loop=(ls-start, le-start) if (g.get(54, 0) & 1) and le > ls else None,
                start=start, end=end, stype=sh[9]))
        out.append((name, zones))
    return pcm, out

if __name__ == '__main__':
    import sys, glob, os
    for p in sorted(glob.glob(os.path.join(sys.argv[1], '*.sf2'))):
        if len(sys.argv) > 2 and not any(k in p for k in sys.argv[2:]): continue
        pcm, insts = load_sf2(p)
        print('==', os.path.basename(p), len(pcm)/44100)
        for name, zs in insts:
            ks = sorted(set((z['lokey'], z['hikey'], z['root'], z['lovel'], z['hivel']) for z in zs))
            L = [(z['end']-z['start'])/z['sr'] for z in zs]
            print('  ', name, 'zones', len(zs), 'keys', ks[0][0], ks[-1][1], 'len %.1f-%.1f' % (min(L), max(L)),
                  'loops', sum(z['loop'] is not None for z in zs), 'pans', sorted(set(z['pan'] for z in zs)), 'sr', set(z['sr'] for z in zs), 'vel', sorted(set((z['lovel'],z['hivel']) for z in zs))[:4])
