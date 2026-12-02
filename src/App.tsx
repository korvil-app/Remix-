/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ErrorBoundary } from '../sok-app/components/ErrorBoundary';
import { SokApp } from '../sok-app/SokApp';

export default function App() {
  return (
    <ErrorBoundary>
      <SokApp />
    </ErrorBoundary>
  );
}
