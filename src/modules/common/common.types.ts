export interface UnderlineTabOption<T extends string> {
  key: T;
  label: string;
}

export interface UnderlineTabsProps<T extends string> {
  tabs: UnderlineTabOption<T>[];
  activeTab: T;
  onChange: (next: T) => void;
}
