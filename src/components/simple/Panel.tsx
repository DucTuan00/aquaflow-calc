// Khung lớn của một màn hình (đầu khung tô màu kèm biểu tượng tròn) và tiêu đề thẻ có biểu tượng.
import type { ReactNode } from 'react';

export type Tone = 'blue' | 'green';

interface PanelProps {
  tone?: Tone;
  icon: ReactNode;
  title: string;
  subtitle?: ReactNode;
  extra?: ReactNode;
  children: ReactNode;
}

export function Panel({ tone = 'blue', icon, title, subtitle, extra, children }: PanelProps) {
  return (
    <section className={`panel tone-${tone}`}>
      <div className="panel-head">
        <span className="panel-icon" aria-hidden="true">
          {icon}
        </span>
        <div className="panel-titles">
          <h2 className="panel-title">{title}</h2>
          {subtitle && <div className="panel-sub">{subtitle}</div>}
        </div>
        {extra && <div className="panel-extra">{extra}</div>}
      </div>
      <div className="panel-body">{children}</div>
    </section>
  );
}

export function CardTitle({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="card-title">
      <span className="card-icon" aria-hidden="true">
        {icon}
      </span>
      {children}
    </span>
  );
}
