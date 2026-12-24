#!/usr/bin/env python3
"""Turns a clean Postiz release into Postora. Run once from the repo root on an unmodified tag.
Every code edit asserts that it matched, so an upstream change stops the script instead of being missed."""
import pathlib, re, struct, sys, zlib

TAG = sys.argv[1]  # the Postora tag this tree will be published under
SITE = "https://postora.precise.com.np"
SOURCE = f"https://github.com/riteshghimire9090/postora/tree/{TAG}"

# --- 1. visible name -------------------------------------------------------
# These lines talk about Postiz's own products (CLI, extension, cloud, relay), so the name stays true there.
KEEP = re.compile(r"Postiz CLI|Postiz Cloud|browser extension|chromewebstore|Postiz skill|open-source!")
SKIP = {"mcp.relay.service.ts", "testomonials.tsx", "self.hosted.component.tsx"}
changed = 0
for root in ("apps/frontend/src", "apps/backend/src", "apps/orchestrator/src", "libraries"):
    for p in pathlib.Path(root).rglob("*"):
        if p.suffix not in (".ts", ".tsx", ".json") or "node_modules" in p.parts or p.name in SKIP:
            continue
        old = p.read_text()
        new = "".join(
            l if KEEP.search(l) else l.replace("(+https://postiz.com)", f"(+{SITE})").replace("Postiz", "Postora")
            for l in old.splitlines(True)
        )
        if new != old:
            p.write_text(new); changed += 1
assert changed > 50, changed

def edit(path, *pairs):
    p = pathlib.Path(path); s = p.read_text()
    for a, b, n in pairs:
        assert s.count(a) == n, f"{path}: expected {n} of {a[:60]!r}, found {s.count(a)}"
        s = s.replace(a, b)
    p.write_text(s)

# --- 2. sign-up page: own legal links, no borrowed user counts or testimonials ---
edit("apps/frontend/src/components/auth/register.tsx",
     ("https://postiz.com/terms", "/terms", 1), ("https://postiz.com/privacy", "/privacy", 1))
p = pathlib.Path("apps/frontend/src/app/(app)/auth/layout.tsx"); s = p.read_text()
s, n = re.subn(r'          <div className="text-center">\n            Over .*?<TestimonialComponent />\n',
    '          <div className="text-center">\n            Plan once.\n            <br />\n            Post everywhere you choose.\n          </div>\n',
    s, flags=re.S); assert n == 1
s, n = re.subn(r"import \{ TestimonialComponent \}.*\n", "", s); assert n == 1
a = '            <div className="flex">{children}</div>\n'; assert s.count(a) == 1
s = s.replace(a, a + f'''            <div className="text-[12px] opacity-70 flex gap-[12px]">
              <a className="underline" href="/terms">Terms</a>
              <a className="underline" href="/privacy">Privacy</a>
              <a className="underline" href="{SOURCE}">Source code (AGPL-3.0, based on Postiz)</a>
            </div>
''')
p.write_text(s)

# --- 3. AGPL section 13: source offer inside the app, on every page ---
a = "                          <NotificationComponent />\n"
edit("apps/frontend/src/components/new-layout/layout.component.tsx", (a, a + f'''                          <a
                            className="text-[12px] underline hover:text-newTextColor"
                            href="{SOURCE}"
                            target="_blank"
                          >
                            Source
                          </a>
''', 1))

# --- 4. rate limits on the public auth routes (upstream has none) ---
G = "  @UseGuards(ThrottlerRealIpGuard)\n  @Throttle({{ default: {{ limit: {}, ttl: 3600000 }} }})\n"
edit("apps/backend/src/api/routes/auth.controller.ts",
     *[(f"  @Post('/{r}')\n", G.format(l) + f"  @Post('/{r}')\n", 1)
       for r, l in (("register", 10), ("login", 30), ("forgot", 5), ("forgot-return", 10), ("activate", 20), ("resend-activation", 5))])

# --- 5. upload limits: 95 MB per video (Cloudflare stops at 100) and a quota per workspace ---
edit("libraries/nestjs-libraries/src/upload/custom.upload.validation.ts",
     ("return 1024 * 1024 * 1024; // 1 GB", "return 95 * 1024 * 1024; // 95 MB, below Cloudflare's 100 MB request limit", 1))
