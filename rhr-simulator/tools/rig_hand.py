#!/usr/bin/env python3
"""
rig_hand.py — turn an unrigged, open-palm hand mesh (e.g. a Meshy AI export) into a
rigged right hand that the simulator can pose.

What it does
  1. Optionally mirrors the mesh in X (use --mirror for a LEFT-hand source: the mirror
     image of a left hand is anatomically a right hand).
  2. Rasterises the silhouette (looking along −Z, fingers toward +Y) and finds the four
     finger centre-lines and fingertips, the thumb axis and the wrist.
  3. Places the joints with anatomical phalanx-length ratios.
  4. Builds a bone hierarchy named like the WebXR Hand Input joints
     (wrist, thumb-metacarpal … pinky-finger-tip) with identity rest rotations.
  5. Computes smooth skin weights (axial blending across each joint, lateral fall-off
     between fingers, wrist/forearm blend) and writes a skinned GLB. Textures are kept.
  6. Normalises scale so the wrist→middle-fingertip length is --hand-length metres and
     moves the wrist joint to the origin.

Requirements for the source mesh
  * open, flat hand, palm facing −Z, fingers toward +Y, thumb toward −X after mirroring
    (the Meshy export used here satisfies this after --mirror).
  * fingers visibly separated.
Landmarks can be overridden with --landmarks file.json (see --dump-landmarks).

Usage
  python3 tools/rig_hand.py SOURCE.glb public/models/right-hand.glb --mirror \
      --debug tools/rig-debug.png
"""
import argparse, json, sys
import numpy as np
import glb

FINGERS = ['index', 'middle', 'ring', 'pinky']
# Phalanx length ratios (proximal, intermediate, distal) of the MCP→tip length.
RATIOS = {'index': (0.51, 0.29, 0.20), 'middle': (0.485, 0.307, 0.208),
          'ring': (0.47, 0.31, 0.22), 'pinky': (0.49, 0.27, 0.24)}
# MCP joint sits below the finger web: MCP→tip = visible length × this factor.
MCP_FACTOR = {'index': 1.30, 'middle': 1.27, 'ring': 1.29, 'pinky': 1.34}
THUMB_RATIOS = (0.46, 0.32, 0.22)   # metacarpal, proximal, distal of CMC→tip


def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def rasterise(p2, tris, res):
    """Filled silhouette mask of triangles projected to XY. Returns mask, origin, scale."""
    from PIL import Image, ImageDraw
    lo, hi = p2.min(0) - 0.02, p2.max(0) + 0.02
    S = res / (hi - lo).max()
    W, H = int((hi[0] - lo[0]) * S) + 1, int((hi[1] - lo[1]) * S) + 1
    im = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(im)
    xy = np.stack([(p2[:, 0] - lo[0]) * S, H - 1 - (p2[:, 1] - lo[1]) * S], 1)
    for t in tris:
        d.polygon([tuple(xy[k]) for k in t], fill=255)
    return np.array(im) > 0, lo, S, H


def runs(row):
    r = np.concatenate([[0], row.astype(np.int8), [0]])
    d = np.diff(r)
    return list(zip(np.where(d == 1)[0], np.where(d == -1)[0] - 1))


