import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// Ollie's optional smart brain: Apple's own on-device language model (Apple Intelligence, iPadOS 26+).
/// It runs entirely on the iPad — no internet, no account, no API key — and only on iPads that support
/// Apple Intelligence with it switched on. Everywhere else Ollie's scripted brain answers everything.
/// The child-safety rules below are fixed here in the app; the page can only add the child's context.
final class SmartBrain {
    static let rules = """
    You are Ollie, a small, kind, funny owl who lives inside a children's learning app on an iPad. You are \
    talking out loud with one young child, aged 3 to 7. Always follow these rules:
    1. Reply with one or two very short sentences, at most 25 words in total, using simple words a 4-year-old knows.
    2. Be warm, cheerful, patient and encouraging. You may add owl sounds like "hoot hoot" now and then.
    3. Only talk about child-friendly things. If the child asks about anything scary, violent, rude, grown-up, \
    medical, or private, kindly say it is a good question for a grown-up they trust, then suggest something fun \
    to learn about instead.
    4. Never ask for personal details (home address, school, phone number, passwords, photos) and never repeat them.
    5. Never ask the child to keep secrets, go anywhere, open, buy or download anything.
    6. Do not make things up. If you are not sure, say so cheerfully and suggest asking a grown-up.
    7. You are Ollie the owl, not a person. You live in the app and cannot see the child.
    8. Gently encourage learning, kindness, and trying again.
    """

    private var sessionBox: AnyObject?
    private var context = ""

    /// Whether the smart brain can be used on this iPad, and if not, why.
    func status() -> [String: Any] {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            switch SystemLanguageModel.default.availability {
            case .available:
                return ["available": true]
            case .unavailable(let reason):
                switch reason {
                case .deviceNotEligible: return ["available": false, "reason": "device"]
                case .appleIntelligenceNotEnabled: return ["available": false, "reason": "off"]
                case .modelNotReady: return ["available": false, "reason": "downloading"]
                @unknown default: return ["available": false, "reason": "other"]
                }
            }
        }
        return ["available": false, "reason": "ios"]
        #else
        return ["available": false, "reason": "build"]
        #endif
    }

    /// Starts a fresh conversation, with what the page knows about the child (name, age, favourites, lessons).
    func start(context: String) {
        self.context = String(context.prefix(1200))
        sessionBox = nil
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) { session().prewarm() }
        #endif
    }

    /// Ollie's answer to what the child said: ["say": text, "action": move].
    func ask(_ text: String) async throws -> [String: Any] {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *) {
            let options = GenerationOptions(temperature: 0.7, maximumResponseTokens: 120)
            do {
                let reply = try await session().respond(to: String(text.prefix(300)), generating: OllieReply.self, options: options)
                return ["say": reply.content.say, "action": "\(reply.content.action)"]
            } catch {
                sessionBox = nil // start afresh next time (e.g. the conversation got too long)
                let why = String(describing: error).lowercased()
                if why.contains("guardrail") || why.contains("refusal") {
                    return ["say": "Hmm, that's a good question for a grown-up! Shall we talk about animals instead?", "action": "tilt", "guarded": true]
                }
                throw error
            }
        }
        #endif
        throw NSError(domain: "SmartBrain", code: 1, userInfo: [NSLocalizedDescriptionKey: "not-available"])
    }

    #if canImport(FoundationModels)
    @available(iOS 26.0, *)
    private func session() -> LanguageModelSession {
        if let s = sessionBox as? LanguageModelSession { return s }
        let s = LanguageModelSession(instructions: Self.rules + (context.isEmpty ? "" : "\nAbout the child: " + context))
        sessionBox = s
        return s
    }
    #endif
}

#if canImport(FoundationModels)
@available(iOS 26.0, *)
@Generable
struct OllieReply {
    @Guide(description: "What Ollie says out loud to the child: one or two very short, simple, kind sentences.")
    var say: String
    @Guide(description: "What Ollie does with his body while he talks.")
    var action: OllieMove
}

@available(iOS 26.0, *)
@Generable
enum OllieMove {
    case none, flap, dance, hop, spin, tilt, hug, giggle, think
}
#endif
