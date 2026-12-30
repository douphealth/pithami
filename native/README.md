# Native scanning

## iPhone and iPad (LiDAR)

`ios/PithamiScanner.swift` is **not built and not tested**. It was written without a Mac. A web page has no access to LiDAR, so this needs an app of its own.

What it takes:

1. A Mac with Xcode 15+, XcodeGen (optional) or a new SwiftUI iOS 17 project, an iPhone or iPad with LiDAR, and an Apple developer account for signing/App Store.
2. With XcodeGen on macOS: run `xcodegen generate` in `native/ios/` using `project.yml` and `Info.plist` (which sets `NSCameraUsageDescription`).
3. Build and run on a physical LiDAR device. RoomPlan does not work in the Simulator.
4. Record independently tape-measured rooms following `docs/BENCHMARK-PROTOCOL.md` and evaluate with `node test/benchmark-eval.mjs <trials.jsonl>` before treating margins as empirically calibrated.

How it talks to the page:

| direction | what |
|---|---|
| app to page | `window.pithamiNative = { lidar: true, version: 1 }`, only where `RoomCaptureSession.isSupported` |
| page to app | `window.webkit.messageHandlers.pithamiScan.postMessage({ ask: 'scan' })` |
| app to page | event `pithami-room` with the JSON text, or `null` after Cancel |

The JSON is `{ app: 'pithami', format: 'roomplan', made, stopped, hints, captured }`. `captured` is Apple's own `CapturedRoom`, encoded. The same file can be opened by hand under "Scan my room", "Open a scan file".

`site/js/roomplan.js` reads it. Its margins (3, 6, 12 cm for high, medium, low confidence) are planning margins of this app. Apple publishes no numbers for them. Check them against a tape in several rooms before relying on them, and change `OFF` if they are too small.

## Android

No app is needed for ARCore: Chrome offers it through WebXR (`immersive-ar`, `camera-access`, depth where the phone has it). `site/js/scan.js` and `site/js/cam-room.js` use it and build the room from many views. Depth is a help there, never the only source.
