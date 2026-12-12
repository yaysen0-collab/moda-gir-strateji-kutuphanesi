import Foundation

/// The watch's texts, in the iPhone app's language.
struct Copy {
    let lang: String

    private func pick(_ tr: String, _ en: String, _ es: String) -> String {
        switch lang {
        case "tr": return tr
        case "es": return es
        default: return en
        }
    }

    var start: String { pick("Başla", "Start", "Empezar") }
    var startOpen: String { pick("Süre seçmeden başla", "Start without a time", "Empezar sin elegir tiempo") }
    var duration: String { pick("Süre", "Duration", "Duración") }
    func minutes(_ n: Int) -> String { pick("\(n) dakika", "\(n) minutes", "\(n) minutos") }
    var pause: String { pick("Duraklat", "Pause", "Pausar") }
    var resume: String { pick("Devam et", "Resume", "Continuar") }
    var finish: String { pick("Bitir", "Finish", "Terminar") }
    var sure: String { pick("Bitiriyor musun?", "Finish now?", "¿Terminar ahora?") }
    var hold: String { pick("Basılı tut", "Hold", "Mantén pulsado") }
    var reflex: String { pick("Gerçekten gerekli mi, yoksa erteleme refleksi mi?", "Really needed, or just the urge to put it off?", "¿De verdad hace falta o es solo el impulso de aplazar?") }
    var yes: String { pick("Evet, bitir", "Yes, finish", "Sí, terminar") }
    var stay: String { pick("Odakta kal", "Stay focused", "Seguir") }
    var ended: String { pick("Kaset sona erdi", "Tape finished", "La cinta terminó") }
    var threshold: String { pick("Eşiği geçtin.", "You crossed the threshold.", "Cruzaste el umbral.") }
    var began: String { pick("Masaya oturdun, bu da bir başlangıç.", "You sat down. That's a start.", "Te sentaste. Es un comienzo.") }
    var done: String { pick("Tamam", "Done", "Listo") }
}
