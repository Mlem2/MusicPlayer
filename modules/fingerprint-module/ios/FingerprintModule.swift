import ExpoModulesCore

internal final class FingerprintModuleExeption: GenericException<String>, @unchecked Sendable {
  override var code: String {
    "ERR_FINGERPRINT_MODULE"
  }

  override var reason: String {
    param
  }
}

public class FingerprintModule: Module {
  public func definition() -> ModuleDefinition {
    Name("FingerprintModule")

    AsyncFunction("GetFingerprint") { (source: String, maxDuration: Double?) -> [String: Any] in
      let url: URL
      if let fileURL = URL(string: source), fileURL.isFileURL {
        url = fileURL
      } else if source.hasPrefix("/") {
        url = URL(fileURLWithPath: source)
      } else {
        throw FingerprintModuleExeption("Invalid URL")
      }

      let requestedDuration = maxDuration ?? 0
      let duration = requestedDuration > 0 ? requestedDuration : 120.0

      return try ChromaprintBridge.generateFingerprint(for: url, maxDuration: duration)
    }
  }
}
