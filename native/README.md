# Native scanning

## iPhone and iPad (LiDAR)

`ios/PithamiScanner.swift` is **not built and not tested**. It was written without a Mac. A web page has no access to LiDAR, so this needs an app of its own.

What it takes:

1. A Mac with Xcode, an iPhone or iPad with LiDAR, an Apple developer account for the App Store.
2. A new iOS app project (SwiftUI, iOS 17), with this file in place of the generated one.
3. `NSCameraUsageDescription` in Info.plist.
4. A run on a real device. RoomPlan does not work in the simulator.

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