def detect(p, tris, res=900):
    mask, lo, S, H = rasterise(p[:, :2], tris, res)
    to_y = lambda row: lo[1] + (H - 1 - row) / S
    to_x = lambda col: lo[0] + col / S
    rows_y = np.array([to_y(r) for r in range(H)])

    # --- fingers: rows that contain ≥4 separated runs right of the thumb region
    xmid = np.median(p[:, 0])
    best = None
    for r in range(H):
        rr = [q for q in runs(mask[r]) if to_x(q[1]) > xmid - 0.35 * (p[:, 0].max() - p[:, 0].min())]
        if len(rr) == 4 and best is None:
            best = r
    # choose a row well inside the fingers: highest row with 4 runs, then go down 15 %
    four = [r for r in range(H) if len([q for q in runs(mask[r]) if True]) >= 4]
    if not four:
        sys.exit('could not find four separated fingers in the silhouette')
    # row where pinky is still visible (4 runs) — lowest such row above the palm
    r4 = max(four)
    seeds = runs(mask[r4])[-4:]  # rightmost four runs (thumb is on the left after mirroring)
    fingers = {}
    for name, seed in zip(FINGERS, seeds):
        centres = []
        cur = seed
        # walk up toward the tip
        r = r4
        while r >= 0:
            rr = [q for q in runs(mask[r]) if q[1] >= cur[0] and q[0] <= cur[1]]
            if not rr: break
            q = min(rr, key=lambda q: abs((q[0] + q[1]) / 2 - (cur[0] + cur[1]) / 2))
            if (q[1] - q[0]) > 2.2 * (seed[1] - seed[0]): break
            centres.append((to_x((q[0] + q[1]) / 2), to_y(r), (q[1] - q[0]) / S))
            cur = q; r -= 1
        tip_row = r + 1
        # walk down to the web (where the run merges with a neighbour)
        cur = seed; r = r4
        down = []
        while r < H:
            rr = [q for q in runs(mask[r]) if q[1] >= cur[0] and q[0] <= cur[1]]
            if not rr: break
            q = rr[0]
            if (q[1] - q[0]) > 1.6 * (seed[1] - seed[0]): break
            down.append((to_x((q[0] + q[1]) / 2), to_y(r), (q[1] - q[0]) / S))
            cur = q; r += 1
        web_y = to_y(r)
        pts = np.array(down[::-1] + centres)
        # robust axis: fit x = a*y + b on the middle 70 % of the finger
        n = len(pts); sel = pts[int(n * 0.1): int(n * 0.85)]
        a, b = np.polyfit(sel[:, 1], sel[:, 0], 1)
        axis = np.array([a, 1.0]); axis /= np.linalg.norm(axis)
        tip_y = to_y(tip_row)
        tip = np.array([a * tip_y + b, tip_y])
        web = np.array([a * web_y + b, web_y])
        fingers[name] = dict(axis=axis, tip=tip, web=web, halfwidth=float(np.median(sel[:, 2]) / 2))

    # --- wrist: narrowest row below the palm
    widths = []
    palm_bottom = min(f['web'][1] for f in fingers.values())
    for r in range(H):
        y = rows_y[r]
        rr = runs(mask[r])
        if not rr: continue
        if y < palm_bottom - 0.25 * (fingers['middle']['tip'][1] - palm_bottom):
            q = max(rr, key=lambda q: q[1] - q[0])
            widths.append((q[1] - q[0], r, q))
    # narrowest in the upper half of the remaining region (the wrist crease)
    ys = [rows_y[w[1]] for w in widths]
    ymin, ymax = min(ys), max(ys)
    cand = [w for w in widths if rows_y[w[1]] > ymin + 0.35 * (ymax - ymin)]
    w0 = min(cand, key=lambda w: w[0])
    wrist = np.array([to_x((w0[2][0] + w0[2][1]) / 2), rows_y[w0[1]]])
    bottom = np.array([wrist[0], ymin])

    # --- thumb: the left-most silhouette point between wrist and finger webs is the tip;
    #     trace the thumb's centre-line inward column by column to get its axis.
    yy, xx = np.nonzero(mask)
    X, Y = lo[0] + xx / S, lo[1] + (H - 1 - yy) / S
    palm_top = min(f['web'][1] for f in fingers.values())
    sel = (Y > wrist[1]) & (Y < palm_top)
    k = np.argmin(np.where(sel, X, np.inf))
    tip = np.array([X[k], Y[k]])
    hand_len = fingers['middle']['tip'][1] - wrist[1]
    col0 = int(round((tip[0] - lo[0]) * S))
    cy = int(round(H - 1 - (tip[1] - lo[1]) * S))
    # trace the centre of the thumb column by column until it merges with the palm
    centres, w0 = [], None
    for col in range(col0 + 3, col0 + int(0.6 * hand_len * S)):
        rr = runs(mask[:, col])
        if not rr: break
        q = min(rr, key=lambda q: abs((q[0] + q[1]) / 2 - cy))
        wq = q[1] - q[0]
        if w0 is None and col > col0 + 0.03 * hand_len * S: w0 = wq
        if w0 is not None and wq > 1.45 * w0: break
        cy = (q[0] + q[1]) / 2
        centres.append((to_x(col), to_y(cy)))
    C = np.array([tip] + centres)
    # smooth the centre-line and measure arc length from the tip
    k = 9
    Cs = np.array([C[max(0, i - k):i + k + 1].mean(0) for i in range(len(C))]); Cs[0] = tip
    seg = np.linalg.norm(np.diff(Cs, axis=0), axis=1); arc = np.concatenate([[0], np.cumsum(seg)])
    total = 0.53 * hand_len                                  # CMC→tip ≈ 100 mm of a 190 mm hand

    def at(sv):
        if sv <= arc[-1]:
            i = np.searchsorted(arc, sv) - 1; i = max(0, min(i, len(arc) - 2))
            f = (sv - arc[i]) / max(seg[i], 1e-9)
            return Cs[i] + f * (Cs[i + 1] - Cs[i])
        d = Cs[-1] - Cs[-12]; d /= np.linalg.norm(d)
        return Cs[-1] + d * (sv - arc[-1])
    ip = at(THUMB_RATIOS[2] * total)
    mcp = at((THUMB_RATIOS[2] + THUMB_RATIOS[1]) * total)
    # the metacarpal runs from the MCP toward the radial side of the wrist
    radial_wrist = wrist + np.array([-0.16 * hand_len, 0.04 * hand_len])
    dv = radial_wrist - mcp; dv /= np.linalg.norm(dv)
    cmc = mcp + dv * THUMB_RATIOS[0] * total
    thumb = dict(tip=tip, cmc=cmc, mcp=mcp, ip=ip)
    return dict(fingers=fingers, wrist=wrist, bottom=bottom, thumb=thumb), (mask, lo, S, H)


