# Jjan! Roadmap & TODOs

## Camera & Check-In
- [ ] **Simultaneous dual-camera capture (true BeReal-style live PiP + instant dual shutter)**
  - Requires switching from Expo Go to an **Expo Development Build** (`eas build --profile development` or `npx expo run:ios`).
  - Add a local Expo native module (`npx create-expo-module --local`):
    - **iOS:** Use `AVCaptureMultiCamSession` (`AVCaptureMultiCamSession.isMultiCamSupported`) to stream and capture front + back cameras simultaneously.
    - **Android:** Use Camera2 concurrent camera support where available, with automatic fallback to sequential flip-and-snap on unsupported devices.
  - Bonus unlocked by Development Build: native `jjan://auth/callback` deep links for Google OAuth and full `expo-notifications` push notifications.

## Polish & Cleanup
- [ ] Remove temporary `[Jjan! Auth] redirectTo` debug log in `src/context/AuthContext.tsx` once iOS Google OAuth is verified.
- [ ] Replace deprecated `SafeAreaView` from `react-native` with `react-native-safe-area-context`.
- [ ] Deploy `supabase/functions/notify-friends` Edge Function for real-time friend push notifications.
