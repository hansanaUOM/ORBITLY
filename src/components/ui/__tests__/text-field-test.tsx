import { fireEvent, render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Platform } from 'react-native';
import { useState } from 'react';

import { TextField } from '@/components/ui/text-field';
import { BorderWidth, Colors, DefaultColorScheme, TouchTarget } from '@/constants/theme';

const palette = Colors[DefaultColorScheme];

function ControlledField({ onChange }: { onChange?: (text: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <TextField
      label="Username"
      placeholder="e.g. emilys"
      value={value}
      onChangeText={(text) => {
        setValue(text);
        onChange?.(text);
      }}
    />
  );
}

describe('TextField', () => {
  it('renders a visible label and placeholder, and labels the input for screen readers', async () => {
    await render(<TextField label="Username" placeholder="e.g. emilys" />);

    expect(screen.getByText('Username', { includeHiddenElements: true })).toBeOnTheScreen();
    const input = screen.getByLabelText('Username');
    expect(input).toBe(screen.getByPlaceholderText('e.g. emilys'));
    expect(input).toHaveStyle({ minHeight: TouchTarget });
  });

  it('displays a controlled value and calls onChangeText as the user types', async () => {
    const onChange = jest.fn();
    await render(<ControlledField onChange={onChange} />);

    const input = screen.getByLabelText('Username');
    await fireEvent.changeText(input, 'emilys');

    expect(onChange).toHaveBeenCalledWith('emilys');
    expect(input).toHaveDisplayValue('emilys');
  });

  it('uses a ≥3:1 muted outline at rest and a thicker primary outline when focused', async () => {
    const onFocus = jest.fn();
    await render(<TextField label="Email" testID="email" onFocus={onFocus} />);

    const input = screen.getByLabelText('Email');
    const field = () => input.parent;
    expect(field()).toHaveStyle({ borderColor: palette.textMuted, borderWidth: BorderWidth.default });

    await fireEvent(input, 'focus');
    expect(onFocus).toHaveBeenCalled();
    expect(field()).toHaveStyle({ borderColor: palette.primary, borderWidth: BorderWidth.focused });

    await fireEvent(input, 'blur');
    expect(field()).toHaveStyle({ borderColor: palette.textMuted });
  });

  it('shows the error message, turns the outline red and exposes the error to screen readers', async () => {
    await render(<TextField label="Password" error="Password is required" />);

    expect(screen.getByText('Password is required')).toHaveStyle({ color: palette.danger });
    const input = screen.getByLabelText('Password');
    expect(input).toHaveProp('accessibilityHint', 'Password is required');
    expect(input.parent).toHaveStyle({ borderColor: palette.danger, borderWidth: BorderWidth.focused });
  });

  it('does not render error text when there is no error', async () => {
    await render(<TextField label="Password" accessibilityHint="At least 8 characters" />);

    expect(screen.getByLabelText('Password')).toHaveProp('accessibilityHint', 'At least 8 characters');
    expect(screen.queryByText(/required/i)).toBeNull();
  });

  it('hides secure text by default and toggles visibility with an accessible button', async () => {
    await render(<TextField label="Password" secure defaultValue="emilyspass" />);

    const input = screen.getByLabelText('Password');
    expect(input).toHaveProp('secureTextEntry', true);

    await fireEvent.press(screen.getByRole('button', { name: 'Show Password' }));
    expect(input).toHaveProp('secureTextEntry', false);

    await fireEvent.press(screen.getByRole('button', { name: 'Hide Password' }));
    expect(input).toHaveProp('secureTextEntry', true);
  });

  it('does not show a visibility toggle for non-secure fields', async () => {
    await render(<TextField label="Username" />);

    expect(screen.getByLabelText('Username')).toHaveProp('secureTextEntry', false);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is announced as disabled and not editable when editable is false', async () => {
    await render(<TextField label="Username" editable={false} secure />);

    const input = screen.getByLabelText('Username');
    expect(input).toHaveProp('editable', false);
    expect(input).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Show Username' })).toBeDisabled();
  });

  describe('error announcements', () => {
    let announce: jest.SpiedFunction<typeof AccessibilityInfo.announceForAccessibilityWithOptions>;

    beforeEach(() => {
      announce = jest
        .spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions')
        .mockImplementation(() => undefined);
      // React Native's Jest setup already mocks AccessibilityInfo with jest.fn(), and spyOn returns
      // that same mock, so it still holds calls made by the error fields of earlier tests.
      announce.mockClear();
    });

    afterEach(() => {
      announce.mockRestore();
    });

    it('on iOS (no live regions) announces each new error once, with the field name, queued behind others', async () => {
      await render(<TextField label="Username" />);
      expect(announce).not.toHaveBeenCalled();

      await screen.rerender(<TextField label="Username" error="Username is required" />);
      expect(announce).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenCalledWith('Username: Username is required', { queue: true });

      await screen.rerender(<TextField label="Username" error="Username is required" />); // unchanged
      expect(announce).toHaveBeenCalledTimes(1);

      await screen.rerender(<TextField label="Username" error="Username must be at least 3 characters" />);
      expect(announce).toHaveBeenCalledTimes(2);
      expect(announce).toHaveBeenLastCalledWith('Username: Username must be at least 3 characters', { queue: true });
    });

    it('on Android leaves it to the live region on the error text (no double announcement)', async () => {
      const platform = jest.replaceProperty(Platform, 'OS', 'android');
      try {
        await render(<TextField label="Password" error="Password is required" />);

        expect(screen.getByText('Password is required')).toHaveProp('accessibilityLiveRegion', 'polite');
        expect(announce).not.toHaveBeenCalled();
      } finally {
        platform.restore();
      }
    });
  });
});
