// Nơi duy nhất chứa giá trị màu, chữ, khoảng cách. Mọi giá trị lấy từ design/tokens.json;
// màn hình và component đọc qua useTheme() theo tên vai trò, không theo giá trị.
//
// Bản 1.0 chỉ có bảng sáng. Giao diện tối (US-32) chỉ cần thêm một bảng màu cùng bộ vai trò
// vào `palettes` và một tên vào `colorSchemes`; không màn nào phải sửa.
import { createContext, createElement, useContext, type ReactNode } from 'react';
import type { TextStyle } from 'react-native';

import tokens from '../design/tokens.json';

export const colorSchemes = ['light'] as const;
export type ColorScheme = (typeof colorSchemes)[number];

export type ColorRole = keyof typeof tokens.color;
export type Palette = Record<ColorRole, string>;

const palettes: Record<ColorScheme, Palette> = {
  light: tokens.color,
};

// Be Vietnam Pro trên Android cần một họ font cho mỗi độ đậm, nên chữ chọn họ font
// thay vì đặt fontWeight. Tên khớp với khóa nạp trong src/app/_layout.tsx.
export const fontFamilies = {
  400: 'BeVietnamPro_400Regular',
  500: 'BeVietnamPro_500Medium',
  600: 'BeVietnamPro_600SemiBold',
  700: 'BeVietnamPro_700Bold',
} as const;
export type FontWeight = keyof typeof fontFamilies;

type TypeToken = {
  size: number;
  weight: number;
  lineHeight?: number;
  letterSpacing?: number;
  transform?: string;
};

function textStyle(token: TypeToken): TextStyle {
  const weight = token.weight as FontWeight;
  return {
    fontFamily: fontFamilies[weight] ?? fontFamilies[400],
    fontSize: token.size,
    ...(token.lineHeight !== undefined ? { lineHeight: token.lineHeight } : null),
    ...(token.letterSpacing !== undefined ? { letterSpacing: token.letterSpacing } : null),
    ...(token.transform === 'uppercase' ? { textTransform: 'uppercase' as const } : null),
  };
}

const typeTokens: Record<keyof typeof tokens.type, TypeToken> = tokens.type;

