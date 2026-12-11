import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G } from 'react-native-svg';

/** Circular progress ring with content in the middle. progress: 0..1 */
export default function Ring({ size = 170, stroke = 14, progress, color, track = '#1B2440', children }: {
  size?: number; stroke?: number; progress: number; color: string; track?: string; children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress));
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none"
            strokeDasharray={`${C}`} strokeDashoffset={C * (1 - p)} strokeLinecap="round" />
        </G>
      </Svg>
      {children}
    </View>
  );
}
