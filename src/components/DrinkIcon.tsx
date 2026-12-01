import React from 'react';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

import { DrinkIconKey } from '@/types/models';

interface DrinkIconProps {
  icon: DrinkIconKey;
  liquidColor?: string;
  strokeColor: string;
  size?: number;
}

/**
 * Clean, minimal geometric line-art drink depictions with a soft liquid fill.
 */
export function DrinkIcon({
  icon,
  liquidColor = '#F5B041',
  strokeColor,
  size = 32,
}: DrinkIconProps) {
  const sw = 1.75;

  switch (icon) {
    case 'pint':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path d="M8.8 11.5H23.2L21.5 27H10.5L8.8 11.5Z" fill={liquidColor} opacity={0.85} />
          <Path
            d="M8 6H24L21.6 27.5C21.5 28.3 20.8 29 20 29H12C11.2 29 10.5 28.3 10.4 27.5L8 6Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Path
            d="M9 11.5C11 10.5 13 12.2 16 11.2C19 10.2 21 12 23 11.5"
            stroke={strokeColor}
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'bottle':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path
            d="M11 15.5H21V27C21 28.1 20.1 29 19 29H13C11.9 29 11 28.1 11 27V15.5Z"
            fill={liquidColor}
            opacity={0.85}
          />
          <Path
            d="M14 3H18V9L21 13.5V27C21 28.1 20.1 29 19 29H13C11.9 29 11 28.1 11 27V13.5L14 9V3Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Line x1="13" y1="3" x2="19" y2="3" stroke={strokeColor} strokeWidth={sw} strokeLinecap="round" />
          <Rect x="12.5" y="18" width="7" height="5" rx="1" stroke={strokeColor} strokeWidth={1.3} fill="none" />
        </Svg>
      );

    case 'soju':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path
            d="M10.5 13.5C10.5 11.5 13.5 10 13.5 8.5V4.5H18.5V8.5C18.5 10 21.5 11.5 21.5 13.5V27C21.5 28.1 20.6 29 19.5 29H12.5C11.4 29 10.5 28.1 10.5 27V13.5Z"
            fill={liquidColor}
            opacity={0.75}
          />
          <Path
            d="M13.5 4.5H18.5V8.5C18.5 10 21.5 11.5 21.5 13.5V27C21.5 28.1 20.6 29 19.5 29H12.5C11.4 29 10.5 28.1 10.5 27V13.5C10.5 11.5 13.5 10 13.5 8.5V4.5Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Rect x="13" y="2.5" width="6" height="2.2" rx="0.8" fill={strokeColor} />
          <Rect x="12" y="16.5" width="8" height="6.5" rx="1.2" fill="#FFFFFF" opacity={0.85} />
        </Svg>
      );

    case 'can':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Rect x="9.5" y="9" width="13" height="17.5" rx="1.5" fill={liquidColor} opacity={0.8} />
          <Path
            d="M11 5.5H21L22.5 8.5V26.5C22.5 27.9 21.4 29 20 29H12C10.6 29 9.5 27.9 9.5 26.5V8.5L11 5.5Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Line x1="10" y1="8.5" x2="22" y2="8.5" stroke={strokeColor} strokeWidth={1.3} />
          <Line x1="15" y1="3.5" x2="18.5" y2="3.5" stroke={strokeColor} strokeWidth={1.6} strokeLinecap="round" />
        </Svg>
      );

    case 'wine':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path
            d="M10.2 12H21.8C21.5 16.5 19 19 16 19C13 19 10.5 16.5 10.2 12Z"
            fill={liquidColor}
            opacity={0.85}
          />
          <Path
            d="M10.5 4.5H21.5L22 11C22 16 19.3 19.2 16 19.2C12.7 19.2 10 16 10 11L10.5 4.5Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Line x1="16" y1="19.2" x2="16" y2="28" stroke={strokeColor} strokeWidth={sw} />
          <Line x1="11.5" y1="28.2" x2="20.5" y2="28.2" stroke={strokeColor} strokeWidth={sw} strokeLinecap="round" />
        </Svg>
      );

    case 'champagne':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path
            d="M12.6 10.5H19.4L18.8 16.5C18.6 18.2 17.5 19.3 16 19.3C14.5 19.3 13.4 18.2 13.2 16.5L12.6 10.5Z"
            fill={liquidColor}
            opacity={0.9}
          />
          <Path
            d="M12.5 4H19.5L18.8 16.5C18.6 18.3 17.5 19.5 16 19.5C14.5 19.5 13.4 18.3 13.2 16.5L12.5 4Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Line x1="16" y1="19.5" x2="16" y2="28" stroke={strokeColor} strokeWidth={sw} />
          <Line x1="12" y1="28.2" x2="20" y2="28.2" stroke={strokeColor} strokeWidth={sw} strokeLinecap="round" />
          <Circle cx="15.2" cy="13.5" r="0.8" fill={strokeColor} opacity={0.5} />
          <Circle cx="17" cy="15.5" r="0.7" fill={strokeColor} opacity={0.5} />
        </Svg>
      );

    case 'martini':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path d="M10.5 10.5H21.5L16 17.2L10.5 10.5Z" fill={liquidColor} opacity={0.85} />
          <Path
            d="M6.5 6H25.5L16 17.8L6.5 6Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Line x1="16" y1="17.8" x2="16" y2="28" stroke={strokeColor} strokeWidth={sw} />
          <Line x1="11" y1="28.2" x2="21" y2="28.2" stroke={strokeColor} strokeWidth={sw} strokeLinecap="round" />
        </Svg>
      );

    case 'rocks':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path d="M8.5 16H23.5L22.5 27.5H9.5L8.5 16Z" fill={liquidColor} opacity={0.85} />
          <Rect x="13" y="17.5" width="6" height="6" rx="1" stroke={strokeColor} strokeWidth={1.2} opacity={0.65} />
          <Path
            d="M7.5 10H24.5L23 27.5C22.9 28.4 22.2 29 21.3 29H10.7C9.8 29 9.1 28.4 9 27.5L7.5 10Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
        </Svg>
      );

    case 'highball':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Rect x="10.2" y="11" width="11.6" height="17" rx="1" fill={liquidColor} opacity={0.8} />
          <Path
            d="M9.5 5.5H22.5L21.8 27.5C21.8 28.3 21.1 29 20.3 29H11.7C10.9 29 10.2 28.3 10.2 27.5L9.5 5.5Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Line x1="19" y1="3" x2="16.5" y2="12" stroke={strokeColor} strokeWidth={1.5} strokeLinecap="round" />
        </Svg>
      );

    case 'shot':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path d="M11 16H21L20 26.5H12L11 16Z" fill={liquidColor} opacity={0.85} />
          <Path
            d="M9.5 11H22.5L20.5 27.5C20.4 28.3 19.7 29 18.8 29H13.2C12.3 29 11.6 28.3 11.5 27.5L9.5 11Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Line x1="11.5" y1="25.5" x2="20.5" y2="25.5" stroke={strokeColor} strokeWidth={1.2} opacity={0.5} />
        </Svg>
      );

    case 'mug':
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Rect x="7.5" y="12.5" width="14" height="15" rx="1.5" fill={liquidColor} opacity={0.85} />
          <Rect
            x="7"
            y="8.5"
            width="15"
            height="19.5"
            rx="2.5"
            stroke={strokeColor}
            strokeWidth={sw}
          />
          <Path
            d="M22 12.5H24.5C26.2 12.5 27.5 13.8 27.5 15.5V19.5C27.5 21.2 26.2 22.5 24.5 22.5H22"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinecap="round"
          />
        </Svg>
      );

    case 'cup':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 32 32" fill="none">
          <Path
            d="M7.5 15.5H24.5C24.2 21.5 20.8 25.5 16 25.5C11.2 25.5 7.8 21.5 7.5 15.5Z"
            fill={liquidColor}
            opacity={0.85}
          />
          <Path
            d="M6.5 12H25.5C25.5 19.5 21.5 25.5 16 25.5C10.5 25.5 6.5 19.5 6.5 12Z"
            stroke={strokeColor}
            strokeWidth={sw}
            strokeLinejoin="round"
          />
          <Line x1="11.5" y1="27.5" x2="20.5" y2="27.5" stroke={strokeColor} strokeWidth={sw} strokeLinecap="round" />
        </Svg>
      );
  }
}
