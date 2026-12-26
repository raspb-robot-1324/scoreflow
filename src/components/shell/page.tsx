/** Title on the campus wallpaper, windows on the desktop below it. */
export function Page({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="relative pb-14">
      {/* eslint-disable-next-line @next/next/no-img-element -- a 1:1 pixel image */}
      <img
        src="/desktop/wall.png"
        alt=""
        className="wall absolute inset-x-0 top-0 h-[190px] w-full object-[50%_55%] md:h-[250px]"
      />
      <div className="relative mx-auto max-w-desk px-gutter pt-7 md:pt-10">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <h1 className="hero-text text-[clamp(54px,9vw,104px)]">{title}</h1>
          {actions}
        </div>
        <div className="mt-7 grid gap-6 md:mt-9 md:gap-7">{children}</div>
      </div>
    </main>
  );
}

/** One window in the middle of the desktop: signing in, codes, messages. */
export function Desktop({ children }: { children: React.ReactNode }) {
  return (
    <main className="relative grid min-h-[calc(100svh-var(--nav)-var(--task))] place-items-center px-gutter py-10">
      {/* eslint-disable-next-line @next/next/no-img-element -- a 1:1 pixel image */}
      <img src="/desktop/wall.png" alt="" className="wall absolute inset-0 h-full w-full object-[50%_62%]" />
      <div className="relative w-full max-w-[520px]">{children}</div>
    </main>
  );
}

/** The website's last screen, for when it's over. */
export function OffScreen({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) {
  return (
    <main className="grid min-h-[calc(100svh-var(--nav)-var(--task))] place-items-center bg-black px-gutter py-20 text-center text-white [&_:focus-visible]:outline-white">
      <div>
        <h1 className="mx-auto max-w-[12em] text-[clamp(44px,7.6vw,104px)]">{title}</h1>
        <p className="mt-6 font-px text-[clamp(26px,2.6vw,38px)] leading-tight">{text}</p>
        {children && <div className="mt-9 flex flex-wrap justify-center gap-2.5">{children}</div>}
      </div>
    </main>
  );
}
