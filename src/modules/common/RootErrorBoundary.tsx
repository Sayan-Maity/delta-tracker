import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

export interface RootErrorBoundaryProps {
  children: ReactNode;
}

interface RootErrorBoundaryState {
  error: Error | null;
}

/**
 * Catches unexpected render errors so production/non-dev sessions display a recoverable
 * message instead of failing to a blank black/white screen.
 */
export class RootErrorBoundary extends Component<
  RootErrorBoundaryProps,
  RootErrorBoundaryState
> {
  state: RootErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): RootErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('RootErrorBoundary caught error:', error.message, info.componentStack);
  }

  handleRetry = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <View style={styles.errorScreen}>
        <Text style={styles.errorTitle}>Delta Tracker hit a startup error</Text>
        <ScrollView
          style={styles.errorScroll}
          contentContainerStyle={styles.errorScrollContent}
        >
          <Text style={styles.errorText}>{error.message || String(error)}</Text>
        </ScrollView>
        <Pressable onPress={this.handleRetry} style={styles.retryBtn}>
          <Text style={styles.retryBtnText}>Retry</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  errorScreen: {
    flex: 1,
    backgroundColor: '#111317',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 14,
  },
  errorTitle: {
    color: '#F3F5F8',
    fontSize: 17,
    fontWeight: '700',
  },
  errorScroll: {
    maxHeight: 220,
    width: '100%',
    backgroundColor: '#1A1D24',
    borderRadius: 10,
    padding: 12,
  },
  errorScrollContent: {
    flexGrow: 1,
  },
  errorText: {
    color: '#E5484D',
    fontSize: 13,
  },
  retryBtn: {
    backgroundColor: '#F36E21',
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
