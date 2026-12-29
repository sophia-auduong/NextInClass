"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** A page section that opens and closes from its heading. Starts open. A link to its id opens it again. */
export default function Fold({ title, id, className, children }: { title: string; id?: string; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (!id) return;
    const show = () => { if (box.current) box.current.open = true; };
    const click = (e: MouseEvent) => { if ((e.target as Element).closest?.(`a[href="#${id}"]`)) show(); };
    if (location.hash === `#${id}`) show();
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [id]);
  return <section id={id} className={className} aria-label={title}><details className="fold" open ref={box}><summary><h2>{title}</h2><span aria-hidden="true" /></summary><div>{children}</div></details></section>;
}
