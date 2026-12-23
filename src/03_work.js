// ---------------------------------------------------------------------
//  일꾼(워커): 고도 자료 풀기, 위성사진 합치기, 건물 세우기를 따로 맡겨서 화면이 끊기지 않게 한다
// ---------------------------------------------------------------------
const wkFns = () => {
  const get = async (u) => {
    let e;
    for (const wait of [400, 1500, 4000, 0]) {
      try {
        const r = await fetch(u, { mode: 'cors' });
        if (r.ok) return r;
        e = Error(r.status);
        if (r.status === 404) break;
      } catch (x) {
        e = x;
      }
      if (wait) await new Promise((r) => setTimeout(r, wait));
    }
    throw e;
  };
  const cl = (v, a, b) => Math.max(a, Math.min(b, v)),
    sm = (a, b, x) => {
      x = cl((x - a) / (b - a), 0, 1);
      return x * x * (3 - 2 * x);
    };
  const f1 = new Float32Array(1),
    u1 = new Uint32Array(f1.buffer),
    half = (v) => {
      f1[0] = v;
      const x = u1[0], e = (x >> 23 & 255) - 112;
      return (x >> 16 & 0x8000) | (e <= 0 ? 0 : e << 10 | x >> 13 & 1023);
    };
  let ctx = null;
  // 위성사진 한 칸(256×256)을 읽어 둔다. 없는 곳(404)은 null
  const kept = new Map(),
    read = (u) => {
      let p = kept.get(u);
      if (p) return p;
      p = (async () => {
        const r = await fetch(u, { mode: 'cors' });
        if (r.status === 404) return null;
        if (!r.ok) throw Error(r.status);
        const b = await createImageBitmap(await r.blob()),
          g = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
        g.drawImage(b, 0, 0);
        b.close();
        return g.getImageData(0, 0, 256, 256);
      })();
      kept.set(u, p);
      p.catch(() => kept.delete(u));
      if (kept.size > 60) kept.delete(kept.keys().next().value);
      return p;
    };
  // 우리 지도의 한 조각(14단계 타일 하나만큼)을 256×256 으로 키워 읽는다. m: 그림 주소 u, 절반으로 나눈 횟수 k, 조각 자리 i·j
  const sheets = new Map(),
    cuts = new Map(),
    cut = (m) => {
      const key = `${m.u}|${m.k}|${m.i}|${m.j}`;
      let p = cuts.get(key);
      if (p) return p;
      let b = sheets.get(m.u);
      if (!b) {
        sheets.set(m.u, b = get(m.u).then((r) => r.blob()).then((b) => createImageBitmap(b)));
        b.catch(() => sheets.delete(m.u));
        if (sheets.size > 12) sheets.delete(sheets.keys().next().value);
      }
      p = b.then((b) => {
        const w = b.width / 2 ** m.k,
          e = Math.min(2, w / 4),
          r = 256 / w,
          g = new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
        g.imageSmoothingQuality = 'high';
        g.drawImage(
          b,
          m.i * w - e,
          m.j * w - e,
          w + 2 * e,
          w + 2 * e,
          -e * r,
          -e * r,
          256 + 2 * e * r,
          256 + 2 * e * r,
        );
        return g.getImageData(0, 0, 256, 256);
      });
      cuts.set(key, p);
      p.catch(() => cuts.delete(key));
      if (cuts.size > 60) cuts.delete(cuts.keys().next().value);
      return p;
    };
  // 색은 우리 지도(센티넬-2)를 따르고, 그보다 잔 무늬는 항공사진에서 가져온다.
  // 약 60m 칸마다 두 사진의 평균 색을 견주어 항공사진을 우리 지도 색으로 물들인다. 그래서 찍은 날이 다른 항공사진을 이어 붙인 자리도 티가 나지 않는다
  const url = (t, z, x, y) => t.replace('{z}', z).replace('{x}', x).replace('{y}', y), CELL = 32, tones = new Map();
  const tone = (key, E, G) => {
    let t = tones.get(key);
    if (t) return t;
    t = new Float32Array(CELL * CELL * 4);
    const w = 256 / CELL;
    for (let j = 0; j < CELL; j++) {
      for (let i = 0; i < CELL; i++) {
        const e = [0, 0, 0], g = [0, 0, 0];
        let n = 0;
        for (let b = 0; b < w; b++) {
          for (let a = 0; a < w; a++) {
            const o = ((j * w + b) * 256 + i * w + a) * 4, q = G[o] + G[o + 1] + G[o + 2];
            if (q < 9 || q > 756) continue;
            n++;
            for (let c = 0; c < 3; c++) {
              e[c] += E[o + c];
              g[c] += G[o + c];
            }
          }
        }
        const o = (j * CELL + i) * 4;
        t[o + 3] = n / (w * w);
        for (let c = 0; c < 3; c++) t[o + c] = n ? cl((e[c] / n + 6) / (g[c] / n + 6), .3, 2.6) : 1;
      }
    }
    tones.set(key, t);
    if (tones.size > 60) tones.delete(tones.keys().next().value);
    return t;
  };
  const allSea = (d) => {
    for (let i = 0; i < d.length; i += 52) {
      if (Math.abs(d[i] - 28) > 9 || Math.abs(d[i + 1] - 51) > 9 || Math.abs(d[i + 2] - 59) > 9) return false;
    }
    return true;
  }; // 우리 지도가 먼바다를 칠한 색
  const filled = (d, w, i, j) => {
    for (let b = j * w; b < (j + 1) * w; b++) {
      for (let a = i * w; a < (i + 1) * w; a++) {
        const o = (b * 256 + a) * 4, q = d[o] + d[o + 1] + d[o + 2];
        if (q > 12 && q < 740) return true;
      }
    }
    return false;
  };
  const photo = async ({ map, gsi, z, x, y }) => {
    const k = z - 14,
      m = 2 ** k,
      ax = x >> k,
      ay = y >> k,
      c = new OffscreenCanvas(256, 256),
      g = c.getContext('2d', { willReadFrequently: true });
    const E = await cut(map), b = await createImageBitmap(E);
    g.imageSmoothingQuality = 'high';
    g.drawImage(b, (x % m) * 256 / m, (y % m) * 256 / m, 256 / m, 256 / m, 0, 0, 256, 256);
    b.close();
    // 없는 사진을 묻지 않는다: 바다뿐인 칸은 건너뛰고, 14단계 사진에서 비어 있는 자리는 더 자세한 단계도 비어 있다
    if (allSea(E.data)) return c;
    const G0 = await read(url(gsi, 14, ax, ay)).catch(() => null);
    if (!G0 || !filled(G0.data, 256 / m, x % m, y % m)) return c;
    const G = k ? await read(url(gsi, z, x, y)).catch(() => null) : G0;
    if (!G) return c;
    const T = tone(ax + '/' + ay, E.data, G0.data),
      I = g.getImageData(0, 0, 256, 256),
      d = I.data,
      s = G.data,
      f = CELL / 256 / m,
      u0 = (x % m) / m * CELL - .5,
      v0 = (y % m) / m * CELL - .5;
    for (let j = 0; j < 256; j++) {
      const v = cl(v0 + (j + .5) * f, 0, CELL - 1.001), q = v | 0, fv = v - q;
      for (let i = 0; i < 256; i++) {
        const o = (j * 256 + i) * 4, w = s[o] + s[o + 1] + s[o + 2];
        if (w < 9 || w > 756) continue;
        const u = cl(u0 + (i + .5) * f, 0, CELL - 1.001),
          p = u | 0,
          fu = u - p,
          a = (q * CELL + p) * 4,
          n = a + CELL * 4,
          k0 = (1 - fu) * (1 - fv),
          k1 = fu * (1 - fv),
          k2 = (1 - fu) * fv,
          k3 = fu * fv,
          r = (h) => T[a + h] * k0 + T[a + 4 + h] * k1 + T[n + h] * k2 + T[n + 4 + h] * k3,
          e = r(3);
        for (let h = 0; h < 3; h++) d[o + h] += (Math.min(255, s[o + h] * r(h)) - d[o + h]) * e;
      }
    }
    g.putImageData(I, 0, 0);
    return c;
  };
  // 벡터 지도 타일(MVT) 읽기: 필요한 층만
  const mvt = (buf, want) => {
    const b = new Uint8Array(buf), dv = new DataView(buf), td = new TextDecoder(), out = {};
    let p = 0;
    const vi = () => {
        let r = 0, s = 1, c;
        do {
          c = b[p++];
          r += (c & 127) * s;
          s *= 128;
        } while (c & 128);
        return r;
      },
      zz = (v) => (v >>> 1) ^ -(v & 1);
    const skip = (w) => {
        if (w === 0) vi();
        else if (w === 1) p += 8;
        else if (w === 2) {
          const n = vi();
          p += n;
        } else p += 4;
      },
      str = () => {
        const n = vi(), s = td.decode(b.subarray(p, p + n));
        p += n;
        return s;
      };
    while (p < b.length) {
      const k = vi();
      if (k >> 3 !== 3) {
        skip(k & 7);
        continue;
      }
      const end = vi() + p, L = { name: '', keys: [], vals: [], feats: [], extent: 4096 }, at = [];
      while (p < end) {
        const t = vi(), f = t >> 3;
        if (f === 1) L.name = str();
        else if (f === 2) {
          const n = vi();
          at.push([p, p + n]);
          p += n;
        } else if (f === 3) L.keys.push(str());
        else if (f === 4) {
          const e = vi() + p;
          let v = null;
          while (p < e) {
            const q = vi() >> 3;
            if (q === 1) v = str();
            else if (q === 2) {
              v = dv.getFloat32(p, true);
              p += 4;
            } else if (q === 3) {
              v = dv.getFloat64(p, true);
              p += 8;
            } else v = q === 6 ? zz(vi()) : vi();
          }
          L.vals.push(v);
        } else if (f === 5) L.extent = vi();
        else skip(t & 7);
      }
      if (want.includes(L.name)) {
        out[L.name] = L;
        for (const [a, e] of at) {
          const f = { type: 0, tags: {}, geom: [] }, tg = [];
          let g0 = 0, g1 = 0;
          p = a;
          while (p < e) {
            const t = vi(), q = t >> 3;
            if (q === 2) {
              const z = vi() + p;
              while (p < z) tg.push(vi());
            } else if (q === 3) f.type = vi();
            else if (q === 4) {
              const n = vi();
              g0 = p;
              g1 = p += n;
              g0 = g1 - n;
            } else skip(t & 7);
          }
          for (let i = 0; i < tg.length; i += 2) f.tags[L.keys[tg[i]]] = L.vals[tg[i + 1]];
          p = g0;
          let x = 0, y = 0, r = null;
          while (p < g1) {
            const c = vi(), id = c & 7;
            if (id === 7) continue;
            for (let n = c >> 3; n--;) {
              x += zz(vi());
              y += zz(vi());
              if (id === 1) f.geom.push(r = []);
              r.push([x, y]);
            }
          }
          L.feats.push(f);
        }
      }
      p = end;
    }
    return out;
  };
  const area = (r) => {
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1];
    return a / 2;
  };
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const clip = (r, S) => {
    for (const [k, v, s] of [[0, 0, 1], [0, S, -1], [1, 0, 1], [1, S, -1]]) {
      const o = [];
      for (let i = 0, n = r.length; i < n; i++) {
        const a = r[i], b = r[(i + 1) % n], da = (a[k] - v) * s, d2 = (b[k] - v) * s;
        if (da >= 0) o.push(a);
        if ((da > 0 && d2 < 0) || (da < 0 && d2 > 0)) {
          const f = da / (da - d2), q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
          q[k] = v;
          o.push(q);
        }
      }
      r = o;
      if (r.length < 3) return [];
    }
    return r;
  };
  // 지붕을 삼각형으로 나눈다(귀 자르기). 안뜰은 가장 가까운 점끼리 이어서 하나로 만든다
  const roof = (r, holes) => {
    let P = r;
    for (const h of holes) {
      let b = 1e18, bi = 0, bj = 0;
      P.forEach((a, i) =>
        h.forEach((c, j) => {
          const d = (a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2;
          if (d < b) {
            b = d;
            bi = i;
            bj = j;
          }
        })
      );
      P = [...P.slice(0, bi + 1), ...h.slice(bj), ...h.slice(0, bj + 1), ...P.slice(bi)];
    }
    const V = P.map((_, i) => i), T = [];
    let i = 0, miss = 0;
    while (V.length > 3) {
      const m = V.length,
        a = V[(i + m - 1) % m],
        b = V[i % m],
        c = V[(i + 1) % m],
        A = P[a],
        B = P[b],
        D = P[c],
        k = cross(A, B, D);
      let ok = k > 0;
      if (ok) {
        for (const q of V) {
          const s = P[q];
          if (
            s === A || s === B || s === D || (s[0] === A[0] && s[1] === A[1]) || (s[0] === D[0] && s[1] === D[1]) ||
            (s[0] === B[0] && s[1] === B[1])
          ) continue;
          if (cross(A, B, s) >= 0 && cross(B, D, s) >= 0 && cross(D, A, s) >= 0) {
            ok = false;
            break;
          }
        }
      }
      if (ok || miss > m || k === 0) {
        if (k > 0) T.push(a, b, c);
        V.splice(i % m, 1);
        miss = 0;
        if (i >= V.length) i = 0;
      } else {
        i = (i + 1) % m;
        miss++;
      }
    }
    T.push(V[0], V[1], V[2]);
    return [P, T];
  };
  const inside = (r, x, y) => {
    let c = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) {
        c = !c;
      }
    }
    return c;
  };
  const rnd = (a, b) => {
    const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453;
    return s - Math.floor(s);
  };
  return {
    async sat(m) {
      const b = (await photo(m)).transferToImageBitmap();
      return [b, [b]];
    },
    async dem({ u, ox, oz, sz, near, z, hf }) {
      const bm = await createImageBitmap(await (await get(u)).blob(), {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none',
      });
      ctx = ctx || new OffscreenCanvas(256, 256).getContext('2d', { willReadFrequently: true });
      ctx.drawImage(bm, 0, 0);
      bm.close();
      const d = ctx.getImageData(0, 0, 256, 256).data, h = new Float32Array(65536);
      let max = 0;
      for (let i = 0; i < 65536; i++) {
        let v = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
        if (near) {
          const w = 1 -
            sm(
              4.6,
              6.2,
              Math.hypot(ox + (i % 256 + .5) / 256 * sz - near[0], oz + ((i >> 8) + .5) / 256 * sz - near[1]),
            );
          if (w > 0) v += ((v > 1.5 ? 1.6 : -4) - v) * w;
        }
        h[i] = v;
      }
      // 자료에 섞여 든 다리 주탑이나 철탑이 바늘처럼 솟지 않게, 둘레보다 갑자기 높은 점은 깎는다
      if (z > 8) {
        const T = Math.max(26, sz * 1000 / 256 * 2), K = [-3, 3, -768, 768, -771, -765, 765, 771];
        for (let j = 3; j < 253; j++) {
          for (let i = j * 256 + 3, e = i + 250; i < e; i++) {
            const v = h[i];
            if (v < 24) continue;
            let m = -1e4, n = 0;
            for (; n < 8; n++) {
              const q = h[i + K[n]];
              if (q > v - T) break;
              if (q > m) m = q;
            }
            if (n === 8) h[i] = Math.max(m, 0);
          }
        }
      }
      for (let i = 0; i < 65536; i++) if (h[i] > max) max = h[i];
      const H = hf ? Uint16Array.from(h, half) : null;
      return [{ h, max, H }, H ? [h.buffer, H.buffer] : [h.buffer]];
    },
    // 건물: u 벡터 타일, S 한 변(m), gy 땅 높이(km, 65×65), minH 이보다 낮으면 뺀다, X·Z 타일 번호, n 지붕에 입힐 사진을 가로세로 몇 칸으로 읽을지, gsi 가 없으면 우리 지도만 쓴다
    async city({ u, S, gy, minH, map, gsi, n, X, Z }) {
      const paint = async () => {
        const c = new OffscreenCanvas(n * 256, n * 256), g = c.getContext('2d');
        g.fillStyle = '#77756c';
        g.fillRect(0, 0, n * 256, n * 256);
        const k = Math.log2(n);
        if (gsi) {
          await Promise.all(Array.from({ length: n * n }, async (_, i) => {
            try {
              g.drawImage(
                await photo({ map, gsi, z: 14 + k, x: X * n + i % n, y: Z * n + (i / n | 0) }),
                i % n * 256,
                (i / n | 0) * 256,
              );
            } catch { /* 빈칸으로 둔다 */ }
          }));
        } else {try {
            const b = await createImageBitmap(await cut(map));
            g.imageSmoothingQuality = 'high';
            g.drawImage(b, 0, 0, n * 256, n * 256);
            b.close();
          } catch { /* 빈칸으로 둔다 */ }}
        return c.transferToImageBitmap();
      };
      const [buf, img] = await Promise.all([get(u).then((r) => r.arrayBuffer()), paint()]),
        L = mvt(buf, ['building', 'aeroway']),
        B = [];
      const gnd = (x, z) => {
        x = cl(x / S * 64, 0, 63.999);
        z = cl(z / S * 64, 0, 63.999);
        const i = x | 0, j = z | 0, f = x - i, g = z - j, q = j * 65 + i;
        return (gy[q] * (1 - f) + gy[q + 1] * f) * (1 - g) + (gy[q + 65] * (1 - f) + gy[q + 66] * f) * g;
      };
      const ring = (g, k) => {
        const r = [];
        for (const [x, y] of g) {
          const q = [x * k, y * k], l = r[r.length - 1];
          if (!l || Math.abs(l[0] - q[0]) + Math.abs(l[1] - q[1]) > .4) r.push(q);
        }
        while (r.length > 2 && Math.abs(r[0][0] - r[r.length - 1][0]) + Math.abs(r[0][1] - r[r.length - 1][1]) < .4) {
          r.pop();
        }
        return r;
      };
      if (L.building) {
        const k = S / L.building.extent;
        for (const f of L.building.feats) {
          if (f.type !== 3 || f.tags.hide_3d) continue;
          const rh = +f.tags.render_height || 5, rb = +f.tags.render_min_height || 0;
          let cur = null;
          for (const g of f.geom) {
            const r = ring(g, k);
            if (r.length < 3) continue;
            const A = area(r);
            if (A <= 0) {
              if (cur && A < -80 && cur.H.length < 10) {
                const q = clip(r, S);
                if (q.length > 2) cur.H.push(q);
              }
              continue;
            }
            let x = 0, z = 0;
            for (const q of r) {
              x += q[0];
              z += q[1];
            }
            x /= r.length;
            z /= r.length;
            const s = rnd(Math.round((x + X * S) / 5) % 9973, Math.round((z + Z * S) / 5) % 9973);
            cur = null;
            let h = rh <= 5 ? cl(4.6 + Math.sqrt(A) * .17 * (.6 + .8 * s), 5, 15) : rh;
            if (A > 6e4) h = Math.max(h, 27);
            if (A < 28 || h < minH) continue;
            const q = clip(r, S);
            if (q.length < 3) continue;
            B.push(cur = { r: q, H: [], A, x, z, b: rb, h, s });
          }
        }
      }
      B.sort((a, b) => b.h - a.h);
      const P = [], N = [], W = [], I = [], lod = [0, 0, 0, 0], tall = [];
      let nv = 0;
      const v = (x, y, z, a, b, c, s, p, q, h) => {
          P.push(x / 1000, y, z / 1000);
          N.push(a * 127, b * 127, c * 127, s * 127);
          W.push(p, q, h);
          return nv++;
        },
        edge = (a, b) => (a[0] === b[0] && (a[0] === 0 || a[0] === S)) || (a[1] === b[1] && (a[1] === 0 || a[1] === S));
      const prism = (r, H, y0, y1, g, s, h) => {
        for (const R of [r, ...H]) {
          let l = 0;
          for (let i = 0; i < R.length; i++) {
            const a = R[i], b = R[(i + 1) % R.length], dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz);
            if (d < .3 || edge(a, b)) continue;
            const nx = dz / d,
              nz = -dx / d,
              lo = (y0 - g) * 1000,
              hi = (y1 - g) * 1000,
              k = v(a[0], y0, a[1], nx, 0, nz, s, l, lo, h);
            v(b[0], y0, b[1], nx, 0, nz, s, l + d, lo, h);
            v(b[0], y1, b[1], nx, 0, nz, s, l + d, hi, h);
            v(a[0], y1, a[1], nx, 0, nz, s, l, hi, h);
            I.push(k, k + 2, k + 1, k, k + 3, k + 2);
            l += d;
          }
        }
        const [Q, T] = roof(r, H), k = nv;
        for (const q of Q) v(q[0], y1, q[1], 0, 1, 0, s, 0, 0, h);
        for (let i = 0; i < T.length; i += 3) I.push(k + T[i], k + T[i + 2], k + T[i + 1]);
      };
      for (const b of B) {
        if (nv > 3e5) break;
        const g = gnd(b.x, b.z);
        prism(
          b.r,
          b.H,
          g + (b.b ? b.b / 1000 : -.004),
          g + b.h / 1000,
          g,
          b.s,
          b.h + (b.A > 32000 ? 1000 : b.A > 1700 && b.h < 24 ? 2000 : 0),
        );
        if (b.h > 24 && b.A > 260 && b.r.length < 40 && inside(b.r, b.x, b.z)) {
          const w = Math.sqrt(b.A) * (.13 + .1 * b.s),
            y = g + b.h / 1000,
            a = Math.atan2(b.r[1][1] - b.r[0][1], b.r[1][0] - b.r[0][0]),
            c = Math.cos(a) * w,
            s = Math.sin(a) * w;
          prism(
            [[b.x - c + s, b.z - s - c], [b.x + c + s, b.z + s - c], [b.x + c - s, b.z + s + c], [
              b.x - c - s,
              b.z - s + c,
            ]],
            [],
            y,
            y + .003 + .003 * b.s,
            y,
            b.s,
            4,
          );
        }
        if (b.h > 84) tall.push(b.x / 1000, g + b.h / 1000 + .002, b.z / 1000);
        if (b.h >= 45) lod[0] = I.length;
        if (b.h >= 20) lod[1] = I.length;
        if (b.h >= 10) lod[2] = I.length;
      }
      lod[3] = I.length;
      for (let i = 1; i < 4; i++) lod[i] = Math.max(lod[i], lod[i - 1]);
      // 게이트마다 비행기를 한 대씩: 가장 가까운 건물 벽에 코를 대고 선다
      const park = [];
      if (L.aeroway) {
        const k = S / L.aeroway.extent, big = B.filter((b) => b.A > 1500);
        for (const f of L.aeroway.feats) {
          if (f.type === 1 && f.tags.class === 'gate') {
            for (const g of f.geom) {
              for (const [gx, gy2] of g) {
                const x = gx * k, z = gy2 * k;
                if (x < 0 || z < 0 || x > S || z > S) continue;
                let b = 75, q = null;
                for (const o of big) {
                  for (let i = 0; i < o.r.length; i++) {
                    const a = o.r[i],
                      c = o.r[(i + 1) % o.r.length],
                      dx = c[0] - a[0],
                      dz = c[1] - a[1],
                      l2 = dx * dx + dz * dz;
                    if (l2 < 100 || edge(a, c)) continue;
                    const t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / l2, .02, .98),
                      px = a[0] + dx * t,
                      pz = a[1] + dz * t,
                      d = Math.hypot(px - x, pz - z),
                      l = Math.sqrt(l2);
                    if (d < b) {
                      b = d;
                      q = [px, pz, dz / l, -dx / l];
                    }
                  }
                }
                if (!q) {
                  continue;
                }
                const s = rnd(Math.round(x), Math.round(z)),
                  len = s < .62 ? 38 + 6 * s : 58 + 12 * (s - .62),
                  px = q[0] + q[2] * (len / 2 + 11),
                  pz = q[1] + q[3] * (len / 2 + 11),
                  sp = len * .88;
                if (
                  big.some((o) =>
                    inside(o.r, px, pz) || inside(o.r, px + q[2] * len * .5, pz + q[3] * len * .5) ||
                    inside(o.r, px - q[3] * sp / 2, pz + q[2] * sp / 2) ||
                    inside(o.r, px + q[3] * sp / 2, pz - q[2] * sp / 2)
                  ) || park.some((o) => Math.hypot(o[0] - px, o[1] - pz) < (o[4] + len) * .47) || rnd(z, x) < .14
                ) continue;
                park.push([px, pz, q[2], q[3], len, s, gnd(px, pz)]);
              }
            }
          }
        }
      }
      const o = {
        P: Float32Array.from(P),
        N: Int8Array.from(N),
        W: Float32Array.from(W),
        I: Uint32Array.from(I),
        lod,
        tall,
        park,
        img,
        nB: B.length,
      };
      return [o, [o.P.buffer, o.N.buffer, o.W.buffer, o.I.buffer, img]];
    },
  };
};
const work = (() => {
  const wait = new Map(), pool = [];
  let id = 0, solo = null;
  const alone = (k, m) => {
    solo = solo || wkFns();
    return solo[k](m).then((r) => r[0]);
  };
  try {
    const u = URL.createObjectURL(
      new Blob([
        `const W=(${wkFns})();onmessage=async e=>{const {id,k,m}=e.data;try{const [r,t]=await W[k](m);postMessage({id,r},t)}catch(x){postMessage({id,err:String(x)})}}`,
      ], { type: 'text/javascript' }),
    );
    for (let i = 0; i < (HQ ? 3 : 2); i++) {
      const w = new Worker(u);
      w.n = 0;
      w.onmessage = (e) => {
        const q = wait.get(e.data.id);
        wait.delete(e.data.id);
        w.n--;
        if (e.data.err) q[1](Error(e.data.err));
        else q[0](e.data.r);
      };
      w.onerror = () => {
        pool.length = 0;
        for (const [i, q] of wait) {
          wait.delete(i);
          alone(q[2], q[3]).then(q[0], q[1]);
        }
      };
      pool.push(w);
    }
  } catch { /* 워커를 쓸 수 없는 곳에서는 직접 한다 */ }
  return (k, m, at) => {
    if (!pool.length) return alone(k, m);
    return new Promise((ok, no) => {
      const w = at === undefined ? pool.reduce((a, b) => b.n < a.n ? b : a) : pool[at % pool.length]; // at: 같은 사진을 나눠 쓰는 일은 한 일꾼에게 몰아준다
      w.n++;
      wait.set(++id, [ok, no, k, m]);
      w.postMessage({ id, k, m });
    });
  };
})();
