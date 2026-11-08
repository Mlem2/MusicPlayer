import ExpoModulesCore
import AVFoundation
import AVFAudio

public class AudioModule: Module {
  private var player: AVAudioPlayer?
  private var progressTimer: Timer?

  public func definition() -> ModuleDefinition {
    Name("AudioModule")

    Events("onProgressUpdate", "onPlaybackStateChange")

    AsyncFunction("setupAudio") { (source: String) -> Void in
      guard let directory = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else {
        fatalError("Could not locate Documents directory")
      }

      let url = directory.appendingPathComponent(source)

      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode: .default)
        try session.setActive(true)
      } catch {
        print("AudioModule: failed to configure audio session: \(error)")
      }

      self.player?.pause()

      do { self.player = try AVAudioPlayer(contentsOf: url)
      } catch { print(error) }

      player?.volume = 1.0
      player?.prepareToPlay()
      player?.play()
      sendPlaybackStateChangeEvent()
      startTimer()
    }

    AsyncFunction("pauseAudio") { () -> Void in
      if (player?.isPlaying == true) {
        player?.pause()
        sendPlaybackStateChangeEvent()
        stopTimer()
      }
    }

    AsyncFunction("playAudio") { () -> Void in
      if (player?.isPlaying == false) {
        player?.play()
        sendPlaybackStateChangeEvent()
        startTimer()
      }
    }

    AsyncFunction("seekAudio") { (seconds: Double) -> Void in
      guard let player else { return }
      player.currentTime = max(0, min(seconds, player.duration))
      sendProgressEvent()
    }

    AsyncFunction("getAudioProgress") { () -> TimeInterval in
      if let player {
        return player.currentTime
      }

      return 0
    }

    AsyncFunction("getAudioDuration") { () -> TimeInterval in
      if let player {
        return player.duration
      }

      return 0
    }
  }

  private func startTimer() {
      stopTimer()
      DispatchQueue.main.async { [weak self] in
        self?.progressTimer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) { [weak self] _ in
          self?.sendProgressEvent()
        }
      }
    }

  private func stopTimer() {
    progressTimer?.invalidate()
    progressTimer = nil
  }

  private func sendProgressEvent() {
    guard let player else { return }

    // sendEvent is provided out-of-the-box by ExpoModulesCore
    sendEvent("onProgressUpdate", [
      "currentTime": player.currentTime,
      "duration": player.duration
    ])
  }

  private func sendPlaybackStateChangeEvent() {
    guard let player else { return }

    sendEvent("onPlaybackStateChange", [
      "playbackState": player.isPlaying
    ]);
  }
}
