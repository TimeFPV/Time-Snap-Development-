"""Cuts the yellow shapes out of site/faces.png and writes site/faceparts.png, then prints the PARTS table for art.js.
Run from the project folder after changing the drawings:  python3 tools/faces.py   (needs opencv-python)
Top half of the picture: brows in red, eyes in green, mouth in blue. Bottom half: the extras (question mark, stress lines...) in red.
Each dot holds its distance to the edge of the shape, which is what lets one shape melt into another."""
import cv2, numpy as np, json
W, H, UP, REACH = 200, 168, 4, 24
# which blob is what, in the order OpenCV finds them (top to bottom). Everything not named is an extra
JOBS = dict(neutral=([1, 2], [3, 4], []), happy=([1, 2], [3, 4], [5]), excited=([1, 2], [3, 4], [5]), smug=([1], [2, 3], [4]), angry=([1, 2], [3, 4], [5]), focused=([1, 2], [3, 4], [5]),
            shocked=([1, 2], [3, 4], [5]), afraid=([1, 2], [3, 4], [9]), sad=([1, 2], [3, 4], [5]), worried=([1, 2], [3, 4], [5]), confused=([2, 5], [4, 6], [7]), dizzy=([1, 2], [3, 4], [5]),
            pain=([], [4, 5], [6]), exhausted=([], [4, 5], [6]), laughing=([1, 2], [3, 4], [7]), offline=([], [], []))
im = cv2.imread('site/faces.png').astype(np.float32)
out = np.zeros((H * 8, W * 4, 3), np.uint8); table = {}

def field(mask):  # + inside, - outside, in dots of the drawing
    if not mask.any(): return np.zeros((H, W), np.uint8)
    d = cv2.distanceTransform(mask, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - mask, cv2.DIST_L2, 5)
    return np.clip(cv2.resize(d / UP, (W, H), interpolation=cv2.INTER_AREA) / REACH * 127.5 + 127.5, 0, 255).round().astype(np.uint8)

for i, (name, jobs) in enumerate(JOBS.items()):
    y, x = i // 4 * H, i % 4 * W; c = im[y:y + H, x:x + W]; yellow = c[..., 2] - c[..., 0]; cut = 60 if name == 'offline' else 130
    n, lab, st, mid = cv2.connectedComponentsWithStats((yellow > cut).astype(np.uint8), connectivity=8)
    ids = [j for j in range(1, n) if st[j][4] > 12]; remap = {j: k + 1 for k, j in enumerate(ids)}
    big = cv2.resize(cv2.GaussianBlur(yellow, (0, 0), .6), (W * UP, H * UP), interpolation=cv2.INTER_CUBIC) > cut
    masks = {}
    for j in ids:
        near = cv2.resize(cv2.dilate((lab == j).astype(np.uint8), np.ones((3, 3), np.uint8)), (W * UP, H * UP), interpolation=cv2.INTER_NEAREST); masks[remap[j]] = (big & (near > 0)).astype(np.uint8)
    def join(l): return np.maximum.reduce([masks[k] for k in l]) if l else np.zeros((H * UP, W * UP), np.uint8)
    def box(l):  # middle and half size, 0 to 1 across the screen
        m = join(l)
        if not m.any(): return 0
        ys, xs = np.where(m); a, b, t, u = xs.min() / UP / W, (xs.max() + 1) / UP / W, ys.min() / UP / H, (ys.max() + 1) / UP / H
        return [round(float(v), 4) for v in ((a + b) / 2, (t + u) / 2, (b - a) / 2, (u - t) / 2)]
    side = lambda l, s: [k for k in l if (mid[ids[k - 1]][0] > W / 2) == s]
    brows, eyes, mouth = jobs; rest = [k for k in masks if k not in brows + eyes + mouth]
    table[name] = [box(side(brows, False)), box(side(brows, True)), box(side(eyes, False)), box(side(eyes, True)), box(mouth), 1 if rest else 0]
    assert len([b for b in table[name][:5] if b]) == len(brows + eyes + mouth), name
    out[y:y + H, x:x + W] = np.dstack([field(join(mouth)), field(join(eyes)), field(join(brows))]); out[y + H * 4:y + H * 5, x:x + W, 2] = field(join(rest))
cv2.imwrite('site/faceparts.png', out, [cv2.IMWRITE_PNG_COMPRESSION, 9])
print('const PARTS = ' + json.dumps(table).replace('"', '').replace(', ', ',').replace('],', '], ').replace('0.', '.') + ';')
