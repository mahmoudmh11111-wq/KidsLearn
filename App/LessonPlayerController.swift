import AVKit

/// Full-screen lesson video screen: the system player inside our own screen, with
///   • a big, child-friendly Close button,
///   • big captions over the video (from the lesson's .vtt/.srt file),
///   • an optional "Read along" panel: the whole transcript, the current line highlighted,
///     tap any line to jump there.
/// Remembers where the child stopped and reports how much of the video was watched when it closes.
final class LessonPlayerController: UIViewController, UITableViewDataSource, UITableViewDelegate {
    let key: String
    private let player: AVPlayer
    private let playerController = AVPlayerViewController()
    private let cues: [Cue]
    private var captionsOn: Bool
    private var readAlongOn: Bool
    private let captionScale: CGFloat

    private let videoArea = UIView()
    private let captionBox = UIView()
    private let captionLabel = UILabel()
    private let readAlong = UITableView(frame: .zero, style: .plain)
    private let buttonBar = UIStackView()
    private var ccButton: UIButton?
    private var readButton: UIButton?

    private var timeObserver: Any?
    private var captionObserver: Any?
    private var furthest: Double = 0
    private var ended = false
    private var reported = false
    private var currentCue = -1
    private var userScrolledAt = Date.distantPast
    var onClose: ((_ key: String, _ fraction: Double, _ ended: Bool) -> Void)?

    private static func positionKey(_ key: String) -> String { "video.position.\(key)" }

    init(url: URL, key: String, cues: [Cue] = [], captionsOn: Bool = true, readAlongOn: Bool = false, captionScale: CGFloat = 1) {
        self.key = key
        self.cues = cues
        self.captionsOn = captionsOn
        self.readAlongOn = readAlongOn && !cues.isEmpty
        self.captionScale = max(0.7, min(1.6, captionScale))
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

        if !cues.isEmpty {
            // We draw the captions ourselves (bigger, and in step with Read along), so the player's
            // own rendering of captions built into the file is switched off.
            player.appliesMediaSelectionCriteriaAutomatically = false
            Task { [weak item] in
                guard let item, let group = try? await item.asset.loadMediaSelectionGroup(for: .legible) else { return }
                await MainActor.run { item.select(nil, in: group) }
            }
            captionObserver = player.addPeriodicTimeObserver(forInterval: CMTime(seconds: 0.15, preferredTimescale: 600), queue: .main) { [weak self] time in
                self?.updateCaption(at: time.seconds)
            }
        }
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    override var prefersStatusBarHidden: Bool { true }
    override var prefersHomeIndicatorAutoHidden: Bool { true }

    // MARK: - Building the screen

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black

        view.addSubview(videoArea)
        playerController.player = player
        playerController.allowsPictureInPicturePlayback = false
        playerController.videoGravity = .resizeAspect
        addChild(playerController)
        videoArea.addSubview(playerController.view)
        playerController.didMove(toParent: self)

        captionBox.backgroundColor = UIColor.black.withAlphaComponent(0.72)
        captionBox.layer.cornerRadius = 16
        captionBox.isUserInteractionEnabled = false
        captionBox.isHidden = true
        captionLabel.numberOfLines = 3
        captionLabel.textAlignment = .center
        captionLabel.textColor = .white
        captionLabel.font = Self.rounded(size: 30 * captionScale, weight: .heavy)
        captionLabel.adjustsFontSizeToFitWidth = true
        captionLabel.minimumScaleFactor = 0.6
        captionBox.addSubview(captionLabel)
        videoArea.addSubview(captionBox)

        readAlong.dataSource = self
        readAlong.delegate = self
        readAlong.backgroundColor = UIColor(red: 1.0, green: 0.97, blue: 0.92, alpha: 1)
        readAlong.separatorStyle = .none
        readAlong.rowHeight = UITableView.automaticDimension
        readAlong.estimatedRowHeight = 60
        readAlong.contentInset = UIEdgeInsets(top: 12, left: 0, bottom: 40, right: 0)
        readAlong.register(UITableViewCell.self, forCellReuseIdentifier: "line")
        let header = UILabel(frame: CGRect(x: 0, y: 0, width: 300, height: 56))
        header.text = "   📖 Read along"
        header.font = Self.rounded(size: 24, weight: .heavy)
        header.textColor = UIColor(red: 0.17, green: 0.18, blue: 0.26, alpha: 1)
        readAlong.tableHeaderView = header
        view.addSubview(readAlong)

        buttonBar.axis = .horizontal
        buttonBar.spacing = 12
        buttonBar.alignment = .center
        buttonBar.addArrangedSubview(makeButton(title: "Close", icon: "xmark.circle.fill", color: UIColor(red: 0.94, green: 0.28, blue: 0.44, alpha: 1)) { [weak self] in
            self?.dismiss(animated: true)
        })
        if !cues.isEmpty {
            let cc = makeButton(title: "", icon: "captions.bubble.fill", color: .darkGray) { [weak self] in self?.toggleCaptions() }
            ccButton = cc
            buttonBar.addArrangedSubview(cc)
            let read = makeButton(title: "", icon: "text.book.closed.fill", color: .darkGray) { [weak self] in self?.toggleReadAlong() }
            readButton = read
            buttonBar.addArrangedSubview(read)
        }
        view.addSubview(buttonBar)
        refreshButtons()
    }