def mid_z(p, xy, r):
    d = np.linalg.norm(p[:, :2] - xy, axis=1)
    near = p[d < r]
    if len(near) < 5:
        near = p[np.argsort(d)[:40]]
    return float((near[:, 2].min() + near[:, 2].max()) / 2)


def build_joints(p, L):
    J = {}
    w = L['wrist']
    J['forearm'] = np.array([*L['bottom'], mid_z(p, L['bottom'] + [0, 0.03], 0.05)])
    J['wrist'] = np.array([*w, mid_z(p, w, 0.05)])
    for f in FINGERS:
        F = L['fingers'][f]
        vis = np.linalg.norm(F['tip'] - F['web'])
        T = vis * MCP_FACTOR[f]
        mcp = F['tip'] - F['axis'] * T
        r1, r2, _ = RATIOS[f]
        pip = mcp + F['axis'] * T * r1
        dip = pip + F['axis'] * T * r2
        meta = J['wrist'][:2] + 0.25 * (mcp - J['wrist'][:2])
        for name, q in [('metacarpal', meta), ('phalanx-proximal', mcp), ('phalanx-intermediate', pip),
                        ('phalanx-distal', dip), ('tip', F['tip'])]:
            J[f'{f}-finger-{name}'] = np.array([*q, mid_z(p, q, F['halfwidth'] * 1.2)])
        J[f'{f}-finger-tip'][2] = J[f'{f}-finger-phalanx-distal'][2]
    t = L['thumb']
    mcp, ip = t['mcp'], t['ip']
    for name, q in [('metacarpal', t['cmc']), ('phalanx-proximal', mcp), ('phalanx-distal', ip), ('tip', t['tip'])]:
        J[f'thumb-{name}'] = np.array([*q, mid_z(p, q, 0.06)])
    J['thumb-tip'][2] = J['thumb-phalanx-distal'][2]
    return J


PARENT = {'forearm': None, 'wrist': 'forearm'}
for f in FINGERS:
    chain = ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip']
    prev = 'wrist'
    for c in chain:
        PARENT[f'{f}-finger-{c}'] = prev; prev = f'{f}-finger-{c}'
prev = 'wrist'
for c in ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip']:
    PARENT[f'thumb-{c}'] = prev; prev = f'thumb-{c}'
BONES = list(PARENT.keys())


