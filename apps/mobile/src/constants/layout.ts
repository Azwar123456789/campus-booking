import type { ScrollViewProps, ViewStyle } from 'react-native';
import { colors, spacing } from './theme';

/**
 * Header look shared by the Tab Navigator and the Stack, so every screen has the same header.
 * The background colour matters for layout: on iOS 26 a native Stack header WITHOUT a background is
 * transparent ("Liquid Glass"), and the screen's content is drawn underneath it. With a background
 * the header is opaque and the content starts below it.
 */
export const headerOptions = {
  headerStyle: { backgroundColor: colors.card },
  headerTintColor: colors.brand,
  headerTitleStyle: { color: colors.text },
  headerShadowVisible: true,
} as const;

/**
 * For every ScrollView, FlatList and SectionList: on iOS the system adds the insets for bars and the
 * safe area (notch, home indicator) to the scrollable area, so no content is hidden and nothing needs a
 * hard-coded margin. Ignored on Android and web, where the header and tab bar are never transparent.
 */
export const scrollProps: Pick<
  ScrollViewProps,
  'contentInsetAdjustmentBehavior'
> = {
  contentInsetAdjustmentBehavior: 'automatic',
};

/** The scrollable content of a screen: padding, and a readable width on a wide screen (web, tablet). */
export const screenContent: ViewStyle = {
  padding: spacing.md,
  gap: spacing.md,
  flexGrow: 1,
  width: '100%',
  maxWidth: 640,
  alignSelf: 'center',
};

/** Apple's and Google's minimum size for something you tap. */
export const MIN_TOUCH = 44;
