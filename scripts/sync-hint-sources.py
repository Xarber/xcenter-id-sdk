#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-only
"""Ship identical OS access rules in independently distributed native adapters."""
import sys
from pathlib import Path
root = Path(__file__).resolve().parents[1] / 'packages'
targets = {
    'flutter/ios/Classes/XCenterHintsPlugin.swift': ['flutter/macos/Classes'],
    'web/urls.js': ['expo'],
    'swift/Sources/XCenterID/AccountHintKeychain.swift': ['expo/ios', 'flutter/ios/Classes', 'flutter/macos/Classes'],
    'android/src/main/kotlin/it/xcenter/id/hints/AccountHintProvider.kt': [
        'expo/android/src/main/java/it/xcenter/id/hints', 'flutter/android/src/main/kotlin/it/xcenter/id/hints'
    ],
}
for filename, paths in targets.items():
    source = root / filename
    for directory in paths:
        path = root / directory / source.name
        if '--check' in sys.argv:
            if source.read_bytes() != path.read_bytes():
                sys.exit(f'Run scripts/sync-hint-sources.py to refresh {path.relative_to(root)}')
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(source.read_bytes())
