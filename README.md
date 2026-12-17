# How to Install a Custom Chrome Extension

This guide explains how to load a custom-built extension into **Google Chrome** for local development and testing.

## Prerequisites

- Google Chrome installed on your computer.
- A folder containing your extension's source files.
- A valid `manifest.json` file at the root of that folder.

Example folder structure:

```text
ContentStack-CMS-Outline-Expander/
├── manifest.json
├── popup.css              
├── popup.html         
├── popup.js          

```

## Step 1: Open Chrome Extensions

1. Launch Google Chrome.
2. Enter `chrome://extensions` in the address bar and press **Enter**.
3. Enable **Developer mode** using the toggle at the top-right of the page.

## Step 2: Load Your Custom Extension

1. Click **Load unpacked**.
2. Select the **extension's root folder** (the folder containing `manifest.json`).
3. Click **Select Folder**.
4. Your extension should appear on the Extensions page.

> **Important:** Select the folder, not the `manifest.json` file or a ZIP archive. If you downloaded the extension as a ZIP, extract it first.

## Step 3: Verify the Extension

1. Check that the extension appears without errors at `chrome://extensions`.
2. Click the **Extensions** (puzzle-piece) icon in the Chrome toolbar.
3. Pin the extension if you want quick access.
4. Open a page where the extension is intended to run and test its functionality.

## Step 4: Reload After Code Changes

1. Save your changes to the extension files.
2. Return to `chrome://extensions`.
3. Click the **Reload** button on your extension's card.
4. Refresh the website you are testing if the extension uses content scripts.

## Troubleshooting

| Issue | Solution |
|---|---|
| **Manifest file is missing or unreadable** | Confirm that `manifest.json` exists directly inside the selected folder and contains valid JSON. |
| **Extension fails to load** | Read the error shown on the extension card; check manifest fields, referenced files, and permissions. |
| **Extension is loaded but does nothing** | Verify that its content-script URL matches or host permissions cover the target page, and inspect the extension's errors. |
| **Changes are not visible** | Reload the extension and refresh the target tab. Rebuild the extension first if your project uses a build tool. |
| **Cannot select ZIP file** | Extract the ZIP and select the folder containing `manifest.json`. |

## Notes

- **Load unpacked** is intended for local development and testing; it does not publish the extension to the Chrome Web Store.
- If your project uses React, TypeScript, Vite, or another build tool, select the generated output folder (often `dist/`) that contains the final `manifest.json`, rather than the source folder.
- Only load extensions whose code you trust. Review requested permissions before enabling them.
- If your organization manages Chrome, extension installation or Developer mode may be restricted by policy.

## Official Documentation

- [Chrome Extensions: Hello World](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world)
- [Chrome Extensions documentation](https://developer.chrome.com/docs/extensions/)
