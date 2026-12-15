"""Partition large static city batches for WebGL frustum and shadow culling."""
import gzip
import json
import struct
from collections import defaultdict


def partition(resources):
    manifest = resources / 'SceneData.json'
    world = resources / 'World.bytes'
    data = json.loads(manifest.read_text())
    parts = []
    with gzip.open(world, 'rb') as source, gzip.GzipFile(str(world)+'.tmp', 'wb', compresslevel=5, mtime=0) as out:
        for b in data['parts']:
            vertices = source.read(b['n'] * 48)
            indices = source.read(b['k'] * 4)
            # Preserve single-mesh collision surfaces, blended ordering and moving nodes.
            if (b['model'] != 'City' or b['role'] or b['lines']
                    or b['alpha'] >= 0 or b['n'] < 15000):
                parts.append(b)
                out.write(vertices)
                out.write(indices)
                continue
            groups = defaultdict(list)
            for tri in struct.iter_unpack('<III', indices):
                # Group whole triangles by centroid. Unity bounds include all
                # vertices, even when an edge extends into an adjacent cell.
                xyz = [struct.unpack_from('<fff', vertices, i*48) for i in tri]
                groups[sum(v[0] for v in xyz)//360, sum(v[2] for v in xyz)//360].extend(tri)
            for group in groups.values():
                remap = dict.fromkeys(group)
                for j, i in enumerate(remap):
                    remap[i] = j
                    out.write(vertices[i*48:i*48+48])
                parts.append(dict(b, n=len(remap), k=len(group)))
                out.write(struct.pack('<%dI' % len(group), *(remap[i] for i in group)))
        if source.read(1):
            raise ValueError('Unexpected mesh stream length')
    world.with_suffix('.bytes.tmp').replace(world)
    data['parts'] = parts
    manifest.write_text(json.dumps(data, separators=(',', ':')))
