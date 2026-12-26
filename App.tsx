import React, { useEffect } from 'react';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { RootErrorBoundary } from './src/modules/common/RootErrorBoundary';
import { AppNavigator } from './src/navigation/AppNavigator';
import { startMarketRuntime, stopMarketRuntime } from './src/services/ws/marketRuntime';
import { ThemeProvider } from './src/theme/ThemeContext';

export default function App() {
  useEffect(() => {
    void startMarketRuntime();
    return () => {
      stopMarketRuntime();
    };
  }, []);

  return (
    <RootErrorBoundary>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <ThemeProvider>
          <AppNavigator />
        </ThemeProvider>
      </SafeAreaProvider>
    </RootErrorBoundary>
  );
}
