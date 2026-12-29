#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

APP_NAME="NormiuzQuick"
BUNDLE_ID="com.normiuz.NormiuzQuick"
DIST_DIR="$SCRIPT_DIR/dist"
APP_BUNDLE="$DIST_DIR/$APP_NAME.app"

echo "Building $APP_NAME (release)..."
mkdir -p "$DIST_DIR"
BIN_PATH="$DIST_DIR/$APP_NAME-bin"

if swift build -c release 2>/dev/null; then
  BIN_PATH="$(swift build -c release --show-bin-path)/$APP_NAME"
else
  echo "swift build manifest unavailable on standalone CLT; compiling directly with swiftc..."
  SDK_PATH="$(xcrun --show-sdk-path)"
  ARCH="$(uname -m)"
  swiftc -O -parse-as-library \
    -sdk "$SDK_PATH" \
    -target "${ARCH}-apple-macosx13.0" \
    -framework AppKit \
    -framework SwiftUI \
    -framework Carbon \
    -framework UserNotifications \
    "$SCRIPT_DIR/Sources/NormiuzQuick/"*.swift \
    -o "$BIN_PATH"
fi

if [[ ! -f "$BIN_PATH" ]]; then
  echo "Error: compiled binary not found at $BIN_PATH" >&2
  exit 1
fi

echo "Packaging $APP_BUNDLE..."
rm -rf "$APP_BUNDLE"
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources"
cp "$BIN_PATH" "$APP_BUNDLE/Contents/MacOS/$APP_NAME"
chmod +x "$APP_BUNDLE/Contents/MacOS/$APP_NAME"
rm -f "$DIST_DIR/$APP_NAME-bin"
if [[ -d "$SCRIPT_DIR/Resources" ]]; then
  cp -R "$SCRIPT_DIR/Resources/." "$APP_BUNDLE/Contents/Resources/"
fi

cat > "$APP_BUNDLE/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleExecutable</key>
  <string>$APP_NAME</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>$BUNDLE_ID</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>$APP_NAME</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
  <key>LSMinimumSystemVersion</key>
  <string>13.0</string>
  <key>LSUIElement</key>
  <true/>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
EOF

echo "Ad-hoc signing $APP_BUNDLE..."
codesign --force --deep --sign - "$APP_BUNDLE"
touch "$APP_BUNDLE"

echo ""
echo "Done! App bundle created at:"
echo "  $APP_BUNDLE"
echo ""
echo "Run with:"
echo "  open \"$APP_BUNDLE\""
echo "Or install to Applications:"
echo "  cp -R \"$APP_BUNDLE\" /Applications/"