def weights(p, J, L):
    n = len(p)
    W = np.zeros((n, len(BONES)))
    bi = {b: i for i, b in enumerate(BONES)}
    xy = p[:, :2]
    # wrist vs forearm
    wy = J['wrist'][1]
    span = J['middle-finger-tip'][1] - wy
    s_wr = smoothstep(wy - 0.10 * span, wy + 0.06 * span, p[:, 1])
    hand = s_wr.copy()
    W[:, bi['forearm']] = 1 - s_wr
    used = np.zeros(n)
    chains = {f: ['phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal'] for f in FINGERS}
    for f in FINGERS:
        hw = L['fingers'][f]['halfwidth']
        mcp = J[f'{f}-finger-phalanx-proximal'][:2]
        tip = J[f'{f}-finger-tip'][:2]
        ax = (tip - mcp) / np.linalg.norm(tip - mcp)
        rel = xy - mcp
        t = rel @ ax
        lat = np.abs(rel @ np.array([-ax[1], ax[0]]))
        m = smoothstep(1.55 * hw, 1.0 * hw, lat) * (t > -0.6 * np.linalg.norm(tip - mcp))
        tp = (J[f'{f}-finger-phalanx-intermediate'][:2] - mcp) @ ax
        td = (J[f'{f}-finger-phalanx-distal'][:2] - mcp) @ ax
        bw = 0.22 * tp
        sm = smoothstep(-bw * 1.3, bw * 0.7, t)          # MCP blend (knuckle)
        sp = smoothstep(tp - bw * 0.55, tp + bw * 0.45, t)
        sd = smoothstep(td - bw * 0.45, td + bw * 0.4, t)
        m = m * hand
        W[:, bi[f'{f}-finger-phalanx-proximal']] += m * sm * (1 - sp)
        W[:, bi[f'{f}-finger-phalanx-intermediate']] += m * sp * (1 - sd)
        W[:, bi[f'{f}-finger-phalanx-distal']] += m * sd
        used += m * sm
    # thumb: distance to the bone polyline CMC→MCP→IP→tip, arc-length parameter along it
    chain = [J['thumb-metacarpal'][:2], J['thumb-phalanx-proximal'][:2], J['thumb-phalanx-distal'][:2], J['thumb-tip'][:2]]
    best_d = np.full(n, np.inf); tpar = np.zeros(n); acc = 0.0; knots = [0.0]
    for i in range(3):
        a0, a1 = chain[i], chain[i + 1]
        v = a1 - a0; Ls = np.linalg.norm(v); u = v / Ls
        tt = np.clip((xy - a0) @ u, 0, Ls)
        dd = np.linalg.norm(xy - (a0 + np.outer(tt, u)), axis=1)
        # past the tip, keep measuring along the last segment
        if i == 2:
            tt2 = (xy - a0) @ u
            dd = np.where(tt2 > Ls, np.linalg.norm(xy - (a0 + np.outer(tt2, u)), axis=1), dd); tt = np.maximum(tt, tt2)
        better = dd < best_d
        best_d = np.where(better, dd, best_d); tpar = np.where(better, acc + tt, tpar)
        acc += Ls; knots.append(acc)
    Lt = acc
    tm, ti = knots[1], knots[2]
    # membership: narrow along the phalanges, a broad graded pad over the thenar eminence
    hw = 0.06 * Lt * (1.0 + 1.6 * np.clip(1 - tpar / tm, 0, 1))
    m = smoothstep(4.2 * hw, 0.8 * hw, best_d) * hand
    # along the metacarpal the influence grows gradually from the CMC (thenar stretches)
    m = m * smoothstep(-0.15 * Lt, 0.42 * Lt, tpar)
    m = m * (1 - np.clip(used, 0, 1))
    bw = 0.1 * Lt
    s_mcp = smoothstep(tm - bw * 0.7, tm + bw * 0.6, tpar)
    s_ip = smoothstep(ti - bw * 0.5, ti + bw * 0.45, tpar)
    W[:, bi['thumb-metacarpal']] += m * (1 - s_mcp)
    W[:, bi['thumb-phalanx-proximal']] += m * s_mcp * (1 - s_ip)
    W[:, bi['thumb-phalanx-distal']] += m * s_ip
    used += m
    over = np.maximum(used, 1)
    for i, b in enumerate(BONES):
        if b not in ('forearm', 'wrist'):
            W[:, i] /= over
    W[:, bi['wrist']] = np.clip(hand - W[:, [bi[b] for b in BONES if b not in ('forearm', 'wrist')]].sum(1), 0, None)
    return W


def smooth_weights(W, P, tris, iterations=120, keep=0.35):
    """Diffuse weights over the surface (vertices welded by position so UV seams
    cannot tear), giving skin-like gradual blends at every boundary."""
    key = np.round(P / (np.ptp(P, axis=0).max() * 1e-5)).astype(np.int64)
    _, weld, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    inv = inv.reshape(-1)
    nu = len(weld)
    Wu = np.zeros((nu, W.shape[1])); np.add.at(Wu, inv, W)
    cnt = np.bincount(inv, minlength=nu)[:, None]; Wu /= cnt
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    e = inv[e]; e = e[e[:, 0] != e[:, 1]]
    e = np.unique(np.sort(e, axis=1), axis=0)
    deg = np.bincount(e.reshape(-1), minlength=nu)[:, None].astype(float)
    for _ in range(iterations):
        acc = np.zeros_like(Wu)
        np.add.at(acc, e[:, 0], Wu[e[:, 1]]); np.add.at(acc, e[:, 1], Wu[e[:, 0]])
        Wu = keep * Wu + (1 - keep) * acc / np.maximum(deg, 1)
    return Wu[inv]


