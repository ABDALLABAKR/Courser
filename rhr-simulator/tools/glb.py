"""Tiny GLB (binary glTF 2.0) reader/writer used by the rigging tool. No dependencies beyond NumPy."""
import json, struct
import numpy as np

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NCOMP = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def read_glb(path):
    b = open(path, 'rb').read()
    magic, ver, total = struct.unpack('<III', b[:12])
    assert magic == 0x46546C67 and ver == 2, 'not a glTF 2.0 binary'
    off, gltf, binc = 12, None, b''
    while off < total:
        clen, ctype = struct.unpack('<II', b[off:off + 8])
        data = b[off + 8: off + 8 + clen]
        if ctype == 0x4E4F534A: gltf = json.loads(data)
        elif ctype == 0x004E4942: binc = bytes(data)
        off += 8 + clen
    return gltf, bytearray(binc)


def accessor(gltf, binc, i):
    a = gltf['accessors'][i]
    bv = gltf['bufferViews'][a['bufferView']]
    dt = np.dtype(COMP[a['componentType']])
    n = NCOMP[a['type']]
    start = bv.get('byteOffset', 0) + a.get('byteOffset', 0)
    stride = bv.get('byteStride', 0)
    if stride and stride != dt.itemsize * n:
        raw = np.frombuffer(binc, np.uint8, count=stride * a['count'], offset=start).reshape(a['count'], stride)
        return raw[:, :dt.itemsize * n].copy().view(dt).reshape(a['count'], n)
    return np.frombuffer(binc, dt, count=a['count'] * n, offset=start).reshape(a['count'], n).copy()


class Writer:
    """Rebuilds the binary chunk: existing views can be kept, new data appended."""
    def __init__(self):
        self.bin = bytearray()
        self.views = []

    def add_view(self, data: bytes, target=None):
        while len(self.bin) % 4: self.bin += b'\0'
        v = {'buffer': 0, 'byteOffset': len(self.bin), 'byteLength': len(data)}
        if target: v['target'] = target
        self.bin += data
        self.views.append(v)
        return len(self.views) - 1


def write_glb(path, gltf, binc):
    js = json.dumps(gltf, separators=(',', ':')).encode()
    while len(js) % 4: js += b' '
    while len(binc) % 4: binc += b'\0'
    total = 12 + 8 + len(js) + 8 + len(binc)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, total))
        f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
        f.write(struct.pack('<II', len(binc), 0x004E4942)); f.write(binc)
