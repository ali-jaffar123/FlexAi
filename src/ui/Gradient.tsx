import React, { useRef } from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

let counter = 0;
type Pt = { x: number; y: number };

/** Gradient background without extra libraries (react-native-svg is already installed). */
export default function Gradient({ colors, start = { x: 0, y: 0 }, end = { x: 1, y: 1 }, style, children }: {
  colors: string[]; start?: Pt; end?: Pt; style?: StyleProp<ViewStyle>; children?: React.ReactNode;
}) {
  const id = useRef(`grad${++counter}`).current;
  return (
    <View style={[{ overflow: 'hidden' }, style]}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id={id} x1={start.x} y1={start.y} x2={end.x} y2={end.y}>
            {colors.map((c, i) => <Stop key={i} offset={colors.length === 1 ? 0 : i / (colors.length - 1)} stopColor={c} />)}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
      {children}
    </View>
  );
}