edit("libraries/nestjs-libraries/src/database/prisma/media/media.repository.ts",
     ("saveFile(org: string, fileName: string, filePath: string, originalName?: string) {",
      """async usedBytes(org: string) {
    const { _sum } = await this._media.model.media.aggregate({
      where: { organizationId: org },
      _sum: { fileSize: true },
    });
    return _sum.fileSize || 0;
  }

  saveFile(
    org: string,
    fileName: string,
    filePath: string,
    originalName?: string,
    fileSize = 0
  ) {""", 1),
     ("        originalName: originalName || null,\n      },\n",
      "        originalName: originalName || null,\n        fileSize,\n      },\n", 1))
edit("libraries/nestjs-libraries/src/database/prisma/media/media.service.ts",
     ("  saveFile(\n    org: string,", "  async saveFile(\n    org: string,", 1),
     ("""    return this._mediaRepository.saveFile(
      org,
      fileName,
      filePath,
      originalName
    );""", """    const fileSize = localFileSize(filePath);
    const quota = Number(process.env.MEDIA_QUOTA_MB || 0) * 1024 * 1024;
    // shortcut: two uploads at the same moment can both pass, add a lock if quotas are ever billed
    if (
      quota &&
      (await this._mediaRepository.usedBytes(org)) + fileSize > quota
    ) {
      await this.storage.removeFile(filePath);
      throw new BadRequestException('Your workspace storage is full.');
    }
    return this._mediaRepository.saveFile(
      org,
      fileName,
      filePath,
      originalName,
      fileSize
    );""", 1),
     ("@Injectable()\nexport class MediaService", """// size on disk of a file kept in local storage, 0 for any other storage
export const localFileSize = (url: string) => {
  const prefix = `${process.env.FRONTEND_URL}/uploads/`;
  if (process.env.STORAGE_PROVIDER !== 'local' || !url.startsWith(prefix)) {
    return 0;
  }
  return statSync(join(process.env.UPLOAD_DIRECTORY!, url.slice(prefix.length)))
    .size;
};

@Injectable()
export class MediaService""", 1))
p = pathlib.Path("libraries/nestjs-libraries/src/database/prisma/media/media.service.ts"); s = p.read_text()
assert "from 'fs'" not in s
s = re.sub(r"import \{ extname \} from 'path';", "import { extname, join } from 'path';\nimport { statSync } from 'fs';", s)
assert "statSync } from" in s, "path import changed upstream"
p.write_text(s)

# --- 6. own logo: a P whose bowl is a clock ---
MARK = ('<rect width="64" height="64" rx="14" fill="#0D1B2A"/><rect x="16" y="13" width="8" height="38" rx="4" fill="#EEF1F0"/>'
        '<circle cx="36" cy="27" r="11" fill="none" stroke="#EEF1F0" stroke-width="6"/>'
        '<path d="M36 21v6l4 3" fill="none" stroke="#D7A55C" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>')
def svg(w, h, body, box="0 0 64 64"):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{box}">{body}</svg>'
WORD = '<text x="78" y="44" font-family="Plus Jakarta Sans,Arial,sans-serif" font-size="35" font-weight="700" fill="{}">Postora</text>'
pub = pathlib.Path("apps/frontend/public")
for f in ("postiz.svg", "logo.svg"): (pub / f).write_text(svg(64, 64, MARK))
for f in ("postiz-text.svg", "logo-text.svg"): (pub / f).write_text(svg(214, 64, MARK + WORD.format("#EEF1F0"), "0 0 214 64"))
def tojsx(x): return re.sub(r"(stroke|font)-(\w)", lambda m: m[1] + m[2].upper(), x)
LINE = 'stroke="#EEF1F0" strokeOpacity="0.25"'
pathlib.Path("apps/frontend/src/components/new-layout/logo.tsx").write_text(f"""'use client';

export const Logo = () => (
  <div className="mt-[6px] flex items-center gap-[10px] wide:w-full wide:px-[8px]">
    <svg width="44" height="44" viewBox="0 0 64 64" role="img" aria-label="Postora" className="shrink-0">
      {tojsx(MARK)}
      <rect x="0.5" y="0.5" width="63" height="63" rx="13.5" fill="none" {LINE} />
    </svg>
    <span className="hidden wide:block text-[21px] font-[700] -tracking-[0.4px]" aria-hidden="true">
      Postora
    </span>
  </div>
);
""")
pathlib.Path("apps/frontend/src/components/ui/logo-text.component.tsx").write_text(f"""import React from 'react';

export const LogoTextComponent = () => (
  <svg width="147" height="44" viewBox="0 0 214 64" role="img" aria-label="Postora">
    {tojsx(MARK)}
    <rect x="0.5" y="0.5" width="63" height="63" rx="13.5" fill="none" {LINE} />
    {tojsx(WORD.format("currentColor"))}
  </svg>
);
""")
def seg(x, y, x1, y1, x2, y2):
    t = max(0, min(1, ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)))
    return ((x - x1 - t * (x2 - x1)) ** 2 + (y - y1 - t * (y2 - y1)) ** 2) ** .5