    nonisolated private static func rounded(size: CGFloat, weight: UIFont.Weight) -> UIFont {
        let base = UIFont.systemFont(ofSize: size, weight: weight)
        guard let descriptor = base.fontDescriptor.withDesign(.rounded) else { return base }
        return UIFont(descriptor: descriptor, size: size)
    }

    private func makeButton(title: String, icon: String, color: UIColor, action: @escaping () -> Void) -> UIButton {
        var config = UIButton.Configuration.filled()
        config.title = title
        config.image = UIImage(systemName: icon)
        config.imagePadding = 8
        config.cornerStyle = .capsule
        config.baseBackgroundColor = color
        config.baseForegroundColor = .white
        config.contentInsets = NSDirectionalEdgeInsets(top: 12, leading: 18, bottom: 12, trailing: 20)
        let font = Self.rounded(size: 21, weight: .heavy)
        config.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attrs in
            var a = attrs
            a.font = font
            return a
        }
        return UIButton(configuration: config, primaryAction: UIAction { _ in action() })
    }

    private func refreshButtons() {
        let on = UIColor(red: 0.06, green: 0.73, blue: 0.51, alpha: 1)
        if let cc = ccButton {
            cc.configuration?.title = captionsOn ? "Captions on" : "Captions off"
            cc.configuration?.baseBackgroundColor = captionsOn ? on : .darkGray
        }
        if let read = readButton {
            read.configuration?.title = readAlongOn ? "Read along on" : "Read along"
            read.configuration?.baseBackgroundColor = readAlongOn ? on : .darkGray
        }
    }

    private func toggleCaptions() {
        captionsOn.toggle()
        refreshButtons()
        updateCaption(at: player.currentTime().seconds, force: true)
    }

    private func toggleReadAlong() {
        readAlongOn.toggle()
        refreshButtons()
        if readAlongOn { readAlong.reloadData() }
        UIView.animate(withDuration: 0.25) { self.view.setNeedsLayout(); self.view.layoutIfNeeded() }
        if readAlongOn { userScrolledAt = .distantPast; scrollToCurrent(animated: false) }
    }

    // MARK: - Layout: video beside (landscape) or above (portrait) the Read along panel

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        let bounds = view.bounds
        let safe = view.safeAreaInsets
        var videoFrame = bounds
        var panelFrame = CGRect.zero
        if readAlongOn {
            if bounds.width > bounds.height {
                let width = min(440, bounds.width * 0.36)
                panelFrame = CGRect(x: bounds.width - width, y: 0, width: width, height: bounds.height)
                videoFrame = CGRect(x: 0, y: 0, width: bounds.width - width, height: bounds.height)
            } else {
                let height = bounds.height * 0.38
                panelFrame = CGRect(x: 0, y: bounds.height - height, width: bounds.width, height: height)
                videoFrame = CGRect(x: 0, y: 0, width: bounds.width, height: bounds.height - height)
            }
        }
        videoArea.frame = videoFrame
        playerController.view.frame = videoArea.bounds
        readAlong.isHidden = !readAlongOn
        readAlong.frame = panelFrame
        readAlong.contentInset.bottom = 40 + safe.bottom

        let barSize = buttonBar.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
        let barWidth = min(barSize.width, videoFrame.width - 24)
        buttonBar.frame = CGRect(x: videoFrame.midX - barWidth / 2, y: safe.top + 14, width: barWidth, height: barSize.height)
        layoutCaption()
    }

    private func layoutCaption() {
        let area = videoArea.bounds
        guard area.width > 100 else { return }
        let maxWidth = min(area.width - 48, 900)
        let fit = captionLabel.sizeThatFits(CGSize(width: maxWidth - 36, height: .greatestFiniteMagnitude))
        let width = min(maxWidth, fit.width + 36)
        let height = min(fit.height, captionLabel.font.lineHeight * 3) + 18
        // Sits above the player's own play/seek bar.
        let bottom = readAlongOn && view.bounds.width <= view.bounds.height ? 84 : 96 + view.safeAreaInsets.bottom
        captionBox.frame = CGRect(x: (area.width - width) / 2, y: area.height - height - bottom, width: width, height: height)
        captionLabel.frame = captionBox.bounds.insetBy(dx: 18, dy: 9)
    }

    // MARK: - Captions

    /// The cue playing at `time` (or -1): binary search on start times.
    private func cueIndex(at time: Double) -> Int {
        var lo = 0, hi = cues.count - 1, found = -1
        while lo <= hi {
            let mid = (lo + hi) / 2
            if cues[mid].start <= time { found = mid; lo = mid + 1 } else { hi = mid - 1 }
        }
        guard found >= 0 else { return -1 }
        // keep a line on screen a moment after it ends, until the next one starts
        let next = found + 1 < cues.count ? cues[found + 1].start : Double.infinity
        return time <= max(cues[found].end, min(cues[found].end + 1.0, next)) ? found : -1
    }

    private func updateCaption(at time: Double, force: Bool = false) {
        guard time.isFinite, !cues.isEmpty else { return }
        let index = cueIndex(at: time)
        guard index != currentCue || force else { return }
        let previous = currentCue
        currentCue = index
        if index >= 0 && captionsOn {
            captionLabel.text = cues[index].text
            captionBox.isHidden = false
            layoutCaption()
        } else {
            captionBox.isHidden = true
        }
        if readAlongOn {
            var rows: [IndexPath] = []
            if previous >= 0, previous < cues.count { rows.append(IndexPath(row: previous, section: 0)) }
            if index >= 0, index != previous { rows.append(IndexPath(row: index, section: 0)) }
            if !rows.isEmpty { UIView.performWithoutAnimation { readAlong.reloadRows(at: rows, with: .none) } }
            scrollToCurrent(animated: true)
        }
    }

    private func scrollToCurrent(animated: Bool) {
        // Don't fight a child who is scrolling the transcript themselves.
        guard currentCue >= 0, currentCue < cues.count, Date().timeIntervalSince(userScrolledAt) > 4 else { return }
        readAlong.scrollToRow(at: IndexPath(row: currentCue, section: 0), at: .middle, animated: animated)
    }

    func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int { cues.count }

    func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
        let cell = tableView.dequeueReusableCell(withIdentifier: "line", for: indexPath)
        let isCurrent = indexPath.row == currentCue
        var content = cell.defaultContentConfiguration()
        content.text = cues[indexPath.row].text
        content.textProperties.font = Self.rounded(size: isCurrent ? 23 : 20, weight: isCurrent ? .heavy : .semibold)
        content.textProperties.color = isCurrent ? UIColor(red: 0.17, green: 0.18, blue: 0.26, alpha: 1) : UIColor(red: 0.36, green: 0.38, blue: 0.47, alpha: 1)
        content.textProperties.numberOfLines = 0
        cell.contentConfiguration = content
        var background = UIBackgroundConfiguration.listPlainCell()
        background.backgroundColor = isCurrent ? UIColor(red: 1.0, green: 0.95, blue: 0.77, alpha: 1) : .clear
        background.cornerRadius = 12
        background.backgroundInsets = NSDirectionalEdgeInsets(top: 2, leading: 10, bottom: 2, trailing: 10)
        cell.backgroundConfiguration = background
        return cell
    }

    func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
        tableView.deselectRow(at: indexPath, animated: false)
        userScrolledAt = .distantPast
        player.seek(to: CMTime(seconds: max(0, cues[indexPath.row].start - 0.2), preferredTimescale: 600))
        player.play()
    }

    func scrollViewWillBeginDragging(_ scrollView: UIScrollView) {
        userScrolledAt = Date()
    }

    // MARK: - Playing and closing

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        player.play()
        if readAlongOn { scrollToCurrent(animated: false) }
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
        for observer in [timeObserver, captionObserver].compactMap({ $0 }) { player.removeTimeObserver(observer) }
        timeObserver = nil
        captionObserver = nil
        NotificationCenter.default.removeObserver(self)
        onClose?(key, fraction, ended)
        onClose = nil
    }
}
