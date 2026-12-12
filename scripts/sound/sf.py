import struct
def chunks(b, off, end):
    while off < end:
        cid = b[off:off+4]; size = struct.unpack('<I', b[off+4:off+8])[0]
        yield cid, off+8, size
        off += 8 + size + (size & 1)
def load(path):
    b = open(path,'rb').read()
    assert b[:4]==b'RIFF'
    lists = {}
    for cid, o, s in chunks(b, 12, len(b)):
        assert cid==b'LIST'
        kind = b[o:o+4]
        sub = {c.decode(): b[so:so+ss] for c, so, ss in chunks(b, o+4, o+s)}
        lists[kind.decode()] = sub
    return lists
def recs(data, fmt):
    n = struct.calcsize(fmt)
    return [struct.unpack(fmt, data[i:i+n]) for i in range(0, len(data), n)]
PHDR='<20sHHHIII'; BAG='<HH'; MOD='<HHhHH'; GEN='<HH'; INST='<20sH'; SHDR='<20sIIIIIBbHH'
def parse(lists):
    p = lists['pdta']
    return dict(phdr=recs(p['phdr'],PHDR), pbag=recs(p['pbag'],BAG), pmod=p['pmod'], pgen=recs(p['pgen'],GEN),
                inst=recs(p['inst'],INST), ibag=recs(p['ibag'],BAG), imod=p['imod'], igen=recs(p['igen'],GEN), shdr=recs(p['shdr'],SHDR))
