// Companion for iPhone and iPad with LiDAR. NOT BUILT AND NOT TESTED: written on a computer without Xcode.
// It shows the web app in a WKWebView, runs Apple's RoomPlan when the page asks for a scan, and hands the finished
// CapturedRoom back to the page as JSON. js/roomplan.js reads it; js/screens/capture.js starts it.
// Needs iOS 17, "Privacy - Camera Usage Description" in Info.plist, and a device where RoomCaptureSession.isSupported is true.
import AVFoundation
import RoomPlan
import SwiftUI
import WebKit

private let home = URL(string: "https://pithami.pages.dev/")!

@main struct PithamiApp: App {
    var body: some Scene { WindowGroup { WebPage().ignoresSafeArea(.container, edges: .bottom) } }
}

struct WebPage: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> WebController { WebController() }
    func updateUIViewController(_ controller: WebController, context: Context) {}
}

final class WebController: UIViewController, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    private var web: WKWebView!

    override func loadView() {
        let settings = WKWebViewConfiguration()
        let lidar = RoomCaptureSession.isSupported ? "true" : "false"
        settings.userContentController.addUserScript(WKUserScript(
            source: "window.pithamiNative = Object.freeze({ lidar: \(lidar), version: 1 });",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        settings.userContentController.add(self, name: "pithamiScan")
        settings.allowsInlineMediaPlayback = true
        web = WKWebView(frame: .zero, configuration: settings)
        web.navigationDelegate = self
        web.uiDelegate = self
        view = web
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        web.load(URLRequest(url: home))
    }

    // Only our own page may start a scan or receive one.
    private func isOurs(_ url: URL?) -> Bool { url?.scheme == "https" && url?.host == home.host }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "pithamiScan", message.frameInfo.isMainFrame, isOurs(message.frameInfo.request.url),
              RoomCaptureSession.isSupported, presentedViewController == nil else { return }
        let startScan = { [weak self] in
            guard let self = self, self.presentedViewController == nil else { return }
            let scanner = ScanController()
            scanner.modalPresentationStyle = .fullScreen
            scanner.done = { [weak self] json in self?.send(json) }
            self.present(scanner, animated: true)
        }
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            startScan()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { [weak self] granted in
                DispatchQueue.main.async {
                    if granted { startScan() } else { self?.send("{\"error\":\"denied\"}") }
                }
            }
        default:
            send("{\"error\":\"denied\"}")
        }
    }

    private func send(_ json: String?) {
        guard isOurs(web.url) else { return }
        web.callAsyncJavaScript("window.dispatchEvent(new CustomEvent('pithami-room', { detail: room }));",
                                arguments: ["room": json ?? NSNull()], in: nil, in: .page) { _ in }
    }

    // Everything outside our own address opens in Safari.
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url, action.targetFrame?.isMainFrame != false else { return .allow }
        if isOurs(url) || url.scheme == "blob" || url.scheme == "about" { return .allow }
        if url.scheme == "https" { await UIApplication.shared.open(url) }
        return .cancel
    }

    func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                 initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType) async -> WKPermissionDecision {
        origin.host == home.host && type == .camera ? .prompt : .deny
    }
}

/// The scan itself. RoomPlan draws its own guidance; what it says is remembered, so that the page can tell which part needs another look.
final class ScanController: UIViewController, RoomCaptureViewDelegate, RoomCaptureSessionDelegate {
    var done: ((String?) -> Void)?
    private var capture: RoomCaptureView!
    private let finish = UIButton(configuration: .filled())
    private let cancel = UIButton(configuration: .gray())
    private var hints: [String] = []
    private var stopped = false
    private var answered = false

    override func viewDidLoad() {
        super.viewDidLoad()
        capture = RoomCaptureView(frame: view.bounds)
        capture.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        capture.delegate = self
        capture.captureSession.delegate = self
        view.addSubview(capture)
        let greek = Locale.preferredLanguages.first?.hasPrefix("el") == true
        finish.setTitle(greek ? "Τέλος" : "Finish", for: .normal)
        cancel.setTitle(greek ? "Άκυρο" : "Cancel", for: .normal)
        finish.addAction(UIAction { [weak self] _ in self?.end() }, for: .touchUpInside)
        cancel.addAction(UIAction { [weak self] _ in self?.close(nil) }, for: .touchUpInside)
        let row = UIStackView(arrangedSubviews: [cancel, finish])
        row.spacing = 12
        row.distribution = .fillEqually
        row.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(row)
        NSLayoutConstraint.activate([
            row.leadingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.leadingAnchor, constant: 16),
            row.trailingAnchor.constraint(equalTo: view.safeAreaLayoutGuide.trailingAnchor, constant: -16),
            row.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -16),
            row.heightAnchor.constraint(equalToConstant: 52)
        ])
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        UIApplication.shared.isIdleTimerDisabled = true
        capture.captureSession.run(configuration: RoomCaptureSession.Configuration())
    }

    override func viewWillDisappear(_ animated: Bool) {
        super.viewWillDisappear(animated)
        UIApplication.shared.isIdleTimerDisabled = false
        capture.captureSession.stop()
    }

    private func end() {
        finish.isEnabled = false
        capture.captureSession.stop()
    }

    func captureSession(_ session: RoomCaptureSession, didProvide instruction: RoomCaptureSession.Instruction) {
        let name = String(describing: instruction)
        DispatchQueue.main.async { if name != "normal", !self.hints.contains(name) { self.hints.append(name) } }
    }

    func captureView(shouldPresent data: CapturedRoomData, error: Error?) -> Bool {
        stopped = error != nil
        return true
    }

    func captureView(didPresent room: CapturedRoom, error: Error?) {
        stopped = stopped || error != nil
        guard let data = try? JSONEncoder().encode(room), let captured = try? JSONSerialization.jsonObject(with: data) else { return close(nil) }
        // Only shapes and sizes leave this screen: no camera picture and no point cloud is kept or sent.
        let envelope: [String: Any] = ["app": "pithami", "format": "roomplan", "made": ISO8601DateFormatter().string(from: Date()),
                                       "stopped": stopped, "hints": Array(hints.prefix(6)), "captured": captured]
        let json = (try? JSONSerialization.data(withJSONObject: envelope)).flatMap { String(data: $0, encoding: .utf8) }
        close(json)
    }

    private func close(_ json: String?) {
        DispatchQueue.main.async {
            guard !self.answered else { return }
            self.answered = true
            self.dismiss(animated: true) { self.done?(json) }
        }
    }

    // RoomCaptureViewDelegate asks for NSCoding; this screen is never archived.
    override func encode(with coder: NSCoder) {}
}