function buildType() {
  const base = Object.fromEntries(
    Object.entries(typeTokens).map(([name, token]) => [name, textStyle(token)]),
  ) as Record<keyof typeof tokens.type, TextStyle>;
  return {
    ...base,
    // Số tiền trong dòng nhập: cỡ 16 như mockup, chữ số cùng độ rộng để cột số thẳng hàng.
    money: { fontFamily: fontFamilies[400], fontSize: 16, fontVariant: ['tabular-nums'] } as TextStyle,
    moneyStrong: { fontFamily: fontFamilies[600], fontSize: 16, fontVariant: ['tabular-nums'] } as TextStyle,
    // Nhãn trong khối kết quả và chữ nút lớn: cỡ theo mockup, chưa có tên riêng trong tokens.
    resultLabel: { fontFamily: fontFamilies[400], fontSize: 13 } as TextStyle,
    buttonLarge: { fontFamily: fontFamilies[600], fontSize: 16 } as TextStyle,
    // Trang chủ (mockup 02): chữ thương hiệu, thẻ module, ô Khám phá, dòng Gần đây, dải báo.
    brand: { fontFamily: fontFamilies[600], fontSize: 14 } as TextStyle,
    tileTitle: { fontFamily: fontFamilies[600], fontSize: 16 } as TextStyle,
    tileSummary: { fontFamily: fontFamilies[400], fontSize: 12, lineHeight: 17 } as TextStyle,
    compactTitle: { fontFamily: fontFamilies[600], fontSize: 14 } as TextStyle,
    rowTitle: { fontFamily: fontFamilies[500], fontSize: 15 } as TextStyle,
    rowValue: { fontFamily: fontFamilies[600], fontSize: 15, fontVariant: ['tabular-nums'] } as TextStyle,
    notice: { fontFamily: fontFamilies[500], fontSize: 13 } as TextStyle,
    // Dòng phí trong thẻ phí sàn (mockup 03): cỡ 14, số cùng độ rộng.
    feeLine: { fontFamily: fontFamilies[400], fontSize: 14 } as TextStyle,
    feeAmount: { fontFamily: fontFamilies[400], fontSize: 14, fontVariant: ['tabular-nums'] } as TextStyle,
    // Màn Chọn nghề (mockup 01): đoạn dẫn dưới tiêu đề, mô tả dưới tên nghề, nhãn "Sắp có".
    lead: { fontFamily: fontFamilies[400], fontSize: 15, lineHeight: 22 } as TextStyle,
    optionSummary: { fontFamily: fontFamilies[400], fontSize: 13 } as TextStyle,
    badge: { fontFamily: fontFamilies[600], fontSize: 12 } as TextStyle,
    // Giá gói ở màn Mua gói (mockup 11): cỡ 18 đậm, số cùng độ rộng.
    priceTag: { fontFamily: fontFamilies[700], fontSize: 18, fontVariant: ['tabular-nums'] } as TextStyle,
    // Giá đơn vị trong thẻ gói ở màn So giá đơn vị (mockup 28): cỡ 22, số cùng độ rộng.
    cardValue: { fontFamily: fontFamilies[600], fontSize: 22, fontVariant: ['tabular-nums'] } as TextStyle,
    // Ô ngày trong lịch chi tiêu: số ngày và hai dòng thu, chi.
    calendarDay: { fontFamily: fontFamilies[600], fontSize: 12, lineHeight: 15 } as TextStyle,
    calendarAmount: { fontFamily: fontFamilies[600], fontSize: 10, lineHeight: 12, fontVariant: ['tabular-nums'] } as TextStyle,
    // Tờ chứng từ xem trước (mockup 15): chữ nhỏ như trên giấy A5.
    paperSeller: { fontFamily: fontFamilies[700], fontSize: 14 } as TextStyle,
    paperTitle: { fontFamily: fontFamilies[700], fontSize: 18, letterSpacing: 0.5 } as TextStyle,
    paperBody: { fontFamily: fontFamilies[400], fontSize: 12 } as TextStyle,
    paperAmount: { fontFamily: fontFamilies[600], fontSize: 12, fontVariant: ['tabular-nums'] } as TextStyle,
    paperMeta: { fontFamily: fontFamilies[400], fontSize: 10 } as TextStyle,
    paperHead: { fontFamily: fontFamilies[600], fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase' } as TextStyle,
    paperTotal: { fontFamily: fontFamilies[700], fontSize: 22, fontVariant: ['tabular-nums'] } as TextStyle,
  };
}

/** Tách "1px solid rgba(...)" của tokens thành độ rộng và màu viền. */
export function parseBorder(css: string): { width: number; color: string } {
  const match = /^(\d+(?:\.\d+)?)px\s+solid\s+(.+)$/.exec(css.trim());
  if (!match?.[1] || !match[2]) throw new Error(`Viền không hợp lệ trong tokens: ${css}`);
  return { width: Number(match[1]), color: match[2] };
}

const glassBorder = parseBorder(tokens.glass.border);
const glassOnPrimaryBorder = parseBorder(tokens.glass.onPrimaryBorder);

// Khoảng cách theo bậc: dòng < nhóm < mục. Các giá trị có tên lấy từ tokens.
const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  screenX: tokens.screen.paddingX,
  cardX: tokens.size.cardPaddingX,
  cardGap: tokens.size.cardGap,
} as const;

