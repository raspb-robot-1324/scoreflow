import { cx } from "@/lib/cx";

/** The website's window. `aside` sits at the right end of the title bar. */
export function Window({
  title,
  as: Heading = "h2",
  aside,
  id,
  className,
  bodyClassName,
  children,
}: {
  title: React.ReactNode;
  as?: "h1" | "h2" | "h3";
  aside?: React.ReactNode;
  id?: string;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={cx("win", className)}>
      <header className="win-bar">
        <Heading className="win-title">{title}</Heading>
        {aside}
      </header>
      <div className={cx("win-body", bodyClassName)}>{children}</div>
    </section>
  );
}
