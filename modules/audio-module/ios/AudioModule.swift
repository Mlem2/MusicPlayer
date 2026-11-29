import AVFAudio
import AVFoundation
import ExpoModulesCore

struct TrackMetadata: Record {
  @Field
  var name: String = ""

  @Field
  var artist: String = ""
  
  @Field
  var albumName: String = ""
  
  @Field
  var artwork: String = ""
}

private class AudioPlayerDelegate: NSObject, AVAudioPlayerDelegate {
  var onFinish: (() -> Void)?

  func audioPlayerDidFinishPlaying(_ player: AVAudioPlayer, successfully flag: Bool) {
    onFinish?()
  }
}

public class AudioModule: Module {
  private var player: AVAudioPlayer?
  private let playerDelegate = AudioPlayerDelegate()
  private var currentTrackName: String = ""
  private var currentTrackArtist: String = ""
  private var currentTrackAlbum: String = ""
  private var currentTrackArtwork: String = ""
  private var progressTimer: Timer?

  public func definition() -> ModuleDefinition {
    Name("AudioModule")

    Events("onProgressUpdate", "onPlaybackStateChange", "onTrackChange", "onTrackFinish")

    AsyncFunction("setupAudio") { (source: String, metadata: TrackMetadata) -> Void in
      let url: URL
      if let fileURL = URL(string: source), fileURL.isFileURL {
        url = fileURL
      } else if source.hasPrefix("/") {
        url = URL(fileURLWithPath: source)
      } else {
        guard
          let directory = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)
            .first
        else {
          print("AudioModule: could not locate Documents directory")
          return
        }

        url = directory.appendingPathComponent(source)
      }

      do {
        let session = AVAudioSession.sharedInstance()
        try session.setCategory(.playback, mode: .default)
        try session.setActive(true)
      } catch {
        print("AudioModule: failed to configure audio session: \(error)")
      }

      self.stopTimer()
      self.player?.delegate = nil
      self.player?.pause()

      self.currentTrackName = metadata.name
      self.currentTrackArtist = metadata.artist
      self.currentTrackAlbum = metadata.albumName
      self.currentTrackArtwork = metadata.artwork

      do {
        self.player = try AVAudioPlayer(contentsOf: url)
      } catch {
        print(error)
        return
      }

      self.playerDelegate.onFinish = { [weak self] in
        self?.stopTimer()
        self?.sendPlaybackStateChangeEvent()
        self?.sendTrackFinishEvent()
      }

      self.player?.delegate = self.playerDelegate
      self.player?.volume = 1.0
      self.player?.prepareToPlay()
      self.player?.play()
      self.sendTrackChangeEvent()
      self.sendPlaybackStateChangeEvent()
      self.startTimer()
    }

    AsyncFunction("pauseAudio") { () -> Void in
      if player?.isPlaying == true {
        player?.pause()
        sendPlaybackStateChangeEvent()
        stopTimer()
      }
    }

    AsyncFunction("playAudio") { () -> Void in
      if player?.isPlaying == false {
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
      self?.progressTimer = Timer.scheduledTimer(withTimeInterval: 0.1, repeats: true) {
        [weak self] _ in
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

    sendEvent(
      "onProgressUpdate",
      [
        "currentTime": player.currentTime,
        "duration": player.duration,
      ])
  }

  private func sendPlaybackStateChangeEvent() {
    guard let player else { return }

    sendEvent(
      "onPlaybackStateChange",
      [
        "playbackState": player.isPlaying
      ])
  }

  private func sendTrackChangeEvent() {
    guard let player else { return }

    sendEvent(
      "onTrackChange",
      [
        "name": currentTrackName,
        "artist": currentTrackArtist,
        "duration": player.duration,
        "albumName": currentTrackAlbum,
        "artwork": currentTrackArtwork
      ])
  }

  private func sendTrackFinishEvent() {
    sendEvent("onTrackFinish", [:])
  }
}
