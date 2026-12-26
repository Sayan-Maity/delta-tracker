import { Keyboard, TextInput } from 'react-native';

/**
 * Blurs whichever native `TextInput` currently holds focus and dismisses the software keyboard.
 * Calling `.blur()` explicitly ensures Android does not restore focus to the `EditText`
 * when returning from another tab or reopening the app.
 */
export function dismissActiveInput(): void {
  const focused = TextInput.State?.currentlyFocusedInput?.();
  if (!focused) return;
  if (typeof focused.blur === 'function') {
    focused.blur();
  }
  Keyboard.dismiss();
}
