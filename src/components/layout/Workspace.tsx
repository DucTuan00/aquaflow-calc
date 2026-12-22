import { Splitter } from 'antd';
import { type ReactNode, useSyncExternalStore } from 'react';

const WIDE_QUERY = '(min-width: 992px)';

function subscribe(onChange: () => void) {
  const media = window.matchMedia(WIDE_QUERY);
  media.addEventListener('change', onChange);
  return () => media.removeEventListener('change', onChange);
}

const isWide = () => window.matchMedia(WIDE_QUERY).matches;

/** Chia đôi 35/65; dưới 992px thì xếp dọc. */
export function Workspace({ left, right }: { left: ReactNode; right: ReactNode }) {
  const wide = useSyncExternalStore(subscribe, isWide);

  if (!wide) {
    return (
      <div className="stacked">
        <div className="panel-left">{left}</div>
        <div className="panel-right">{right}</div>
      </div>
    );
  }

  return (
    <Splitter style={{ height: '100%' }}>
      <Splitter.Panel defaultSize="35%" min={320} max="50%">
        <div className="panel-left">{left}</div>
      </Splitter.Panel>
      <Splitter.Panel min={480}>
        <div className="panel-right">{right}</div>
      </Splitter.Panel>
    </Splitter>
  );
}