def png(size):
    def px(x, y):
        dx, dy = max(14 - x, x - 50, 0), max(14 - y, y - 50, 0)
        if dx * dx + dy * dy > 196: return (0, 0, 0, 0)
        if min(seg(x, y, 36, 21, 36, 27), seg(x, y, 36, 27, 40, 30)) <= 1.6: return (215, 165, 92, 255)
        if 8 <= ((x - 36) ** 2 + (y - 27) ** 2) ** .5 <= 14 or seg(x, y, 20, 17, 20, 47) <= 4: return (238, 241, 240, 255)
        return (13, 27, 42, 255)
    rows = b""
    for j in range(size):
        rows += b"\0"
        for i in range(size):
            c = [px((i + (a + .5) / 4) * 64 / size, (j + (b + .5) / 4) * 64 / size) for a in range(4) for b in range(4)]
            al = sum(v[3] for v in c)
            rows += bytes([*(sum(v[k] * v[3] for v in c) // al if al else 0 for k in range(3)), al // 16])
    ch = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    return b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)) + ch(b"IDAT", zlib.compress(rows, 9)) + ch(b"IEND", b"")
for f in ("favicon.png", "postiz-fav.png"): (pub / f).write_bytes(png(48))
i32 = png(32)
(pub / "favicon.ico").write_bytes(struct.pack("<HHH", 0, 1, 1) + struct.pack("<BBBBHHII", 32, 32, 0, 0, 1, 32, len(i32), 22) + i32)

# --- 7. colours: Precise navy and brass, with teal for actions ---
HEX = {"612bd3": "0f7285", "612ad5": "0f7285", "7236f1": "15879c", "5826c2": "0b5566", "8155dd": "3a93a3", "7950f2": "15879c",
       "832ad5": "0f7285", "4f46e5": "0f7285", "262373": "0b5566", "291259": "0b3440", "b69dec": "9fd0d8", "cebdf2": "c3e3e8",
       "8b90ff": "5fb0be", "b7c1ff": "b5dce2", "8b5cf6": "15879c", "622aff": "0f7285", "7c3aff": "15879c", "9d6eff": "3a93a3",
       "aa0fa4": "0b5566", "d82d7e": "9a6426", "fc69ff": "d7a55c", "0e0e0e": "0a1522", "1a1919": "0f1e2e", "090b13": "0d1b2a", "080b13": "0d1b2a"}
rx = re.compile("#(" + "|".join(HEX) + r")\b", re.I)
n = 0
for root in ("apps/frontend/src", "libraries/react-shared-libraries/src"):
    for p in pathlib.Path(root).rglob("*"):
        if p.suffix in (".tsx", ".ts", ".scss") and "node_modules" not in p.parts:
            t = p.read_text(); u = rx.sub(lambda m: "#" + HEX[m[1].lower()], t)
            if u != t: p.write_text(u); n += 1
assert n > 25, n
THEME = {
 "dark": dict(settings="16283b", border="1d3247", sep="35506a", bgLineColor="16283b", textItemFocused="0d1b2a", textItemBlur="93a7b8",
   boxFocused="e7c48d", blockSeparator="1d3247", **{"btn-simple": "1c3146", "box-hover": "14263a", "table-border": "1f354b", "table-header": "12233a",
   "table-text": "9db0c0", "table-text-focused": "e0b16b", "small-strips": "0f1e2e", "big-strips": "0d1a29", "col-color": "1a2e43", "menu-dots": "6d8296"}),
 "light": {"back-drop": "0d1b2a", "settings": "e6ebea", "sep": "cfd8d6", "border": "e1e7e5", "bgColor": "eef1f0", "bgLineColor": "dfe5e4",
   "textItemFocused": "0b5566", "textItemBlur": "56666f", "boxFocused": "dcedef", "blockSeparator": "e8edec", "btn-simple": "e6ebea", "btn-text": "0d1b2a",
   "box-hover": "f3f6f5", "table-border": "dfe5e4", "table-header": "f3f6f5", "table-text": "5c6b73", "table-text-focused": "8a5a16", "big-strips": "f3f6f5", "col-color": "e9eeed"}}
p = pathlib.Path("apps/frontend/src/app/colors.scss"); s = p.read_text()
cut = s.index(".light {"); head, rest = s[:cut], s[cut:]
def paint(block, vals):
    for k, v in vals.items():
        block, c = re.subn(rf"(--new-{k}: )#[0-9a-fA-F]+;", rf"\g<1>#{v};", block, count=1); assert c == 1, k
    return block
p.write_text(paint(head, THEME["dark"]) + paint(rest, THEME["light"]))
edit("libraries/nestjs-libraries/src/services/email.service.ts", ("#e6f2ff, #f0e6ff", "#eef1f0, #f4e9d6", 1))
# light theme by default, everywhere the cookie is read
n = 0
for p in pathlib.Path("apps/frontend/src").rglob("*.tsx"):
    t = p.read_text()
    if "useCookie('mode', 'dark')" in t: p.write_text(t.replace("useCookie('mode', 'dark')", "useCookie('mode', 'light')")); n += 1
assert n >= 5, n

# --- 8. menu: wide with readable labels on large screens ---
edit("apps/frontend/tailwind.config.cjs", ("        xs: {\n", "        wide: {\n          raw: '(min-width: 1301px)',\n        },\n        xs: {\n", 1))
edit("apps/frontend/src/components/new-layout/layout.component.tsx",
     ("bg-newBgColorInner w-[80px] rounded-[12px]", "bg-newBgColorInner w-[80px] wide:w-[212px] shrink-0 rounded-[12px]", 1),
     ("'fixed h-full w-[64px] start-[20px]", "'fixed h-full w-[64px] wide:w-[196px] start-[20px]", 1))
edit("apps/frontend/src/components/new-layout/menu-item.tsx",
     ("rounded-[12px] hover:text", "rounded-[10px] wide:flex-row wide:justify-start wide:h-[44px] wide:px-[12px] wide:gap-[12px] hover:text", 1),
     ("leading-[1.1] text-center", "leading-[1.1] text-center wide:text-[14px] wide:leading-[1.3] wide:text-start wide:w-auto wide:flex-1 wide:shrink wide:min-w-0", 1))
LABEL = '<div className="hidden wide:block px-[12px] text-[12px] font-[600] text-textItemBlur">{}</div>\n'
edit("apps/frontend/src/components/layout/top.menu.tsx",
     ('      <div className="flex flex-1 flex-col minCustom:gap-[20px] custom:gap-[8px] blurMe">\n',
      '      <div className="flex flex-1 flex-col minCustom:gap-[20px] custom:gap-[8px] wide:gap-[4px] blurMe">\n        ' + LABEL.format("Plan and publish"), 1),
     ('      <div className="flex flex-col minCustom:gap-[20px] custom:gap-[8px] blurMe">\n',
      '      <div className="flex flex-col minCustom:gap-[20px] custom:gap-[8px] wide:gap-[4px] blurMe">\n        ' + LABEL.format("Your workspace"), 1))

# --- 9. sign-in page: a planned day in place of the plain text ---
edit("apps/frontend/src/app/(app)/auth/layout.tsx", ("""          <div className="text-center">
            Plan once.
            <br />
            Post everywhere you choose.
          </div>
""", """          <div className="w-full max-w-[520px] px-[24px]">
            <div className="font-[700] leading-[1.15] -tracking-[1px]">
              Your week, already planned.
            </div>
            <ol className="mt-[36px] text-[16px] border-s border-[#35506a]">
              {[
                ['08:15', 'Shop opening video', 'TikTok, Instagram'],
                ['12:30', 'How we make momo', 'YouTube, Facebook'],
                ['18:00', 'Weekend offer', 'Instagram, Facebook'],
              ].map(([time, title, where]) => (
                <li key={time} className="relative ps-[28px] pb-[28px]">
                  <span className="absolute -start-[5px] top-[8px] w-[9px] h-[9px] rounded-full bg-[#d7a55c]" />
                  <div className="text-[#d7a55c] font-[600] tabular-nums">{time}</div>
                  <div className="font-[600]">{title}</div>
                  <div className="text-[#9db0c0] text-[14px]">{where}</div>
                </li>
              ))}
            </ol>
          </div>
""", 1))
print(f"rebranded {changed} files as {TAG}")
