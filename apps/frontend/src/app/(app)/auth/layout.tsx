import { getT } from '@gitroom/react/translation/get.translation.service.backend';

export const dynamic = 'force-dynamic';
import { ReactNode } from 'react';
import loadDynamic from 'next/dynamic';
import { AttributionComponent } from '@gitroom/frontend/components/auth/attribution.component';
import { LogoTextComponent } from '@gitroom/frontend/components/ui/logo-text.component';
import { MantineWrapper } from '@gitroom/react/helpers/mantine.wrapper';
import { Toaster } from '@gitroom/react/toaster/toaster';
const ReturnUrlComponent = loadDynamic(() => import('./return.url.component'));
export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const t = await getT();

  return (
    <MantineWrapper>
      <Toaster />
      <div className="dark bg-[#0a1522] flex flex-1 p-[12px] gap-[12px] min-h-screen w-screen text-white">
        {/*<style>{`html, body {overflow-x: hidden;}`}</style>*/}
        <ReturnUrlComponent />
        <AttributionComponent />
        <div className="flex flex-col py-[40px] px-[20px] flex-1 lg:w-[600px] lg:flex-none rounded-[12px] text-white p-[12px] bg-[#0f1e2e]">
          <div className="w-full max-w-[440px] mx-auto justify-center gap-[20px] h-full flex flex-col text-white">
            <LogoTextComponent />
            <div className="flex">{children}</div>
            <div className="text-[12px] opacity-70 flex gap-[12px]">
              <a className="underline" href="/terms">Terms</a>
              <a className="underline" href="/privacy">Privacy</a>
              <a className="underline" href="https://github.com/riteshghimire9090/postora/tree/v2.31.0-postora.3">Source code (AGPL-3.0, based on Postiz)</a>
            </div>
          </div>
        </div>
        <div className="text-[36px] flex-1 pt-[88px] hidden lg:flex flex-col items-center">
          <div className="w-full max-w-[520px] px-[24px]">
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
        </div>
      </div>
    </MantineWrapper>
  );
}