function buildTheme(scheme: ColorScheme) {
  const colors = palettes[scheme];
  return {
    scheme,
    colors,
    type: buildType(),
    space,
    radius: tokens.radius,
    size: {
      ...tokens.size,
      // Thẻ module trên Trang chủ và dòng hai tầng chữ (Gần đây), theo mockup 02.
      tileMinHeight: 112,
      twoLineRowMinHeight: 60,
      // Dòng chọn nghề và viền khi được chọn, theo mockup 01.
      optionMinHeight: 68,
      optionBorderWidth: 2,
    },
    glass: {
      fill: tokens.glass.fill,
      // Android không làm mờ nền (tốn hiệu năng): thẻ kính dùng nền đặc này.
      solidFill: colors.onPrimary,
      borderWidth: glassBorder.width,
      borderColor: glassBorder.color,
      shadow: tokens.glass.shadow,
      blur: tokens.glass.blur,
      onPrimaryFill: tokens.glass.onPrimaryFill,
      onPrimaryBorderWidth: glassOnPrimaryBorder.width,
      onPrimaryBorderColor: glassOnPrimaryBorder.color,
    },
    tabBar: {
      fill: tokens.tabBar.fill,
      // Android không làm mờ nền: thanh tab dùng nền đặc như thẻ kính.
      solidFill: colors.onPrimary,
      activeFill: tokens.tabBar.activeFill,
      dockFill: colors.dockFill,
      dockActiveGlass: colors.dockActiveGlass,
      dockActiveBorder: colors.dockActiveBorder,
      dockHeight: 68,
      dockMarginX: 18,
      dockBottomGap: 12,
      dockPadding: 6,
      dockRadius: tokens.radius.pill,
      dockShadow: '0 18px 42px rgba(11,42,61,0.22), 0 4px 12px rgba(4,135,217,0.14), inset 0 1.5px 1px rgba(255,255,255,0.96)',
      dockLensShadow: '0 4px 14px rgba(4,135,217,0.18), inset 0 1px 1px rgba(255,255,255,0.95)',
    },
    liquidGlass: {
      blurCard: 36,
      blurPill: 32,
      blurDock: 76,
      blurHero: 40,
      rimWidth: 1,
      rimColor: colors.glassRim,
      sideRimColor: colors.glassSideRim,
      bottomRimColor: colors.glassBottomRim,
      topReflectColors: [colors.glassTopReflect, colors.glassCategoryBand] as const,
      outerRimColor: colors.glassOuterRim,
      cardFill: colors.glassCardFill,
      blueFill: colors.glassBlueFill,
      blueSideRimColor: colors.glassBlueSideRim,
      blueBottomRimColor: colors.glassBlueBottomRim,
      blueShadow: '0 10px 24px rgba(4,135,217,0.16), 0 3px 8px rgba(11,42,61,0.07)',
      greenFill: colors.glassGreenFill,
      greenSideRimColor: colors.glassGreenSideRim,
      greenBottomRimColor: colors.glassGreenBottomRim,
      greenShadow: '0 10px 24px rgba(10,143,107,0.14), 0 3px 8px rgba(11,42,61,0.07)',
      goldFill: colors.glassGoldFill,
      goldSideRimColor: colors.glassGoldSideRim,
      goldBottomRimColor: colors.glassGoldBottomRim,
      goldShadow: '0 10px 24px rgba(217,119,6,0.18), 0 3px 8px rgba(11,42,61,0.07)',
      pillFill: colors.glassPillFill,
      pillSelectedFill: colors.glassPillSelectedFill,
      pillSelectedTopBorder: colors.glassPillSelectedTopBorder,
      pillSelectedBorder: colors.glassPillSelectedBorder,
      pillSelectedBottomBorder: colors.glassPillSelectedBottomBorder,
      sheetFill: colors.glassSheetFill,
      categoryBandFill: colors.glassCategoryBand,
      sheenColors: [colors.glassSpecularTop, colors.glassSpecularMid, colors.glassSpecularBottom] as const,
      cardShadow: '0 6px 18px rgba(11,42,61,0.09), 0 2px 5px rgba(4,135,217,0.05)',
      heroShadow: '0 10px 26px rgba(11,42,61,0.11), 0 3px 8px rgba(4,135,217,0.06)',
      pillShadow: '0 2px 6px rgba(11,42,61,0.07)',
      pillSelectedShadow: '0 3px 10px rgba(4,135,217,0.16)',
      sheetShadow: '0 -10px 28px rgba(11,42,61,0.10)',
    },
    gradients: {
      canvas: [colors.freshEnd, colors.background, colors.freshMid] as const,
      helloHero: [colors.freshStart, colors.freshMid, colors.freshEnd] as const,
      chiTieuHero: [colors.freshEnd, colors.background, colors.freshMid] as const,
      heoDatHero: [colors.piggyStart, colors.piggyMid, colors.piggyEnd] as const,
    },
    chartPalette: [colors.chart1, colors.chart2, colors.chart3, colors.chart4, colors.chart5] as const,
    // Nền mờ sau tấm trượt: màu chữ chính ở độ mờ 32%.
    overlay: { scrim: 'rgba(11,42,61,0.32)' },
    // Tờ chứng từ xem trước (mockup 15): rộng 318 trên màn 390, bo 6, đổ bóng như tờ giấy.
    paper: {
      maxWidth: 318,
      padding: 22,
      radius: 6,
      shadow: '0 12px 32px rgba(11,42,61,0.14)',
      logoSize: 36,
      quantityWidth: 30,
      amountWidth: 74,
      qrSize: 84,
      totalRuleWidth: 2,
    },
    // Tối đa hai mức nổi.
    elevation: {
      card: tokens.glass.shadow,
      raised: '0 8px 32px rgba(4,135,217,0.25)',
    },
  };
}

export type Theme = ReturnType<typeof buildTheme>;

export const themes: Record<ColorScheme, Theme> = {
  light: buildTheme('light'),
};

const ThemeContext = createContext<Theme>(themes.light);

export function ThemeProvider({ scheme = 'light', children }: { scheme?: ColorScheme; children: ReactNode }) {
  return createElement(ThemeContext.Provider, { value: themes[scheme] }, children);
}

export function useTheme(): Theme {
  return useContext(ThemeContext);
}
