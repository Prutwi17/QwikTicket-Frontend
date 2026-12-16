import type { ReactNode } from "react";
import { BrandLockup } from "./BrandLogo";

interface AuthShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer: ReactNode;
}

/**
 * Clean centered obsidian auth card shared by Sign In and Sign Up.
 */
export default function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="auth-stage">
      <section className="auth-card-clean">
        <div className="auth-brand-head">
          <BrandLockup layout="stacked" markHeight={48} />
        </div>
        <header className="auth-form-head">
          <h1>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
        </header>
        {children}
        <div className="auth-form-foot">{footer}</div>
      </section>
    </div>
  );
}
