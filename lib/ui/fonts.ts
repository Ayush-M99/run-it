import { useFonts } from 'expo-font';

export function useAppFonts() {
  return useFonts({
    // Display: Space Grotesk (premium geometric). Body: Inter.
    // Metro resolves bundled font assets through require().
    /* eslint-disable @typescript-eslint/no-require-imports */
    SpaceGrotesk: require('../../assets/fonts/SpaceGrotesk-Medium.ttf'),
    'SpaceGrotesk-Bold': require('../../assets/fonts/SpaceGrotesk-Bold.ttf'),
    Inter: require('../../assets/fonts/Inter-Regular.ttf'),
    'Inter-Bold': require('../../assets/fonts/Inter-Bold.ttf'),
    // Kept loaded as a fallback for any unmigrated reference.
    BebasNeue: require('../../assets/fonts/BebasNeue-Regular.ttf'),
    /* eslint-enable @typescript-eslint/no-require-imports */
  });
}