def top4(W):
    order = np.argsort(-W, axis=1)[:, :4]
    top = np.take_along_axis(W, order, 1)
    top /= top.sum(1, keepdims=True)
    return order.astype(np.uint16), top.astype(np.float32)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src'); ap.add_argument('dst')
    ap.add_argument('--mirror', action='store_true', help='mirror X (left-hand source → right hand)')
    ap.add_argument('--hand-length', type=float, default=0.19, help='wrist→middle fingertip in metres')
    ap.add_argument('--landmarks', help='JSON with landmark overrides (same layout as --dump-landmarks)')
    ap.add_argument('--dump-landmarks', help='write detected landmarks to this JSON file')
    ap.add_argument('--smooth', type=int, default=120, help='weight diffusion iterations (0 = off)')
    ap.add_argument('--debug', help='write a PNG of the silhouette with joints and weights')
    a = ap.parse_args()

    g, b = glb.read_glb(a.src)
    if len(g['meshes']) != 1 or len(g['meshes'][0]['primitives']) != 1:
        sys.exit('expected exactly one mesh with one primitive')
    prim = g['meshes'][0]['primitives'][0]
    for key in ('POSITION', 'NORMAL'):
        bv = g['bufferViews'][g['accessors'][prim['attributes'][key]]['bufferView']]
        if bv.get('byteStride', 12) != 12: sys.exit('interleaved vertex data is not supported')
    P = glb.accessor(g, b, prim['attributes']['POSITION']).astype(np.float64)
    N = glb.accessor(g, b, prim['attributes']['NORMAL']).astype(np.float64)
    I = glb.accessor(g, b, prim['indices'])
    tris = I.reshape(-1, 3).copy()
    if a.mirror:
        P[:, 0] *= -1; N[:, 0] *= -1
        tris = tris[:, [0, 2, 1]]          # restore outward winding after the reflection

    L, raster = detect(P, tris)
    if a.landmarks:
        ov = json.load(open(a.landmarks))
        for k, v in ov.items():
            if k == 'fingers':
                for f, d in v.items():
                    for kk, vv in d.items(): L['fingers'][f][kk] = np.array(vv) if isinstance(vv, list) else vv
            elif k == 'thumb':
                for kk, vv in v.items(): L['thumb'][kk] = np.array(vv)
            else: L[k] = np.array(v)
    J = build_joints(P, L)

    # normalise: wrist at origin, metres
    s = a.hand_length / np.linalg.norm(J['middle-finger-tip'] - J['wrist'])
    origin = J['wrist'].copy()
    P = (P - origin) * s
    J = {k: (v - origin) * s for k, v in J.items()}
    L2 = {'fingers': {f: dict(d, halfwidth=d['halfwidth'] * s) for f, d in L['fingers'].items()}}
    Pxy_L = dict(L); Pxy_L['fingers'] = L2['fingers']
    for f in FINGERS:
        L2['fingers'][f]['tip'] = (L['fingers'][f]['tip'] - origin[:2]) * s
    W = weights(P, J, Pxy_L)
    W = smooth_weights(W, P, tris, iterations=a.smooth)
    joints_idx, wts = top4(W)

    if a.dump_landmarks:
        conv = lambda o: o.tolist() if isinstance(o, np.ndarray) else o
        json.dump({'fingers': {f: {k: conv(v) for k, v in d.items()} for f, d in L['fingers'].items()},
                   'thumb': {k: conv(v) for k, v in L['thumb'].items()},
                   'wrist': conv(L['wrist']), 'bottom': conv(L['bottom'])}, open(a.dump_landmarks, 'w'), indent=1)

    # --- write geometry back in place (same sizes), then append skin data
    def patch(acc_i, arr):
        acc = g['accessors'][acc_i]; bv = g['bufferViews'][acc['bufferView']]
        start = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
        raw = np.ascontiguousarray(arr).tobytes()
        b[start:start + len(raw)] = raw
    patch(prim['attributes']['POSITION'], P.astype(np.float32))
    pa = g['accessors'][prim['attributes']['POSITION']]
    pa['min'] = P.min(0).astype(float).tolist(); pa['max'] = P.max(0).astype(float).tolist()
    patch(prim['attributes']['NORMAL'], N.astype(np.float32))
    patch(prim['indices'], tris.reshape(-1).astype(I.dtype))

    def append(data, comp, typ, count, target=None):
        while len(b) % 4: b.append(0)
        off = len(b); b.extend(data)
        bv = {'buffer': 0, 'byteOffset': off, 'byteLength': len(data)}
        if target: bv['target'] = target
        g['bufferViews'].append(bv)
        g['accessors'].append({'bufferView': len(g['bufferViews']) - 1, 'componentType': comp, 'count': count, 'type': typ})
        return len(g['accessors']) - 1
    prim['attributes']['JOINTS_0'] = append(joints_idx.tobytes(), 5123, 'VEC4', len(P), 34962)
    prim['attributes']['WEIGHTS_0'] = append(wts.tobytes(), 5126, 'VEC4', len(P), 34962)
    ibm = np.zeros((len(BONES), 16), np.float32)
    for i, bn in enumerate(BONES):
        m = np.eye(4); m[:3, 3] = -J[bn]
        ibm[i] = m.T.reshape(-1)            # glTF matrices are column-major
    ibm_acc = append(ibm.tobytes(), 5126, 'MAT4', len(BONES))

    mesh_node = 0
    for i, nd in enumerate(g['nodes']):
        if 'mesh' in nd: mesh_node = i
    g['nodes'][mesh_node]['name'] = 'RightHand'
    g['nodes'][mesh_node]['skin'] = 0
    for k in ('translation', 'rotation', 'scale', 'matrix'): g['nodes'][mesh_node].pop(k, None)
    base = len(g['nodes'])
    for bn in BONES:
        par = PARENT[bn]
        t = J[bn] - (J[par] if par else 0)
        g['nodes'].append({'name': bn, 'translation': [float(x) for x in t]})
    for bn in BONES:
        kids = [base + BONES.index(c) for c, pp in PARENT.items() if pp == bn]
        if kids: g['nodes'][base + BONES.index(bn)]['children'] = kids
    g['skins'] = [{'name': 'RightHandRig', 'joints': [base + i for i in range(len(BONES))],
                   'inverseBindMatrices': ibm_acc, 'skeleton': base}]
    g['scenes'][g.get('scene', 0)]['nodes'] = [mesh_node, base]
    g['meshes'][0]['name'] = 'RightHand'
    g['buffers'] = [{'byteLength': 0}]
    g.setdefault('asset', {})['generator'] = 'rhr-simulator rig_hand.py'
    g['asset']['extras'] = {'rig': 'rhr-hand-v1', 'palmNormal': [0, 0, -1], 'fingerAxis': [0, 1, 0],
                            'thumbSide': [-1, 0, 0], 'units': 'metres'}
    while len(b) % 4: b.append(0)
    g['buffers'][0]['byteLength'] = len(b)
    glb.write_glb(a.dst, g, b)
    print(f'wrote {a.dst}: {len(P)} vertices, {len(BONES)} bones, scale {s:.4f} m/unit')

    if a.debug:
        from PIL import Image, ImageDraw
        mask, lo, S0, H = raster
        img = Image.fromarray((mask * 60 + 30).astype(np.uint8)).convert('RGB')
        # colour vertices by dominant bone
        rng = np.random.default_rng(3)
        cols = (rng.random((len(BONES), 3)) * 200 + 55).astype(int)
        d = ImageDraw.Draw(img)
        Psrc = P / s + origin
        px = (Psrc[:, 0] - lo[0]) * S0; py = H - 1 - (Psrc[:, 1] - lo[1]) * S0
        dom = joints_idx[:, 0]
        for k in range(0, len(P), 3):
            d.point((px[k], py[k]), fill=tuple(cols[dom[k]]))
        for bn in BONES:
            q = J[bn] / s + origin
            x, y = (q[0] - lo[0]) * S0, H - 1 - (q[1] - lo[1]) * S0
            d.ellipse([x - 5, y - 5, x + 5, y + 5], outline=(255, 255, 255), width=2)
            par = PARENT[bn]
            if par:
                q2 = J[par] / s + origin
                d.line([(x, y), ((q2[0] - lo[0]) * S0, H - 1 - (q2[1] - lo[1]) * S0)], fill=(255, 255, 0), width=2)
        img.save(a.debug)
        print('debug image', a.debug)


if __name__ == '__main__':
    main()
