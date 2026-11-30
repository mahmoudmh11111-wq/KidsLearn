import AVKit

/// Full-screen lesson video screen: the system player inside our own screen with a big,
/// child-friendly Close button. Remembers where the child stopped and reports how much
/// of the video was watched when it closes.
final class LessonPlayerController: UIViewController {
    let key: String
    private let player: AVPlayer
    private let playerController = AVPlayerViewController()
    private var timeObserver: Any?
    private var furthest: Double = 0
    private var ended = false
    private var reported = false
    var onClose: ((_ key: String, _ fraction: Double, _ ended: Bool) -> Void)?

    private static func positionKey(_ key: String) -> String { "video.position.\(key)" }

    init(url: URL, key: String) {
        self.key = key
        let item = AVPlayerItem(url: url)
        self.player = AVPlayer(playerItem: item)
        super.init(nibName: nil, bundle: nil)
        modalPresentationStyle = .fullScreen

        let saved = UserDefaults.standard.double(forKey: Self.positionKey(key))
        if saved > 5 {
            player.seek(to: CMTime(seconds: saved - 2, preferredTimescale: 600))
        }
        timeObserver = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 1, preferredTimescale: 600), queue: .main) { [weak self] time in
            guard let self, time.seconds.isFinite else { return }
            self.furthest = max(self.furthest, time.seconds)
        }
        NotificationCenter.default.addObserver(self, selector: #selector(didEnd), name: .AVPlayerItemDidPlayToEndTime, object: item)
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black

        playerController.player = player
        playerController.allowsPictureInPicturePlayback = false
        playerController.videoGravity = .resizeAspect
        addChild(playerController)
        playerController.view.frame = view.bounds
        playerController.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(playerController.view)
        playerController.didMove(toParent: self)

        var config = UIButton.Configuration.filled()
        config.title = "Close"
        config.image = UIImage(systemName: "xmark.circle.fill")
        config.imagePadding = 8
        config.cornerStyle = .capsule
        config.baseBackgroundColor = UIColor(red: 0.94, green: 0.28, blue: 0.44, alpha: 1)
        config.baseForegroundColor = .white
        config.contentInsets = NSDirectionalEdgeInsets(top: 12, leading: 20, bottom: 12, trailing: 22)
        config.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attrs in
            var a = attrs
            a.font = UIFont.systemFont(ofSize: 22, weight: .heavy)
            return a
        }
        let close = UIButton(configuration: config, primaryAction: UIAction { [weak self] _ in
            self?.dismiss(animated: true)
        })
        close.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(close)
        NSLayoutConstraint.activate([
            close.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 16),
            close.centerXAnchor.constraint(equalTo: view.centerXAnchor),
        ])
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        player.play()
    }

    @objc private func didEnd() {
        ended = true
        UserDefaults.standard.removeObject(forKey: Self.positionKey(key))
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        // Only report when this screen was really closed (not when the system player
        // briefly covers it, e.g. for its own full-screen mode).
        guard isBeingDismissed || presentingViewController == nil, !reported else { return }
        reported = true
        player.pause()
        let duration = player.currentItem?.duration.seconds ?? 0
        let current = player.currentTime().seconds
        if !ended, current.isFinite, current > 5, duration.isFinite, current < duration - 10 {
            UserDefaults.standard.set(current, forKey: Self.positionKey(key))
        }
        let fraction: Double
        if ended { fraction = 1 }
        else if duration.isFinite, duration > 0 { fraction = min(1, max(furthest, current.isFinite ? current : 0) / duration) }
        else { fraction = 0 }
        if let timeObserver { player.removeTimeObserver(timeObserver) }
        timeObserver = nil
        NotificationCenter.default.removeObserver(self)
        onClose?(key, fraction, ended)
        onClose = nil
    }
}
