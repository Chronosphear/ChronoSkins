# ChronoSkins

**A browser-based Minecraft skin editor by Chronosphear.**

ChronoSkins is a dark-purple themed editor for creating and modifying Minecraft skin textures in your browser.

## Features

- 64×64 pixel texture canvas with a transparency checkerboard
- Brush, eraser, fill, and color picker tools
- Color picker, hex input, and quick color swatches
- Adjustable brush size, grid toggle, zoom, and undo
- Import existing 64×64 or legacy 64×32 PNG skins
- Export edited textures as PNG
- Classic and Slim model selection
- Interactive 3D preview powered by [skinview3d](https://github.com/bs-community/skinview3d)

## Run locally

Because the editor uses JavaScript modules, serve the project with a local web server rather than opening `index.html` directly.

For example, with Python installed:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Publish with GitHub Pages

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select the `main` branch and `/(root)` folder, then save.
4. Your site will be published at https://chronosphear.github.io/ChronoSkins/.

## Notes

- Skin editing and PNG export happen locally in your browser.
- The 3D preview loads skinview3d from jsDelivr, so an internet connection is needed for that feature.
- Minecraft skin textures are 64×64 PNG files. Legacy 64×32 PNG imports are also accepted.

Made with ✦ by **Chronosphear**.
