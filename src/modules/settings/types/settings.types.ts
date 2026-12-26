import { StressPresetKey } from '../../../types/settings';

export interface TestZonePanelProps {
  activePreset: StressPresetKey;
  isUpdating: boolean;
  apiError: string | null;
  onSelectPreset: (preset: StressPresetKey) => void;
}

export interface ServerHostPanelProps {
  serverHost: string;
  onApplyHost: (nextHost: string) => void;
}
