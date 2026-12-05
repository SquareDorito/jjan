import React from 'react';

export interface WebPullToRefreshProps {
  refreshing: boolean;
  onRefresh: () => void;
  children: React.ReactNode;
}

/**
 * Native passthrough — iOS & Android already use native RefreshControl.
 */
export function WebPullToRefresh({ children }: WebPullToRefreshProps) {
  return <>{children}</>;
}
