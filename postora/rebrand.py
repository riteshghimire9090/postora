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

# --- 6. own logo and icons ---
MARK = ('<rect width="64" height="64" rx="16" fill="#0B5D57"/><rect x="17" y="14" width="9" height="38" rx="4.5" fill="#fff"/>'
        '<circle cx="35" cy="27" r="9.5" fill="none" stroke="#fff" stroke-width="7"/><circle cx="35" cy="27" r="3.2" fill="#FFB020"/>')
def svg(w, h, body, box="0 0 64 64"):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{box}">{body}</svg>'
WORD = '<text x="76" y="43" font-family="Plus Jakarta Sans,Arial,sans-serif" font-size="34" font-weight="700" fill="{}">Postora</text>'
pub = pathlib.Path("apps/frontend/public")
for f in ("postiz.svg", "logo.svg"): (pub / f).write_text(svg(64, 64, MARK))
for f in ("postiz-text.svg", "logo-text.svg"): (pub / f).write_text(svg(210, 64, MARK + WORD.format("#fff"), "0 0 210 64"))
jsx = MARK.replace("stroke-width", "strokeWidth")
pathlib.Path("apps/frontend/src/components/new-layout/logo.tsx").write_text(f"""'use client';

export const Logo = () => (
  <svg width="48" height="48" viewBox="0 0 64 64" role="img" aria-label="Postora" className="mt-[8px]">
    {jsx}
  </svg>
);
""")
word = WORD.format("currentColor").replace("font-family", "fontFamily").replace("font-size", "fontSize").replace("font-weight", "fontWeight")
pathlib.Path("apps/frontend/src/components/ui/logo-text.component.tsx").write_text(f"""import React from 'react';

export const LogoTextComponent = () => (
  <svg width="138" height="42" viewBox="0 0 210 64" role="img" aria-label="Postora">
    {jsx}
    {word}
  </svg>
);
""")
def png(size):
    def px(x, y):
        dx, dy = max(16 - x, x - 48, 0), max(16 - y, y - 48, 0)
        if dx * dx + dy * dy > 256: return (0, 0, 0, 0)
        d = ((x - 35) ** 2 + (y - 27) ** 2) ** .5
        if d <= 3.2: return (255, 176, 32, 255)
        if 6 <= d <= 13: return (255, 255, 255, 255)
        cy = min(max(y, 18.5), 47.5)
        if (x - 21.5) ** 2 + (y - cy) ** 2 <= 20.25: return (255, 255, 255, 255)
        return (11, 93, 87, 255)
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
print(f"rebranded {changed} files as {TAG}")
