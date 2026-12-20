// Adapted from the supplied Unzipped build brief, curated by ui.debbie.
const FABRIC = `precision highp float; varying vec2 vP; uniform vec2 uR, uL; uniform float uZip, uOut, uK,
uMid, uB, uS; uniform sampler2D uTex; uniform float uStretch; float ink;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return
fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return
mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
f.y); }
float fbm(vec2 p){ return noise(p) * .72 + noise(p * 2.07 + 7.3) * .28; }
float openAt(float y){ float t = max(0., uZip - y) / uR.y; return uR.x * .45 * (1. - exp(-pow(t *
1.5, 1.55))) + uOut; }
float into(vec2 p, float side){ return side * (p.x - uR.x * .5) - openAt(p.y); } // how far inside the fabric, measured from the zip edge
float puff(vec2 p, float side){
float cx = uR.x * .5, o = openAt(p.y), e = side * (p.x - cx) - o, k = (cx - o) / cx, r = (k + .52 +
sqrt((k - .52) * (k - .52) + .02)) * .4951, u = max(e, 0.) / r, bunch = 1. - r;
float s = uS, v = p.y + (13. * sin(u / s * .0046 + .7) - u / s * .05) * s, q = fract(v / uB), row =
floor(v / uB);
float base = pow(max(4. * q * (1. - q), 0.), .5);
float big = fbm(vec2(u / s * .0095 + row * 3.7 + side * 9., q * 1.1)), pucker = fbm(vec2(u / s *
.03 + side * 5., row * 5.3 + q * .9)), seam = pow(abs(2. * q - 1.), 4.);
base *= .89 + .18 * big;
float wrinkle = noise(vec2(u/s*.075+side*12.+row*4.9+q*.9,row*1.4+q*3.));
base += base * ((pucker - .5) * .67 + (wrinkle-.5)*.195) * seam; // creases gather at the stitching and fade out towards the middle
base += bunch * (.2 * sin(u / s * .04 + big * 4. + p.y / s * .005) * base + .16 * base); // pushed aside, the jacket bunches into folds
vec4 L = texture2D(uTex, vec2(side * (u-max(0.,23.*s-20.*uK)), (p.y - uMid) / uStretch) / (uK * vec2(960., 470.)) + .5);
base *= 1. - smoothstep(.0, .39, L.g); ink = L.b;
float h = base * uB * .36 + L.r * uK * 1.08;
float er = clamp((e - 25. * s) / (52. * s), 0., 1.); return h * sqrt(1. - (1. - er) * (1. - er)) + bunch
* 20. * s * er;
}
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) +
min(max(q.x, q.y), 0.) - r; }
float soft(vec2 r, vec2 c, vec2 s, float b){ vec2 d = abs(r - c) - s; return (1. - smoothstep(0., b,
d.x)) * (1. - smoothstep(0., b, d.y)); }
vec3 studio(vec3 n){ vec3 r = reflect(vec3(0, 0, -1), n); vec2 q = r.xy - uL * .16; return
vec3(1., .985, .96) * (soft(q, vec2(-.1, .7), vec2(.5, .024), .24) * .38 + soft(q, vec2(-.1, .42),
vec2(.7, .1), .34) * .044 + soft(q, vec2(-.78, .1), vec2(.03, .3), .16) * .3 + soft(q, vec2(.3, -.72),
vec2(.5, .02), .20) * .074); }
void main(){
vec2 p = vP; float cx = uR.x * .5, s = uS, side = p.x < cx ? -1. : 1., e = into(p, side), eps =
1.08;
float sl = (openAt(p.y + 1.) - openAt(p.y - 1.)) * .5, len = sqrt(1. + sl * sl);
vec3 col = vec3(0); float a = 0.;
// the gap: a soft shadow from the jacket falls on the lining
float dl = into(vec2(p.x, p.y), -1.), dr = into(p, 1.), gap = openAt(p.y);
a = clamp(.62 * exp(dl / (54. * s)) * step(dl, 0.) + .4 * exp(dr / (34. * s)) * step(dr, 0.), 0., .8) *
smoothstep(0., 8. * s, gap);
col = vec3(.03, .05, .2) * a;
if (e > -1.){
float hx = puff(p + vec2(eps, 0), side), hy = puff(p + vec2(0, eps), side), h = puff(p, side),
word = smoothstep(.43, .57, ink);
vec3 n = normalize(vec3(-(hx - h) / eps, (hy - h) / eps, 1.));
float low = clamp(h / (uB * .36), 0., 1.), key = clamp(dot(n, normalize(vec3(-.42 + uL.x *
.25, .62 + uL.y * .2, .66))), 0., 1.);
vec3 deep = vec3(.25, .014, .001), mid = vec3(1., .079, .004), hot = vec3(1., .235, .035);
vec3 c = mix(deep, mid, smoothstep(-.02, .6, key * (.42 + .58 * low))); c = mix(c, hot,
smoothstep(.66, 1., key) * .62);
vec3 w = mix(vec3(.05, .19, .52), vec3(.5, .74, 1.), smoothstep(-.05, .62, key * (.5 + .5 *
low))); w = mix(w, vec3(.82, .93, 1.), smoothstep(.7, 1., key) * .8); c = mix(c, w, word); // the letters are cut from the lining
c += mix(vec3(1., .2, .04), vec3(.3, .55, 1.), word) * pow(1. - n.z, 2.) * .16 *
low; // light glowing through the thin, stretched parts
c *= .95 + .05 * step(.12, min(fract(p.x / (5. * s)), fract(p.y / (5. * s)))); // ripstop weave
c += studio(n) * (.14 + .86 * smoothstep(.05,.78,low)) * (1. + .5*word);
// zip tape, with a line of stitching beside it
float nd = e / len, tape = 1. - smoothstep(22. * s, 25. * s, nd), along = p.y + e * sl / (len *
len);
vec3 t = vec3(.012, .02, .115) * (.8 + .5 * noise(vec2(nd * .5, along * .9) / s)); c = mix(c, t,
tape);
float st = box(vec2(nd - 33. * s, mod(along, 15. * s) - 7.5 * s), vec2(1.5, 4.8) * s, 1.4 * s); c
= mix(c, vec3(1., .5, .25), (1. - smoothstep(-.6, .8, st)) * .85);
float m = smoothstep(-1., .6, e); col = mix(col, c, m); a = mix(a, 1., m);
}
// metal teeth from both sides; below the slider they lock together
for (int i = 0; i < 2; i++){
float sd = i == 0 ? -1. : 1., ee = into(p, sd); if (ee < -14. * s || ee > 16. * s * len) continue;
float nd = ee / len, al = p.y + ee * sl / (len * len), P = 15. * s, y = mod(al + (sd > 0. ? P * .5 :
0.), P) - P * .5;
float d = box(vec2(nd - 2.2 * s, y), vec2(8.6, 4.5) * s, 2.4 * s), shade = box(vec2(nd - 2.2 *
s, y - 2.4 * s), vec2(9., 4.8) * s, 2.6 * s);
float sh = (1. - smoothstep(-1., 2.4 * s, shade)) * .55; col *= 1. - sh; a = max(a, sh);
float on = 1. - smoothstep(-.5, .6, d); vec3 mt = mix(vec3(.2, .24, .33), vec3(.93, .96, 1.),
(1.-smoothstep(-3.4 * s,3.6 * s,y))) * (.78 + .22 * (1.-smoothstep(-2.2 * s,0.,d))); mt +=
(1.-smoothstep(0.,1.3*s,abs(y+2.2*s))) * .45;
col = mix(col, mt, on); a = max(a, on);
}
gl_FragColor = vec4(pow(clamp(col, 0., 1.), vec3(1. / 2.2)), a);
}
`;
