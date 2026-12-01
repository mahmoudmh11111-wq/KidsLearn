import UIKit
import WebKit

/// Prints an HTML page (the keyword worksheets) straight to AirPrint: the iPad's own printer
/// screen opens, the parent picks any printer on the Wi-Fi and taps Print. No PDF is saved.
final class PrintService: NSObject, WKNavigationDelegate {
    typealias Completion = (_ printed: Bool, _ error: String?) -> Void

    private var webView: WKWebView?
    private var completion: Completion?
    private var jobName = "Kids Learn"
    private weak var host: UIViewController?

    func print(html: String, jobName: String, from host: UIViewController, completion: @escaping Completion) {
        guard UIPrintInteractionController.isPrintingAvailable else {
            return completion(false, "Printing isn't available on this iPad.")
        }
        guard self.completion == nil else { return completion(false, "Already printing. Please wait.") }
        self.completion = completion
        self.jobName = jobName
        self.host = host

        // The page is laid out in a web view hidden behind the app (A4 width at 96 dpi),
        // so emoji pictures and handwriting lines print exactly as designed.
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let page = WKWebView(frame: CGRect(x: 0, y: 0, width: 794, height: 1123), configuration: config)
        page.navigationDelegate = self
        page.isUserInteractionEnabled = false
        host.view.insertSubview(page, at: 0)
        webView = page
        page.loadHTMLString(html, baseURL: nil)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        // A short pause lets the fonts and colour emoji finish drawing before printing.
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in self?.presentPrinter() }
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        finish(false, error.localizedDescription)
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        finish(false, error.localizedDescription)
    }

    private func presentPrinter() {
        guard let page = webView, let host = host else { return finish(false, "Could not prepare the page.") }
        let info = UIPrintInfo(dictionary: nil)
        info.outputType = .general          // colour pictures + text
        info.orientation = .portrait
        info.jobName = jobName

        let formatter = page.viewPrintFormatter()
        formatter.perPageContentInsets = UIEdgeInsets(top: 28, left: 28, bottom: 28, right: 28)

        let controller = UIPrintInteractionController.shared
        controller.printInfo = info
        controller.printFormatter = formatter
        controller.showsNumberOfCopies = true
        controller.showsPaperSelectionForLoadedPapers = true

        let done: UIPrintInteractionController.CompletionHandler = { [weak self] _, completed, error in
            self?.finish(completed, error?.localizedDescription)
        }
        if UIDevice.current.userInterfaceIdiom == .pad {
            let anchor = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 1, height: 1)
            _ = controller.present(from: anchor, in: host.view, animated: true, completionHandler: done)
        } else {
            controller.present(animated: true, completionHandler: done)
        }
    }

    private func finish(_ printed: Bool, _ error: String?) {
        webView?.navigationDelegate = nil
        webView?.removeFromSuperview()
        webView = nil
        let callback = completion
        completion = nil
        callback?(printed, error)
    }
}
