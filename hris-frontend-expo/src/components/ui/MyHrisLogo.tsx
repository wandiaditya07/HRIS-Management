import React from 'react';
import Svg, { Path } from 'react-native-svg';

export type MyHrisLogoProps = {
  size?: number;
  /**
   * 'dark' = untuk background terang/cream (MH Espresso, busur Caramel & Chestnut)
   * 'light' = untuk background gelap/espresso (MH Cream, busur Warm Gold & Caramel)
   */
  variant?: 'dark' | 'light';
};

/**
 * Logo resmi MyHRIS (adaptasi vektor rounded dari desain #5):
 * Monogram "MH" rounded menyatu di dalam lingkaran busur terbelah.
 */
export const MyHrisLogo: React.FC<MyHrisLogoProps> = ({ size = 44, variant = 'dark' }) => {
  const mhColor = variant === 'light' ? '#FAF3EB' : '#2C1A12';
  const topArc = variant === 'light' ? '#F3C794' : '#B06A3E';
  const bottomArc = variant === 'light' ? '#C98552' : '#6F442C';

  return (
    <Svg width={size} height={size} viewBox="0 0 120 120" fill="none">
      {/* Top split circular arc */}
      <Path
        d="M 27 33 A 43 43 0 0 1 93 33"
        stroke={topArc}
        strokeWidth="5.8"
        strokeLinecap="round"
      />
      {/* Bottom split circular arc */}
      <Path
        d="M 93 87 A 43 43 0 0 1 27 87"
        stroke={bottomArc}
        strokeWidth="5.8"
        strokeLinecap="round"
      />
      {/* Bold rounded M monogram */}
      <Path
        d="M 22 73 V 48 L 42 64 L 62 48 V 73"
        stroke={mhColor}
        strokeWidth="10.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Bold rounded H right side seamlessly connected to M */}
      <Path
        d="M 62 60.5 H 95"
        stroke={mhColor}
        strokeWidth="10.2"
        strokeLinecap="round"
      />
      <Path
        d="M 95 48 V 73"
        stroke={mhColor}
        strokeWidth="10.6"
        strokeLinecap="round"
      />
    </Svg>
  );
};
