// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Sulci Labs Inc.
/** dt-0001: the text of "Sulci: About". Pure, so it is unit-tested without an editor. */

export function aboutText(version: string, appName: string): string {
  return `Sulci Cache ${version} (preview) in ${appName}. Nothing runs yet: the proxy commands arrive in the next version.`;
}
