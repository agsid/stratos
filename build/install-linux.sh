#!/bin/sh
# Installs the Linux AppImage (dist/Stratos.AppImage) for the current user:
#   ~/.local/share/stratos/Stratos.AppImage   the app (it replaces this file itself when it updates)
#   ~/.local/bin/stratos                     launcher
#   app menu entry + icon
# An older install under its previous name (Drift) is removed, and if Drift was the default
# browser, Stratos takes over.
set -e
cd "$(dirname "$0")/.."
SRC="dist/Stratos.AppImage"
[ -f "$SRC" ] || { echo "Build first: npm run dist:linux"; exit 1; }

APP="$HOME/.local/share/stratos"
OLD="$HOME/.local/share/drift"
APPS="$HOME/.local/share/applications"
# Replacing the files under a running copy makes it throw a JavaScript error when it's
# closed (its app.asar changed underneath it), so wait for it to be closed first.
running() { pgrep -f "^($APP/Stratos.AppImage|$OLD/(drift|Drift.AppImage|Stratos.AppImage))( |$)" >/dev/null 2>&1; }
if running; then
  echo "Stratos is running: close it to finish installing (waiting)..."
  while running; do sleep 1; done
fi

WAS_DEFAULT=$(xdg-settings get default-web-browser 2>/dev/null || true)

rm -rf "$APP" "$OLD"
rm -f "$APPS/drift.desktop" "$HOME/.local/bin/drift" "$HOME/.local/share/icons/hicolor/512x512/apps/drift.png"
mkdir -p "$APP" "$HOME/.local/bin" "$APPS" "$HOME/.local/share/icons/hicolor/512x512/apps"
cp "$SRC" "$APP/Stratos.AppImage"
chmod +x "$APP/Stratos.AppImage"
ln -sf "$APP/Stratos.AppImage" "$HOME/.local/bin/stratos"
cp build/icon.png "$HOME/.local/share/icons/hicolor/512x512/apps/stratos.png"

cat > "$APPS/stratos.desktop" <<DESKTOP
[Desktop Entry]
Name=Stratos
GenericName=Web Browser
Comment=Private browser with built-in ad and tracker blocking
Exec=$APP/Stratos.AppImage %U
Icon=stratos
Terminal=false
Type=Application
Categories=Network;WebBrowser;
MimeType=text/html;application/pdf;x-scheme-handler/http;x-scheme-handler/https;
StartupWMClass=stratos
Actions=new-window;

[Desktop Action new-window]
Name=New Window
Exec=$APP/Stratos.AppImage
DESKTOP

update-desktop-database "$APPS" 2>/dev/null || true
gtk-update-icon-cache -q "$HOME/.local/share/icons/hicolor" 2>/dev/null || true
if [ "$WAS_DEFAULT" = "drift.desktop" ]; then
  xdg-settings set default-web-browser stratos.desktop 2>/dev/null || true
  xdg-mime default stratos.desktop x-scheme-handler/http x-scheme-handler/https text/html 2>/dev/null || true
fi
echo "Installed Stratos. Launch it from your app menu or run: stratos"
