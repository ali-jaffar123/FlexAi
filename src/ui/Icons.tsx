import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

type P = { size?: number; color?: string; stroke?: number };
const wrap = (children: (c: string, w: number) => React.ReactNode) =>
  function Icon({ size = 22, color = '#fff', stroke = 2 }: P) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        {children(color, stroke)}
      </Svg>
    );
  };
const L = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const DumbbellIcon = wrap((c, w) => <Path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11" stroke={c} strokeWidth={w} {...L} />);
export const FlameIcon = wrap((c, w) => <Path d="M12 3c.8 3.6 5 5.4 5 10a5 5 0 0 1-10 0c0-2 .9-3.2 2-4.2.1 1.9 1 2.9 2 3C10.6 8.4 10.6 5.6 12 3z" stroke={c} strokeWidth={w} {...L} />);
export const ChatIcon = wrap((c, w) => <Path d="M4 5.5h16v11H9.5L5 20v-3.5H4v-11z" stroke={c} strokeWidth={w} {...L} />);
export const SendIcon = wrap((c, w) => <Path d="M4 12 20 4l-4.5 16-3.5-6.5L4 12zM12 13.5 20 4" stroke={c} strokeWidth={w} {...L} />);
export const ChevronIcon = wrap((c, w) => <Path d="M9 6l6 6-6 6" stroke={c} strokeWidth={w} {...L} />);
export const PlusIcon = wrap((c, w) => <Path d="M12 5v14M5 12h14" stroke={c} strokeWidth={w} {...L} />);
export const MinusIcon = wrap((c, w) => <Path d="M5 12h14" stroke={c} strokeWidth={w} {...L} />);
export const BoltIcon = wrap((c, w) => <Path d="M13 3 5 14h6l-1 7 8-11h-6l1-7z" stroke={c} strokeWidth={w} {...L} />);
export const ClockIcon = wrap((c, w) => (
  <>
    <Circle cx="12" cy="12" r="8.5" stroke={c} strokeWidth={w} />
    <Path d="M12 7.5V12l3 2" stroke={c} strokeWidth={w} {...L} />
  </>
));
export const SparkIcon = wrap((c, w) => <Path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3zM18.5 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7.7-2z" stroke={c} strokeWidth={w} {...L} />);
export const UserIcon = wrap((c, w) => (
  <>
    <Circle cx="12" cy="8" r="3.5" stroke={c} strokeWidth={w} />
    <Path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5" stroke={c} strokeWidth={w} {...L} />
  </>
));
