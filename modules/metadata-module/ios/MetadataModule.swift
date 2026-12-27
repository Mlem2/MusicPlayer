import ExpoModulesCore

internal final class MetadataModuleExeption: GenericException<String>, @unchecked Sendable {
  override var code: String {
    "ERR_AUDIO_METADATA"
  }

  override var reason: String {
    param
  }
}

public class MetadataModule: Module {
  public func definition() -> ModuleDefinition {
    Name("MetadataModule")

    AsyncFunction("getMetadata") { (source: String) -> [String: Any] in
      let url: URL
      if let fileURL = URL(string: source), fileURL.isFileURL {
        url = fileURL
      } else if source.hasPrefix("/") {
        url = URL(fileURLWithPath: source)
      } else {
        throw MetadataModuleExeption("Invalid URL")
      }

      let asset = AVURLAsset(url: url)
      let metadata = try await asset.load(.commonMetadata)
      var result: [String: Any] = [:]

      for item in metadata {
        guard let key = item.commonKey else { continue }

        switch key {
        case .commonKeyTitle:
          if let value = try await item.load(.stringValue) {
            result["Title"] = value
          }
        case .commonKeyArtist:
          if let value = try await item.load(.stringValue) {
            result["Artist"] = value
          }
        case .commonKeyAlbumName:
          if let value = try await item.load(.stringValue) {
            result["AlbumName"] = value
          }
        case .commonKeyArtwork:
          if let data = try await item.load(.dataValue) {
            result["Artwork"] = data.base64EncodedString()
          }
        default:
          break
        }
      }

      return result
    }

    AsyncFunction("writeMetadata") { (source: String, patch: [String: String?]) async -> [String: Any] in
      func trimmed(_ value: String?) -> String? {
        guard let value else { return nil }
        let t = value.trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
      }

      let title = trimmed(patch["Title"] ?? nil)
      let artist = trimmed(patch["Artist"] ?? nil)
      let albumName = trimmed(patch["AlbumName"] ?? nil)
      let artworkPathTrimmed = trimmed(patch["ArtworkPath"] ?? nil)

      if title == nil && artist == nil && albumName == nil && artworkPathTrimmed == nil {
        return ["written": false, "reason": "no-changes"]
      }

      let url: URL
      if let fileURL = URL(string: source), fileURL.isFileURL {
        url = fileURL
      } else if source.hasPrefix("/") {
        url = URL(fileURLWithPath: source)
      } else {
        return ["written": false, "reason": "failed", "message": "Invalid URL"]
      }

      var artworkPath: String? = nil
      if let artworkTrimmed = artworkPathTrimmed {
        if let artworkURL = URL(string: artworkTrimmed), artworkURL.isFileURL {
          artworkPath = artworkURL.path
        } else if artworkTrimmed.hasPrefix("/") {
          artworkPath = URL(fileURLWithPath: artworkTrimmed).path
        } else {
          return ["written": false, "reason": "failed", "message": "Invalid artwork URL"]
        }
      }

      return await Task.detached(priority: .utility) { () -> [String: Any] in
        let fm = FileManager.default
        guard fm.fileExists(atPath: url.path) else {
          return ["written": false, "reason": "failed", "message": "File not found"]
        }

        if url.pathExtension.lowercased() == "aac" {
          return ["written": false, "reason": "unsupported-format"]
        }

        let ext = url.pathExtension
        let tempURL = url.deletingLastPathComponent()
          .appendingPathComponent(".\(UUID().uuidString).\(ext)")
        defer { try? fm.removeItem(at: tempURL) }

        do {
          try fm.copyItem(at: url, to: tempURL)
        } catch {
          return ["written": false, "reason": "failed", "message": error.localizedDescription]
        }

        let result = TagLibBridge.writeMetadata(
          atPath: tempURL.path,
          title: title,
          artist: artist,
          albumName: albumName,
          artworkPath: artworkPath
        )

        guard let written = result["written"] as? Bool, written else {
          var out: [String: Any] = ["written": false]
          if let reason = result["reason"] as? String { out["reason"] = reason }
          if let message = result["message"] as? String { out["message"] = message }
          return out
        }

        do {
          _ = try fm.replaceItemAt(url, withItemAt: tempURL)
        } catch {
          return ["written": false, "reason": "failed", "message": error.localizedDescription]
        }

        if let message = result["message"] as? String, !message.isEmpty {
          return ["written": true, "message": message]
        }
        return ["written": true]
      }.value
    }
  }
}
